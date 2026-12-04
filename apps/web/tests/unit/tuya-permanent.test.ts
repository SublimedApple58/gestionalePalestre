import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Regressione "codice che va di giorno e non la sera" (analisi 4/12/2026):
 *  - il permanente non parte più subito dopo il PIN: prima il DB segna PENDING,
 *    poi si aspetta, poi si invia;
 *  - un invio fallito NON viene ignorato: resta nel DB con errore e tentativi;
 *  - il job riprova solo i PENDING e fa il secondo invio ai SENT, con tetto,
 *    pausa e stop al primo errore; dopo 3 fallimenti → FAILED, mai più ritentato;
 *  - le attivazioni passano dal lock Tuya e si mettono in fila.
 */

const tuya = vi.hoisted(() => ({
  createTuyaUser: vi.fn(),
  deleteTuyaUser: vi.fn(),
  disablePin: vi.fn(),
  enablePin: vi.fn(),
  listTuyaUsers: vi.fn(),
  setUserPermanent: vi.fn(),
}));
vi.mock("@/lib/tuya/access-control", () => tuya);
vi.mock("next/server", () => ({ after: (fn: () => unknown) => fn() }));

import {
  markPinWritten,
  PERMANENT_CONFIRM_AFTER_MS,
  sendPermanent,
  syncPinToKeypad,
} from "@/lib/services/tuya-pin-service";
import { runTuyaPermanentJob } from "@/lib/services/tuya-permanent-job";
import { TuyaLockedError, withTuyaLockWait } from "@/lib/tuya/lock";

const NOW = new Date("2026-12-05T05:00:00Z");
const activeSub = {
  startsAt: new Date("2026-01-01T00:00:00Z"),
  endsAt: new Date("2027-06-01T00:00:00Z"),
  deactivatedAt: null,
  autoRenew: false,
  arrearsSuspendedAt: null,
};

type Row = Record<string, unknown> & { id: string };

function makeUser(over: Partial<Row> & { id: string }): Row {
  return {
    firstName: "N",
    lastName: over.id,
    accessCode: "000000",
    role: "SUBSCRIBER",
    tuyaUserId: `t-${over.id}`,
    tuyaPinUnlockNo: "1",
    tuyaPinActive: true,
    tuyaPermanentStatus: null,
    tuyaPinWrittenAt: null,
    tuyaPermanentSentAt: null,
    tuyaPermanentAttempts: 0,
    tuyaPermanentLastError: null,
    subscription: activeSub,
    entryPackage: null,
    ...over,
  };
}

/** Prisma finto: utenti in memoria + la riga `AppConfig` del lock. */
function fakePrisma(rows: Row[]) {
  const users = new Map(rows.map((r) => [r.id, r]));
  const config = new Map<string, string>();
  const log: string[] = [];
  const matches = (u: Row, where: Record<string, unknown>) =>
    Object.entries(where).every(([k, v]) => {
      if (v && typeof v === "object" && "in" in (v as object)) return (v as { in: unknown[] }).in.includes(u[k]);
      if (v && typeof v === "object" && "not" in (v as object)) return u[k] !== (v as { not: unknown }).not;
      return u[k] === v;
    });
  return {
    users,
    config,
    log,
    user: {
      findUniqueOrThrow: async ({ where }: { where: { id: string } }) => {
        const u = users.get(where.id);
        if (!u) throw new Error("not found");
        return { ...u };
      },
      findUnique: async ({ where }: { where: { id: string } }) => users.get(where.id) ?? null,
      findMany: async ({ where }: { where: Record<string, unknown> }) =>
        [...users.values()].filter((u) => matches(u, where)).map((u) => ({ ...u })),
      update: async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
        Object.assign(users.get(where.id)!, data);
        log.push(`update:${where.id}:${String(data.tuyaPermanentStatus ?? "")}`);
        return {};
      },
      updateMany: async ({ where, data }: { where: Record<string, unknown>; data: Record<string, unknown> }) => {
        const hit = [...users.values()].filter((u) => matches(u, where));
        hit.forEach((u) => Object.assign(u, data));
        return { count: hit.length };
      },
    },
    appConfig: {
      create: async ({ data }: { data: { key: string; value: string } }) => {
        if (config.has(data.key)) throw new Error("unique");
        config.set(data.key, data.value);
        return {};
      },
      findUnique: async ({ where }: { where: { key: string } }) =>
        config.has(where.key) ? { key: where.key, value: config.get(where.key)! } : null,
      updateMany: async ({ where, data }: { where: { key: string; value: string }; data: { value: string } }) => {
        if (config.get(where.key) !== where.value) return { count: 0 };
        config.set(where.key, data.value);
        return { count: 1 };
      },
      deleteMany: async ({ where }: { where: { key: string; value: string } }) => {
        if (config.get(where.key) === where.value) config.delete(where.key);
        return { count: 1 };
      },
    },
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  tuya.enablePin.mockResolvedValue("1");
  tuya.setUserPermanent.mockResolvedValue(true);
  tuya.createTuyaUser.mockResolvedValue("t-new");
});

