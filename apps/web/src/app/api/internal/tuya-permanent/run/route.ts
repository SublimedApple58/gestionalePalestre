import { db } from "@gestionale/db";
import { NextResponse } from "next/server";

import { runTuyaPermanentJob } from "@/lib/services/tuya-permanent-job";
import { withTuyaBudget } from "@/lib/tuya/client";
import { withTuyaLock } from "@/lib/tuya/lock";

export const runtime = "nodejs";
export const maxDuration = 300;

// 3 scritture + token: il client Tuya si ferma da solo oltre questo tetto.
const CRON_CALL_BUDGET = 5;

function isAuthorized(request: Request): boolean {
  const expected = process.env.CRON_SECRET;
  if (!expected) return false;
  const bearer = request.headers.get("authorization")?.replace("Bearer ", "")?.trim();
  const headerSecret = request.headers.get("x-cron-secret")?.trim();
  return bearer === expected || headerSecret === expected;
}

/**
 * Cron dei permanenti in sospeso (vedi `tuya-permanent-job.ts`): invia il
 * permanente ai member PENDING e il secondo invio di conferma ai SENT.
 * Al massimo 3 scritture per esecuzione, ≥ 60 s tra una e l'altra; il cron gira
 * 10 volte a notte → tetto di 30 scritture a notte. Nessun parametro: non è una
 * route manuale (per un singolo iscritto usare `tuya-pin-resync?mode=permanent`).
 *
 * `?dry=1` → solo conteggio dal DB (zero chiamate Tuya, nessuna scrittura).
 */
export async function GET(request: Request): Promise<NextResponse> {
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  }

  const params = new URL(request.url).searchParams;
  const unknown = [...params.keys()].filter((k) => k !== "dry");
  if (unknown.length) {
    return NextResponse.json({ error: `parametri sconosciuti: ${unknown.join(", ")}` }, { status: 400 });
  }
  if (params.get("dry") === "1") {
    const summary = await runTuyaPermanentJob(db, { maxWrites: 0 });
    return NextResponse.json({ dryRun: true, ...summary, failed: summary.failed.length });
  }

  const locked = await withTuyaLock(db, "cron:tuya-permanent", () =>
    withTuyaBudget({ max: CRON_CALL_BUDGET }, () => runTuyaPermanentJob(db))
  );
  if ("busy" in locked) {
    console.error(`[tuya-permanent] saltato: lock Tuya occupato da ${locked.busy}`);
    return NextResponse.json({ error: "TUYA_LOCKED", heldBy: locked.busy }, { status: 409 });
  }
  const summary = locked.result.result;
  const tuyaCalls = locked.result.tuyaCalls;

  console.log(
    `[tuya-permanent] completed: tuyaCalls=${tuyaCalls} pending=${summary.pending} toConfirm=${summary.toConfirm} ` +
      `sent=${summary.sent} confirmed=${summary.confirmed} remaining=${summary.remaining} ` +
      `stoppedOnError=${summary.stoppedOnError} failed=${summary.failed.length} errors=${JSON.stringify(summary.errors)}`
  );
  if (summary.failed.length) {
    // In chiaro solo nei log: servono per l'intervento manuale.
    console.error(`[tuya-permanent] FAILED (intervento manuale): ${JSON.stringify(summary.failed)}`);
  }

  return NextResponse.json({ ...summary, tuyaCalls });
}
