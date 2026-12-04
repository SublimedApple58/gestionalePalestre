import { TuyaPermanentStatus, type PrismaClient } from "@gestionale/db";
import { after } from "next/server";

import {
  createTuyaUser,
  deleteTuyaUser,
  disablePin,
  enablePin,
  listTuyaUsers,
  setUserPermanent,
} from "@/lib/tuya/access-control";
import { TuyaLockedError, withTuyaLockWait } from "@/lib/tuya/lock";
import { shouldHaveDoorPin } from "@/lib/subscription";

/**
 * PERMANENTE DEL MEMBER — perché esiste tutto questo.
 *
 * I member creati via API nascono sulla serratura con validità LIMITATA: il
 * codice va di giorno e non la sera finché non arriva `setUserPermanent`, e deve
 * arrivare DOPO che il PIN è davvero sulla serratura. Tre cose andavano storte
 * (analisi del 4/12/2026, README "Codice che va di giorno e non la sera"):
 *  1. il permanente partiva subito dopo `enablePin`, mentre la serratura stava
 *     ancora registrando il PIN (lo applica in modo asincrono);
 *  2. se falliva, l'errore veniva ignorato e il PIN risultava comunque attivo;
 *  3. nel DB non restava traccia, quindi nessuno ci riprovava. La lettura Tuya
 *     non aiuta: dice permanent/SUCCESS anche quando non è vero.
 *
 * Ora: `markPinWritten` segna PENDING appena il PIN è scritto; `sendPermanent`
 * invia UNA volta e registra l'esito (mai errori ignorati); il job
 * `tuya-permanent` riprova i PENDING e fa il secondo invio di conferma ai SENT.
 */

/** Attesa tra la scrittura del PIN e l'invio del permanente. */
export const PERMANENT_WAIT_MS = 20_000;
/** Un invio riuscito almeno così tanto dopo il PIN vale come conferma. */
export const PERMANENT_CONFIRM_AFTER_MS = 10 * 60_000;
/** Tentativi falliti consecutivi prima di passare a FAILED (intervento manuale). */
export const PERMANENT_MAX_ATTEMPTS = 3;

const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

export type PermanentOutcome =
  | { ok: true; status: "SENT" | "CONFIRMED" }
  | { ok: false; status: "PENDING" | "SENT" | "FAILED"; error: string };

/**
 * Il PIN è stato appena scritto sul member: allinea il DB e segna il permanente
 * come DA INVIARE. Va chiamata subito dopo `enablePin`, prima di ogni attesa:
 * se la funzione muore durante l'attesa, il job notturno trova il PENDING.
 */
export async function markPinWritten(
  prisma: PrismaClient,
  userId: string,
  unlockNo: string,
  now: Date = new Date()
): Promise<void> {
  await prisma.user.update({
    where: { id: userId },
    data: {
      tuyaPinUnlockNo: unlockNo,
      tuyaPinActive: true,
      tuyaPinWrittenAt: now,
      tuyaPermanentStatus: TuyaPermanentStatus.PENDING,
      tuyaPermanentSentAt: null,
      tuyaPermanentAttempts: 0,
      tuyaPermanentLastError: null,
    },
  });
}

/**
 * Invia il permanente UNA volta (1 chiamata Tuya, nessun retry qui) e registra
 * l'esito nel DB. Non lancia: l'errore torna nel risultato e resta in
 * `tuyaPermanentLastError`.
 *  - riuscito poco dopo il PIN        → SENT (serve il 2° invio di conferma)
 *  - riuscito ad almeno 10 min dal PIN → CONFIRMED
 *  - fallito                           → resta PENDING/SENT, tentativi +1;
 *                                        al 3° fallimento → FAILED
 */