describe("sendPermanent", () => {
  it("riuscito poco dopo il PIN → SENT (serve il secondo invio)", async () => {
    const prisma = fakePrisma([makeUser({ id: "a", tuyaPermanentStatus: "PENDING", tuyaPinWrittenAt: new Date(NOW.getTime() - 20_000) })]);
    const out = await sendPermanent(prisma as never, "a", NOW);
    expect(out).toEqual({ ok: true, status: "SENT" });
    expect(prisma.users.get("a")).toMatchObject({ tuyaPermanentStatus: "SENT", tuyaPermanentSentAt: NOW, tuyaPermanentAttempts: 0 });
    expect(tuya.setUserPermanent).toHaveBeenCalledTimes(1);
  });

  it("riuscito a PIN ormai presente (≥ 10 min) → CONFIRMED", async () => {
    const prisma = fakePrisma([makeUser({ id: "a", tuyaPermanentStatus: "SENT", tuyaPinWrittenAt: new Date(NOW.getTime() - PERMANENT_CONFIRM_AFTER_MS) })]);
    expect(await sendPermanent(prisma as never, "a", NOW)).toEqual({ ok: true, status: "CONFIRMED" });
  });

  it("member precedente al tracciamento (nessuna data PIN) → CONFIRMED", async () => {
    const prisma = fakePrisma([makeUser({ id: "a" })]);
    expect(await sendPermanent(prisma as never, "a", NOW)).toEqual({ ok: true, status: "CONFIRMED" });
  });

  it("fallito → NON ignorato: errore e tentativi nel DB, una sola chiamata, nessun retry", async () => {
    tuya.setUserPermanent.mockRejectedValue(new Error("Tuya API error [2328]: operation in progress"));
    const prisma = fakePrisma([makeUser({ id: "a", tuyaPermanentStatus: "PENDING", tuyaPinWrittenAt: NOW })]);
    const out = await sendPermanent(prisma as never, "a", NOW);
    expect(out).toEqual({ ok: false, status: "PENDING", error: "Tuya API error [2328]: operation in progress" });
    expect(prisma.users.get("a")).toMatchObject({
      tuyaPermanentStatus: "PENDING",
      tuyaPermanentAttempts: 1,
      tuyaPermanentLastError: "Tuya API error [2328]: operation in progress",
    });
    expect(tuya.setUserPermanent).toHaveBeenCalledTimes(1);
  });

  it("terzo fallimento consecutivo → FAILED", async () => {
    tuya.setUserPermanent.mockRejectedValue(new Error("boom"));
    const prisma = fakePrisma([makeUser({ id: "a", tuyaPermanentStatus: "PENDING", tuyaPermanentAttempts: 2 })]);
    expect((await sendPermanent(prisma as never, "a", NOW)).status).toBe("FAILED");
    expect(prisma.users.get("a")).toMatchObject({ tuyaPermanentStatus: "FAILED", tuyaPermanentAttempts: 3 });
  });

  it("secondo invio fallito: resta SENT (il primo era riuscito)", async () => {
    tuya.setUserPermanent.mockRejectedValue(new Error("boom"));
    const prisma = fakePrisma([makeUser({ id: "a", tuyaPermanentStatus: "SENT" })]);
    expect((await sendPermanent(prisma as never, "a", NOW)).status).toBe("SENT");
  });
});

