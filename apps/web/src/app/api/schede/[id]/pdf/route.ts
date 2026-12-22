import { db } from "@gestionale/db";
import { NextResponse, type NextRequest } from "next/server";

import { verifyMobileAccessToken } from "@/lib/auth/mobile-token";
import {
  PRINT_INTERNAL_TTL_SECONDS,
  signPrintToken,
  verifyPrintToken
} from "@/lib/print-token";
import { renderSchedaPdf } from "@/lib/services/scheda-pdf-service";
import {
  authorizeSchedaPrint,
  type SchedaPrintTarget,
  type SchedaViewer
} from "@/lib/services/workout-template-service";
import { getSessionUser } from "@/lib/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// Avvio di Chromium + caricamento delle foto: di norma 5-15 secondi.
export const maxDuration = 60;

/** Chi sta chiedendo: sessione web (cookie) oppure app (Authorization: Bearer). */
async function resolveViewer(request: NextRequest): Promise<SchedaViewer | null> {
  const authHeader = request.headers.get("authorization");
  if (authHeader?.startsWith("Bearer ")) {
    try {
      const payload = await verifyMobileAccessToken(authHeader.slice("Bearer ".length).trim());
      const user = await db.user.findUnique({
        where: { id: payload.sub },
        select: { id: true, role: true }
      });
      return user;
    } catch {
      return null;
    }
  }

  const sessionUser = await getSessionUser();
  return sessionUser ? { id: sessionUser.id, role: sessionUser.role } : null;
}

/** Nome del file: "Scheda Mario Rossi - Forza.pdf", senza caratteri vietati. */
function pdfFileName(title: string): string {
  const clean = title
    .replace(/·/g, "-")
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return `${clean || "Scheda di allenamento"}.pdf`;
}

/**
 * GET /api/schede/[id]/pdf — il PDF della scheda, uguale alla stampa del web.
 *
 * Query: `utente=<id>` copia personale di quell'iscritto (staff);
 *        `layout=una|due` impaginazione (predefinita: due colonne);
 *        `t=<token>` link di stampa firmato, al posto di sessione o Bearer.
 * Permessi: authorizeSchedaPrint. Ogni caso non ammesso → 404.
 */
export async function GET(request: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const query = request.nextUrl.searchParams;

  let target: SchedaPrintTarget | null = null;
  const linkToken = query.get("t");
  if (linkToken) {
    target = await verifyPrintToken(linkToken, id);
  } else {
    const viewer = await resolveViewer(request);
    if (!viewer) {
      return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
    }
    target = await authorizeSchedaPrint(db, {
      templateId: id,
      viewer,
      memberId: query.get("utente") || null
    }).catch(() => null);
  }

  if (!target) {
    return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
  }

  const pageUrl = new URL(`/schede/${id}/stampa`, request.nextUrl.origin);
  pageUrl.searchParams.set("t", await signPrintToken(target, PRINT_INTERNAL_TTL_SECONDS));
  if (query.get("layout") === "una") {
    pageUrl.searchParams.set("layout", "una");
  }

  try {
    const { pdf, title } = await renderSchedaPdf({ url: pageUrl.toString() });
    const fileName = pdfFileName(title);
    const disposition = query.get("download") === "1" ? "attachment" : "inline";

    return new Response(Buffer.from(pdf), {
      headers: {
        "content-type": "application/pdf",
        "content-length": String(pdf.byteLength),
        "content-disposition": `${disposition}; filename="scheda.pdf"; filename*=UTF-8''${encodeURIComponent(fileName)}`,
        "cache-control": "private, no-store"
      }
    });
  } catch (error) {
    console.error("[scheda-pdf] generazione fallita:", error);
    return NextResponse.json({ error: "PDF_FAILED" }, { status: 502 });
  }
}