export async function sendPermanent(
  prisma: PrismaClient,
  userId: string,
  now: Date = new Date()
): Promise<PermanentOutcome> {
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: {
      tuyaUserId: true,
      tuyaPinWrittenAt: true,
      tuyaPermanentStatus: true,
      tuyaPermanentAttempts: true,
    },
  });
  if (!user.tuyaUserId) {
    return { ok: false, status: "PENDING", error: "nessun member Tuya collegato" };
  }

  try {
    await setUserPermanent(user.tuyaUserId);
  } catch (err) {
    const error = (err as Error).message;
    const attempts = user.tuyaPermanentAttempts + 1;
    const status =
      attempts >= PERMANENT_MAX_ATTEMPTS
        ? TuyaPermanentStatus.FAILED
        : user.tuyaPermanentStatus === TuyaPermanentStatus.SENT
          ? TuyaPermanentStatus.SENT
          : TuyaPermanentStatus.PENDING;
    await prisma.user.update({
      where: { id: userId },
      data: {
        tuyaPermanentStatus: status,
        tuyaPermanentAttempts: attempts,
        tuyaPermanentLastError: error.slice(0, 500),
      },
    });
    console.error(
      `[tuya-permanent] invio fallito user=${userId} member=${user.tuyaUserId} tentativo=${attempts} stato=${status}: ${error}`
    );
    return { ok: false, status, error };
  }

  const pinAgeMs = user.tuyaPinWrittenAt ? now.getTime() - user.tuyaPinWrittenAt.getTime() : Infinity;
  const status =
    pinAgeMs >= PERMANENT_CONFIRM_AFTER_MS ? TuyaPermanentStatus.CONFIRMED : TuyaPermanentStatus.SENT;
  await prisma.user.update({
    where: { id: userId },
    data: {
      tuyaPermanentStatus: status,
      tuyaPermanentSentAt: now,
      tuyaPermanentAttempts: 0,
      tuyaPermanentLastError: null,
    },
  });
  return { ok: true, status };
}

/**
 * Ensures the user has a Tuya account on the device.
 * Creates one if missing and persists the tuyaUserId in the DB.
 * Sui member già esistenti NON invia il permanente: va inviato dopo il PIN
 * (vedi `sendPermanent`).
 */
export async function ensureTuyaUser(
  prisma: PrismaClient,
  userId: string
): Promise<string> {
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: { id: true, tuyaUserId: true, firstName: true, lastName: true },
  });

  if (user.tuyaUserId) {
    // Member già presente: NESSUN permanente qui. Inviarlo prima del PIN non
    // protegge il PIN scritto dopo (visto il 15/7/2026) e apre una consegna
    // proprio mentre arriva il PIN. Il permanente lo manda chi scrive il PIN,
    // dopo l'attesa (`markPinWritten` + `sendPermanent`).
    return user.tuyaUserId;
  }

  const name = `${user.firstName} ${user.lastName}`;

  let tuyaUserId: string;
  try {
    tuyaUserId = await createTuyaUser(name);
  } catch (err) {
    // Tuya `2101 "duplicate naming under the device"`: un utente Tuya con questo
    // nome esiste già sul device (registrazione orfana il cui tuyaUserId non era
    // mai stato salvato in DB — es. fallita a metà durante un'interruzione).
    // Invece di fallire a ogni sync, riusiamo l'utente esistente.
    if (err instanceof Error && err.message.includes("duplicate naming")) {
      const existing = await listTuyaUsers();
      const match = existing.find((u) => u.nick_name === name);
      if (!match) throw err;
      tuyaUserId = match.user_id;
    } else {
      throw err;
    }
  }

  // Collega il member SOLO se nel frattempo nessun altro l'ha fatto. Più conferme
  // dello stesso pagamento (webhook + pagina di successo + conferma mobile)
  // lanciano syncPinToKeypad in parallelo: senza questa guardia ognuna creava il
  // SUO member con lo stesso PIN e il DB ne teneva uno solo → duplicati orfani
  // che restano aperti anche dopo la scadenza (435 trovati il 23/11/2026).
  const claimed = await prisma.user.updateMany({
    where: { id: userId, tuyaUserId: null },
    data: { tuyaUserId },
  });
  if (claimed.count === 0) {
    const winner = await prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { tuyaUserId: true },
    });
    if (winner.tuyaUserId && winner.tuyaUserId !== tuyaUserId) {
      // Ha vinto l'altra esecuzione: togli il member appena creato (best-effort,
      // altrimenti lo raccoglie la pulizia orfani notturna).
      await deleteTuyaUser(tuyaUserId).catch(() => {});
      return winner.tuyaUserId;
    }
  }

  // Member NUOVO: un primo permanente alla creazione, come da luglio. Da solo non
  // basta (il PIN arriva dopo): quello che conta è l'invio tracciato dopo il PIN.
  // Se fallisce non blocca la creazione, ma resta nei log.
  await setUserPermanent(tuyaUserId).catch((err) => {
    console.error(`[tuya-permanent] permanente alla creazione fallito member=${tuyaUserId}: ${(err as Error).message}`);
  });

  return tuyaUserId;
}

/** Il member non esiste (più) sul device: per una delete equivale a "fatto". */
export function isTuyaUserGoneError(message: string): boolean {
  const m = message.toLowerCase();
  return m.includes("1109") || m.includes("not exist") || m.includes("param is illegal");
}