describe("syncPinToKeypad", () => {
  const inactive = { tuyaPinActive: false, tuyaPinUnlockNo: null };

  it("ordine: PIN → DB segnato PENDING → attesa → permanente (mai permanente prima del PIN)", async () => {
    const prisma = fakePrisma([makeUser({ id: "a", accessCode: "123456", ...inactive })]);
    const order: string[] = [];
    tuya.enablePin.mockImplementation(async () => {
      order.push("pin");
      return "1";
    });
    tuya.setUserPermanent.mockImplementation(async () => {
      order.push(`permanent(db=${prisma.users.get("a")!.tuyaPermanentStatus})`);
      return true;
    });

    await syncPinToKeypad(prisma as never, "a", { permanentWaitMs: 0 });

    expect(order).toEqual(["pin", "permanent(db=PENDING)"]);
    expect(prisma.users.get("a")).toMatchObject({ tuyaPinActive: true, tuyaPermanentStatus: "SENT" });
    expect(prisma.users.get("a")!.tuyaPinWrittenAt).toBeInstanceOf(Date);
    expect(prisma.config.size).toBe(0); // lock rilasciato
  });

  it("permanente fallito: il PIN resta attivo e il permanente resta PENDING con l'errore", async () => {
    tuya.setUserPermanent.mockRejectedValue(new Error("Tuya API error [2328]: operation in progress"));
    const prisma = fakePrisma([makeUser({ id: "a", ...inactive })]);
    await syncPinToKeypad(prisma as never, "a", { permanentWaitMs: 0 });
    expect(prisma.users.get("a")).toMatchObject({
      tuyaPinActive: true,
      tuyaPermanentStatus: "PENDING",
      tuyaPermanentAttempts: 1,
    });
    expect(prisma.users.get("a")!.tuyaPermanentLastError).toContain("2328");
  });

  it("permanent: defer (cron) → PIN scritto, nessun permanente, PENDING per il job", async () => {
    const prisma = fakePrisma([makeUser({ id: "a", ...inactive })]);
    await syncPinToKeypad(prisma as never, "a", { lockHeld: true, permanent: "defer" });
    expect(tuya.enablePin).toHaveBeenCalledTimes(1);
    expect(tuya.setUserPermanent).not.toHaveBeenCalled();
    expect(prisma.users.get("a")).toMatchObject({ tuyaPinActive: true, tuyaPermanentStatus: "PENDING" });
  });

  it("PIN già attivo → nessuna chiamata Tuya", async () => {
    const prisma = fakePrisma([makeUser({ id: "a" })]);
    await syncPinToKeypad(prisma as never, "a", { permanentWaitMs: 0 });
    expect(tuya.enablePin).not.toHaveBeenCalled();
    expect(tuya.setUserPermanent).not.toHaveBeenCalled();
  });

  it("due attivazioni in parallelo dello stesso iscritto → in fila sul lock, un solo PIN scritto", async () => {
    const prisma = fakePrisma([makeUser({ id: "a", ...inactive })]);
    let inFlight = 0;
    let maxInFlight = 0;
    tuya.enablePin.mockImplementation(async () => {
      inFlight++;
      maxInFlight = Math.max(maxInFlight, inFlight);
      await new Promise((r) => setTimeout(r, 50));
      inFlight--;
      return "1";
    });
    // Partono insieme (webhook + pagina di successo): la seconda trova il lock
    // occupato, aspetta (poll 3 s) e poi vede il PIN già attivo.
    await Promise.all([
      syncPinToKeypad(prisma as never, "a", { permanentWaitMs: 0 }),
      syncPinToKeypad(prisma as never, "a", { permanentWaitMs: 0 }),
    ]);
    expect(tuya.enablePin).toHaveBeenCalledTimes(1);
    expect(maxInFlight).toBe(1);
    expect(prisma.config.size).toBe(0);
  }, 15_000);

  it("member nuovo: creato, primo permanente alla creazione, poi quello tracciato dopo il PIN", async () => {
    const prisma = fakePrisma([makeUser({ id: "a", tuyaUserId: null, ...inactive })]);
    await syncPinToKeypad(prisma as never, "a", { permanentWaitMs: 0 });
    expect(tuya.createTuyaUser).toHaveBeenCalledTimes(1);
    expect(tuya.setUserPermanent).toHaveBeenCalledTimes(2);
    expect(prisma.users.get("a")).toMatchObject({ tuyaUserId: "t-new", tuyaPermanentStatus: "SENT" });
  });
});

