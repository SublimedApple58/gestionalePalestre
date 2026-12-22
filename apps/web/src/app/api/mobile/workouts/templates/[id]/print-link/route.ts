import { db } from "@gestionale/db";
import { NextResponse } from "next/server";

import { withMobileAuth } from "@/lib/auth/with-mobile-auth";
import { PRINT_LINK_TTL_SECONDS, signPrintToken } from "@/lib/print-token";
import { authorizeSchedaPrint } from "@/lib/services/workout-template-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/mobile/workouts/templates/[id]/print-link[?utente=<id>]
 *
 * Link temporaneo (10 minuti) al PDF della scheda, da scaricare o aprire
 * senza altre credenziali. 200: { pdfUrl, expiresInSeconds }.
 * Permessi: authorizeSchedaPrint (iscritto: la sua copia; staff: copia senza
 * nome, o quella dell'iscritto indicato). 404 negli altri casi.
 */
export const GET = withMobileAuth<{ id: string }>(async (request, { params, user }) => {
  const target = await authorizeSchedaPrint(db, {
    templateId: params.id,
    viewer: { id: user.id, role: user.role },
    memberId: request.nextUrl.searchParams.get("utente") || null
  }).catch(() => null);

  if (!target) {
    return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
  }

  const pdfUrl = new URL(`/api/schede/${params.id}/pdf`, request.nextUrl.origin);
  pdfUrl.searchParams.set("t", await signPrintToken(target, PRINT_LINK_TTL_SECONDS));

  return NextResponse.json({ pdfUrl: pdfUrl.toString(), expiresInSeconds: PRINT_LINK_TTL_SECONDS });
});