/**
 * RICREA da zero il member di un utente: cancella quello attuale dal device e ne
 * crea uno nuovo (PIN + permanente) via syncPinToKeypad. È la cura per un member
 * "incastrato" la cui validità permanente non viene mai consegnata alla serratura
 * (`delivery_status` FAILED/ONGOING → codice KO la sera): ri-inviare il
 * permanente non basta, un member nuovo invece riceve SUCCESS.
 *
 * Sicurezza: se la delete fallisce (per un motivo diverso da "già assente") NON
 * procede → mai due member con lo stesso PIN. `newAccessCode` cambia anche il
 * codice (codice prestato/compromesso): il vecchio smette di aprire.
 * Costo Tuya: ~6 chiamate (delete, create, permanent, ticket, entry, permanent).
 * Chi chiama tiene già il lock Tuya (cron o route manuale): passare `lockHeld`.
 */
export async function recreateTuyaMember(
  prisma: PrismaClient,
  userId: string,
  opts: { newAccessCode?: string } & SyncPinOptions = {}
): Promise<{ oldTuyaUserId: string | null; tuyaUserId: string | null; accessCode: string }> {
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: { tuyaUserId: true, accessCode: true },
  });

  if (user.tuyaUserId) {
    try {
      await deleteTuyaUser(user.tuyaUserId);
    } catch (err) {
      if (!isTuyaUserGoneError((err as Error).message)) throw err;
    }
  }

  await prisma.user.update({
    where: { id: userId },
    data: {
      tuyaUserId: null,
      tuyaPinActive: false,
      tuyaPinUnlockNo: null,
      ...CLEARED_PERMANENT,
      ...(opts.newAccessCode ? { accessCode: opts.newAccessCode } : {}),
    },
  });

  await syncPinToKeypad(prisma, userId, {
    lockHeld: opts.lockHeld,
    permanent: opts.permanent,
    permanentWaitMs: opts.permanentWaitMs,
  });

  const after = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: { tuyaUserId: true, accessCode: true },
  });
  return { oldTuyaUserId: user.tuyaUserId, ...after };
}

export type SyncPinOptions = {
  /**
   * Chi chiama tiene già il lock Tuya (cron notturni, route manuali). Senza,
   * `syncPinToKeypad` prende il lock da sé e si mette in fila se è occupato.
   */
  lockHeld?: boolean;
  /**
   * "inline" (default): dopo il PIN aspetta `PERMANENT_WAIT_MS` e invia il
   * permanente. "defer": lascia PENDING, lo invia il job `tuya-permanent`
   * (per i cron, che non possono aspettare 20 s a iscritto).
   */
  permanent?: "inline" | "defer";
  /** Solo per i test. */
  permanentWaitMs?: number;
};

/** Esegue `fn` sotto il lock Tuya, a meno che chi chiama lo tenga già. */
async function underTuyaLock<T>(
  prisma: PrismaClient,
  lockHeld: boolean | undefined,
  owner: string,
  fn: () => Promise<T>,
  waitMs?: number
): Promise<T> {
  if (lockHeld) return fn();
  return withTuyaLockWait(prisma, owner, fn, { waitMs });
}

/**
 * Core sync — semplice e brutale:
 *
 * 1. Decidi se l'utente DEVE avere il PIN (admin/instructor sempre, subscriber solo se abb. attivo)
 * 2. Se deve averlo → assicurati che ce l'abbia (crea se manca)
 * 3. Se NON deve averlo → assicurati che NON ce l'abbia (rimuovi se presente)
 *
 * Ignora lo stato `tuyaPinActive` nel DB per la decisione — lo usa solo per
 * capire se serve un'azione. Alla fine riallinea il DB allo stato reale.
 *
 * Le scritture sulla serratura avvengono sotto il lock Tuya: più conferme dello
 * stesso pagamento (webhook + pagina di successo + app) si mettono in fila, e la
 * seconda trova il PIN già attivo e non fa nulla. Lo stato utente viene quindi
 * letto DENTRO il lock.
 */
export async function syncPinToKeypad(
  prisma: PrismaClient,
  userId: string,
  opts: SyncPinOptions = {}
): Promise<void> {
  const pinWritten = await underTuyaLock(prisma, opts.lockHeld, `sync:${userId}`, () =>
    applyPinState(prisma, userId)
  );
  if (!pinWritten || opts.permanent === "defer") return;

  // Il PIN è stato scritto ed è già PENDING nel DB. La serratura lo registra in
  // modo asincrono: aspettiamo prima di inviare il permanente, fuori dal lock
  // (così altre attivazioni non restano in coda per 20 s).
  await sleep(opts.permanentWaitMs ?? PERMANENT_WAIT_MS);
  try {
    // Esito già registrato (e loggato) da sendPermanent: se fallisce resta
    // PENDING e lo riprende il job notturno.
    await underTuyaLock(prisma, opts.lockHeld, `permanent:${userId}`, () => sendPermanent(prisma, userId), 15_000);
  } catch (err) {
    if (!(err instanceof TuyaLockedError)) throw err;
    console.error(`[tuya-permanent] serratura occupata, permanente rimandato al job: user=${userId} (${err.heldBy})`);
  }
}