describe("lock sulle attivazioni", () => {
  it("lock occupato oltre l'attesa → TuyaLockedError, la funzione non parte", async () => {
    const prisma = fakePrisma([]);
    prisma.config.set("tuya:lock", `${Date.now() + 60_000}|cron:tuya-pin-health`);
    const fn = vi.fn();
    await expect(withTuyaLockWait(prisma as never, "sync:a", fn, { waitMs: 20, pollMs: 5 })).rejects.toBeInstanceOf(TuyaLockedError);
    expect(fn).not.toHaveBeenCalled();
  });

  it("lock che si libera durante l'attesa → la funzione parte", async () => {
    const prisma = fakePrisma([]);
    prisma.config.set("tuya:lock", `${Date.now() + 30}|sync:altro`); // scade tra 30 ms
    const out = await withTuyaLockWait(prisma as never, "sync:a", async () => "fatto", { waitMs: 500, pollMs: 20 });
    expect(out).toBe("fatto");
  });

  it("serratura occupata dal cron: l'attivazione fallisce in modo esplicito, senza chiamate Tuya", async () => {
    const prisma = fakePrisma([makeUser({ id: "a", tuyaPinActive: false })]);
    prisma.config.set("tuya:lock", `${Date.now() + 600_000}|cron:tuya-pin-health`);
    vi.useFakeTimers();
    const p = syncPinToKeypad(prisma as never, "a").catch((e) => e);
    await vi.advanceTimersByTimeAsync(60_000);
    vi.useRealTimers();
    expect(await p).toBeInstanceOf(TuyaLockedError);
    expect(tuya.enablePin).not.toHaveBeenCalled();
  });
});

