import { TuyaPermanentStatus, type PrismaClient } from "@gestionale/db";

import { PERMANENT_CONFIRM_AFTER_MS, sendPermanent } from "@/lib/services/tuya-pin-service";
import { shouldHaveDoorPin } from "@/lib/subscription";

/**
 * Job dei PERMANENTI in sospeso (cron ogni 6 minuti tra le 05:00 e le 05:54 UTC,
 * dopo pin-sync delle 04:00 e health delle 04:30). Lavora SOLO su chi il DB
 * segna come non a posto, mai su tutti:
 *
 *  1. PENDING — PIN scritto ma permanente mai riuscito (errore, serratura
 *     occupata, funzione morta durante l'attesa, PIN attivato da un cron).
 *  2. SENT — permanente inviato una volta, ~20 s dopo il PIN. Può essere arrivato
 *     prima che la serratura avesse finito di registrare il PIN: gli serve un
 *     SECONDO invio di conferma, a PIN sicuramente presente → CONFIRMED.
 *
 * Regole (incidente del 24/11/2026: le raffiche saturano la serratura):
 *  - al massimo `maxWrites` scritture per esecuzione (3), ≥ 60 s tra una e l'altra
 *    → con 10 esecuzioni a notte, tetto di 30 scritture a notte;
 *  - 1 sola chiamata per member a esecuzione, nessun retry immediato;
 *  - STOP al primo errore Tuya: il resto resta in coda per l'esecuzione dopo;
 *  - dopo 3 fallimenti consecutivi un member passa a FAILED e non viene più
 *    ritentato: va guardato a mano (vedi README). I FAILED sono elencati nel log.
 *
 * Chi chiama tiene il lock Tuya e impone il budget di chiamate.
 */

const MAX_WRITES_PER_RUN = 3;
const DELAY_MS = 60_000;
/** Un PENDING più giovane di così ha forse l'invio "inline" ancora in corso. */
const PENDING_MIN_AGE_MS = 2 * 60_000;

export type PermanentJobOptions = {
  now?: Date;
  maxWrites?: number;
  delayMs?: number;
};

export type PermanentJobResult = {
  pending: number; // PENDING idonei in coda all'inizio
  toConfirm: number; // SENT idonei pronti per il 2° invio
  sent: number; // scritture riuscite in questa esecuzione
  confirmed: number; // di cui arrivate a CONFIRMED
  remaining: number; // rimasti in coda (prossima esecuzione)
  stoppedOnError: boolean;
  failed: string[]; // member in FAILED (tentativi esauriti): intervento manuale
  tuyaCalls: number;
  errors: string[];
};

const delay = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

export async function runTuyaPermanentJob(
  prisma: PrismaClient,
  opts: PermanentJobOptions = {}
): Promise<PermanentJobResult> {
  const now = opts.now ?? new Date();
  const maxWrites = Math.max(0, opts.maxWrites ?? MAX_WRITES_PER_RUN);
  const delayMs = opts.delayMs ?? DELAY_MS;

  const result: PermanentJobResult = {
    pending: 0,
    toConfirm: 0,
    sent: 0,
    confirmed: 0,
    remaining: 0,
    stoppedOnError: false,
    failed: [],
    tuyaCalls: 0,
    errors: [],
  };

  const users = await prisma.user.findMany({
    where: {
      tuyaUserId: { not: null },
      tuyaPinActive: true,
      tuyaPermanentStatus: {
        in: [TuyaPermanentStatus.PENDING, TuyaPermanentStatus.SENT, TuyaPermanentStatus.FAILED],
      },
    },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      accessCode: true,
      role: true,
      tuyaPermanentStatus: true,
      tuyaPinWrittenAt: true,
      tuyaPermanentLastError: true,
      subscription: {
        select: { startsAt: true, endsAt: true, deactivatedAt: true, autoRenew: true, arrearsSuspendedAt: true },
      },
      entryPackage: { select: { deactivatedAt: true, remainingEntries: true } },
    },
  });

  const label = (u: { firstName: string; lastName: string; accessCode: string }) =>
    `${u.firstName} ${u.lastName} (${u.accessCode})`;
  const ageMs = (u: { tuyaPinWrittenAt: Date | null }) =>
    u.tuyaPinWrittenAt ? now.getTime() - u.tuyaPinWrittenAt.getTime() : Infinity;
  const oldestFirst = (a: { tuyaPinWrittenAt: Date | null }, b: { tuyaPinWrittenAt: Date | null }) =>
    (a.tuyaPinWrittenAt?.getTime() ?? 0) - (b.tuyaPinWrittenAt?.getTime() ?? 0);

  // Solo chi ha ancora diritto al codice: agli altri il member viene tolto da pin-sync.
  const eligible = users.filter((u) =>
    shouldHaveDoorPin({ role: u.role, subscription: u.subscription, entryPackage: u.entryPackage }, now)
  );

  result.failed = eligible
    .filter((u) => u.tuyaPermanentStatus === TuyaPermanentStatus.FAILED)
    .map((u) => `${label(u)}: ${u.tuyaPermanentLastError ?? "?"}`);

  const pending = eligible
    .filter((u) => u.tuyaPermanentStatus === TuyaPermanentStatus.PENDING && ageMs(u) >= PENDING_MIN_AGE_MS)
    .sort(oldestFirst);
  const toConfirm = eligible
    .filter((u) => u.tuyaPermanentStatus === TuyaPermanentStatus.SENT && ageMs(u) >= PERMANENT_CONFIRM_AFTER_MS)
    .sort(oldestFirst);
  result.pending = pending.length;
  result.toConfirm = toConfirm.length;

  const queue = [...pending, ...toConfirm];
  let done = 0;
  for (const u of queue) {
    if (done >= maxWrites) break;
    if (done > 0) await delay(delayMs);

    result.tuyaCalls++;
    const out = await sendPermanent(prisma, u.id, opts.now ? now : new Date());
    done++;
    if (!out.ok) {
      result.errors.push(`${label(u)}: ${out.error}`);
      result.stoppedOnError = true;
      if (out.status === TuyaPermanentStatus.FAILED) {
        result.failed.push(`${label(u)}: ${out.error}`);
      }
      break; // stop al primo errore: niente raffiche su una serratura in difficoltà
    }
    result.sent++;
    if (out.status === TuyaPermanentStatus.CONFIRMED) result.confirmed++;
  }
  result.remaining = queue.length - result.sent;

  return result;
}