/** Porta il member allo stato giusto. Ritorna true se ha scritto un PIN. */
async function applyPinState(prisma: PrismaClient, userId: string): Promise<boolean> {
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: {
      id: true,
      role: true,
      accessCode: true,
      tuyaUserId: true,
      tuyaPinUnlockNo: true,
      tuyaPinActive: true,
      subscription: {
        select: { startsAt: true, endsAt: true, deactivatedAt: true, autoRenew: true, arrearsSuspendedAt: true },
      },
      entryPackage: {
        select: { deactivatedAt: true, remainingEntries: true },
      },
    },
  });

  const shouldHavePin = shouldHaveDoorPin({
    role: user.role,
    subscription: user.subscription,
    entryPackage: user.entryPackage,
  });

  if (shouldHavePin) {
    // Deve avere il PIN — crea se non ce l'ha
    if (!user.tuyaPinActive) {
      const tuyaUserId = await ensureTuyaUser(prisma, userId);
      const unlockNo = await enablePin(tuyaUserId, user.accessCode);
      await markPinWritten(prisma, userId, unlockNo);
      return true;
    }
    return false;
  }

  // NON deve avere il PIN → CANCELLA l'utente dal device (non solo la chiave).
  // Lasciare il device-user orfano accumula record sul tastierino (device gonfio)
  // e genera drift (tuyaUserId in DB non più valido sul device → codici morti,
  // orfani). Alla (ri)attivazione `ensureTuyaUser` lo ricrea pulito. Idempotente:
  // dopo la cancellazione tuyaUserId è null → i sync successivi non richiamano Tuya.
  if (user.tuyaUserId) {
    await removeTuyaUserCompletely(prisma, userId);
  } else if (user.tuyaPinActive || user.tuyaPinUnlockNo) {
    // Stato incoerente senza device-user: pulisci solo il DB.
    await prisma.user.update({
      where: { id: userId },
      data: { tuyaPinActive: false, tuyaPinUnlockNo: null, ...CLEARED_PERMANENT },
    });
  }
  return false;
}

/** Il member non c'è più: lo stato del permanente non ha più senso. */
const CLEARED_PERMANENT = {
  tuyaPermanentStatus: null,
  tuyaPinWrittenAt: null,
  tuyaPermanentSentAt: null,
  tuyaPermanentAttempts: 0,
  tuyaPermanentLastError: null,
} as const;

/**
 * Wrapper non-bloccante. Logga gli errori ma non lancia mai.
 *
 * IMPORTANTE: su serverless (Vercel) un semplice fire-and-forget veniva SCARTATO
 * quando la funzione si congelava dopo aver risposto → il codice non veniva mai
 * scritto sul tastierino (bug: iscritto con abbonamento attivo ma senza codice).
 * `after()` registra il sync per l'esecuzione DOPO la risposta mantenendo viva la
 * funzione finché non completa — affidabile e comunque non-bloccante per l'utente.
 * Fuori da un contesto request (script/job) si degrada a fire-and-forget.
 */
export function safeSyncPinToKeypad(
  prisma: PrismaClient,
  userId: string
): void {
  const run = () =>
    syncPinToKeypad(prisma, userId).catch((err) => {
      console.error(`[tuya-pin] sync failed for ${userId}:`, err);
    });

  try {
    after(run);
  } catch {
    void run();
  }
}

/**
 * Full cleanup before user deletion.
 */
export async function removeTuyaUserCompletely(
  prisma: PrismaClient,
  userId: string
): Promise<void> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { tuyaUserId: true, tuyaPinUnlockNo: true, tuyaPinActive: true },
  });

  if (!user?.tuyaUserId) return;

  if (user.tuyaPinActive || user.tuyaPinUnlockNo) {
    await disablePin(user.tuyaUserId, user.tuyaPinUnlockNo ?? "1");
  }

  await deleteTuyaUser(user.tuyaUserId);

  await prisma.user.update({
    where: { id: userId },
    data: { tuyaUserId: null, tuyaPinUnlockNo: null, tuyaPinActive: false, ...CLEARED_PERMANENT },
  });
}