describe("runTuyaPermanentJob", () => {
  const old = new Date(NOW.getTime() - 6 * 3600_000);

  it("prima i PENDING, poi il secondo invio ai SENT; ignora CONFIRMED, sconosciuti e non idonei", async () => {
    const prisma = fakePrisma([
      makeUser({ id: "sent", tuyaPermanentStatus: "SENT", tuyaPinWrittenAt: old }),
      makeUser({ id: "pend", tuyaPermanentStatus: "PENDING", tuyaPinWrittenAt: old }),
      makeUser({ id: "conf", tuyaPermanentStatus: "CONFIRMED", tuyaPinWrittenAt: old }),
      makeUser({ id: "legacy" }),
      makeUser({ id: "scaduto", tuyaPermanentStatus: "PENDING", tuyaPinWrittenAt: old, subscription: { ...activeSub, endsAt: new Date("2026-02-01T00:00:00Z") } }),
    ]);
    const r = await runTuyaPermanentJob(prisma as never, { now: NOW, delayMs: 0 });
    expect(r).toMatchObject({ pending: 1, toConfirm: 1, sent: 2, confirmed: 2, remaining: 0, stoppedOnError: false, tuyaCalls: 2 });
    expect(tuya.setUserPermanent.mock.calls.map((c) => c[0])).toEqual(["t-pend", "t-sent"]);
    expect(prisma.users.get("pend")!.tuyaPermanentStatus).toBe("CONFIRMED");
    expect(prisma.users.get("sent")!.tuyaPermanentStatus).toBe("CONFIRMED");
  });

  it("PIN scritto da poco: PENDING < 2 min e SENT < 10 min non si toccano (invio in corso / PIN non ancora arrivato)", async () => {
    const prisma = fakePrisma([
      makeUser({ id: "p", tuyaPermanentStatus: "PENDING", tuyaPinWrittenAt: new Date(NOW.getTime() - 30_000) }),
      makeUser({ id: "s", tuyaPermanentStatus: "SENT", tuyaPinWrittenAt: new Date(NOW.getTime() - 5 * 60_000) }),
    ]);
    const r = await runTuyaPermanentJob(prisma as never, { now: NOW, delayMs: 0 });
    expect(r.sent).toBe(0);
    expect(tuya.setUserPermanent).not.toHaveBeenCalled();
  });

  it("tetto per esecuzione: al massimo 3 scritture, il resto resta in coda", async () => {
    const prisma = fakePrisma(
      ["a", "b", "c", "d", "e"].map((id) => makeUser({ id, tuyaPermanentStatus: "PENDING", tuyaPinWrittenAt: old }))
    );
    const r = await runTuyaPermanentJob(prisma as never, { now: NOW, delayMs: 0 });
    expect(r).toMatchObject({ pending: 5, sent: 3, remaining: 2, tuyaCalls: 3 });
    expect(tuya.setUserPermanent).toHaveBeenCalledTimes(3);
  });

  it("stop al primo errore Tuya: nessun'altra scrittura, errore registrato", async () => {
    tuya.setUserPermanent.mockRejectedValueOnce(new Error("Tuya API error [2328]: operation in progress"));
    const prisma = fakePrisma(
      ["a", "b", "c"].map((id) => makeUser({ id, tuyaPermanentStatus: "PENDING", tuyaPinWrittenAt: old }))
    );
    const r = await runTuyaPermanentJob(prisma as never, { now: NOW, delayMs: 0 });
    expect(r).toMatchObject({ sent: 0, stoppedOnError: true, tuyaCalls: 1, remaining: 3 });
    expect(r.errors[0]).toContain("2328");
    expect(tuya.setUserPermanent).toHaveBeenCalledTimes(1);
    expect(prisma.users.get("a")).toMatchObject({ tuyaPermanentStatus: "PENDING", tuyaPermanentAttempts: 1 });
  });

  it("FAILED (3 tentativi esauriti): elencato per l'intervento manuale, mai più ritentato", async () => {
    const prisma = fakePrisma([
      makeUser({ id: "f", firstName: "Mario", lastName: "Rossi", accessCode: "111111", tuyaPermanentStatus: "FAILED", tuyaPermanentAttempts: 3, tuyaPermanentLastError: "boom", tuyaPinWrittenAt: old }),
    ]);
    const r = await runTuyaPermanentJob(prisma as never, { now: NOW, delayMs: 0 });
    expect(r.failed).toEqual(["Mario Rossi (111111): boom"]);
    expect(tuya.setUserPermanent).not.toHaveBeenCalled();
  });

  it("pausa tra le scritture rispettata (≥ delayMs tra una e l'altra)", async () => {
    const prisma = fakePrisma(["a", "b"].map((id) => makeUser({ id, tuyaPermanentStatus: "PENDING", tuyaPinWrittenAt: old })));
    const at: number[] = [];
    tuya.setUserPermanent.mockImplementation(async () => {
      at.push(Date.now());
      return true;
    });
    await runTuyaPermanentJob(prisma as never, { now: NOW, delayMs: 40 });
    expect(at).toHaveLength(2);
    expect(at[1]! - at[0]!).toBeGreaterThanOrEqual(35);
  });

  it("dry (maxWrites 0): solo conteggio, zero chiamate Tuya", async () => {
    const prisma = fakePrisma([makeUser({ id: "a", tuyaPermanentStatus: "PENDING", tuyaPinWrittenAt: old })]);
    const r = await runTuyaPermanentJob(prisma as never, { now: NOW, maxWrites: 0 });
    expect(r).toMatchObject({ pending: 1, sent: 0, tuyaCalls: 0, remaining: 1 });
    expect(tuya.setUserPermanent).not.toHaveBeenCalled();
  });
});

describe("markPinWritten", () => {
  it("nuovo PIN → azzera lo stato precedente e riparte da PENDING", async () => {
    const prisma = fakePrisma([makeUser({ id: "a", tuyaPermanentStatus: "FAILED", tuyaPermanentAttempts: 3, tuyaPermanentLastError: "x", tuyaPinActive: false })]);
    await markPinWritten(prisma as never, "a", "1", NOW);
    expect(prisma.users.get("a")).toMatchObject({
      tuyaPinActive: true,
      tuyaPinWrittenAt: NOW,
      tuyaPermanentStatus: "PENDING",
      tuyaPermanentAttempts: 0,
      tuyaPermanentLastError: null,
    });
  });
});
