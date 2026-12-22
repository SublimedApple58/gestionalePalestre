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
 * Link temporanei (10 minuti) per stampare la scheda senza altre credenziali:
 * il PDF pronto e la pagina di stampa del web.
 * 200: { pdfUrl, pageUrl, expiresInSeconds }.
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

  const token = await signPrintToken(target, PRINT_LINK_TTL_SECONDS);
  const pdfUrl = new URL(`/api/schede/${params.id}/pdf`, request.nextUrl.origin);
  pdfUrl.searchParams.set("t", token);
  const pageUrl = new URL(`/schede/${params.id}/stampa`, request.nextUrl.origin);
  pageUrl.searchParams.set("t", token);

  return NextResponse.json({
    pdfUrl: pdfUrl.toString(),
    pageUrl: pageUrl.toString(),
    expiresInSeconds: PRINT_LINK_TTL_SECONDS
  });
});
