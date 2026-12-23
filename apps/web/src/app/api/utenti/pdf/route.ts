import { db, UserRole } from "@gestionale/db";
import { NextResponse, type NextRequest } from "next/server";

import { renderHtmlPdfStream } from "@/lib/services/html-pdf-service";
import { loadUserExportRows } from "@/lib/services/user-export-service";
import { getSessionUser } from "@/lib/session";
import {
  renderUserExportHtml,
  USER_EXPORT_MAX_ROWS,
  userExportFileName,
  userExportFilterSummary,
  userExportTitle
} from "@/lib/user-export";
import { parseUserListParams } from "@/lib/user-list";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// Avvio di Chromium a freddo + impaginazione: di norma pochi secondi.
export const maxDuration = 60;

/**
 * GET /api/utenti/pdf — l'elenco Utenti in PDF, con gli stessi parametri
 * dell'indirizzo di /utenti (`q`, `ordine`, `assoc`, `abb`, `cert`, `campo`,
 * `dal`, `al`): tutte le pagine dell'elenco filtrato, non solo quella a video.
 *
 * Solo admin, come la pagina Utenti. Sola lettura: una query con i filtri nel
 * database e i soli campi stampati; al massimo USER_EXPORT_MAX_ROWS righe.
 */
export async function GET(request: NextRequest) {
  const viewer = await getSessionUser();
  if (!viewer) {
    return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  }
  if (viewer.role !== UserRole.ADMIN) {
    return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  }

  const params = parseUserListParams(Object.fromEntries(request.nextUrl.searchParams));
  const now = new Date();

  try {
    const result = await loadUserExportRows(db, params, now);
    if (!result.ok) {
      return NextResponse.json({ error: "TOO_MANY", max: USER_EXPORT_MAX_ROWS }, { status: 422 });
    }

    const title = userExportTitle(params, now);
    const html = renderUserExportHtml({
      title,
      rows: result.rows,
      filters: userExportFilterSummary(params),
      generatedAt: now
    });
    const stream = await renderHtmlPdfStream({ html, footerLabel: `House of Muscle · ${title}` });

    console.info(`[utenti-pdf] export di ${result.rows.length} utenti richiesto da ${viewer.id}`);

    return new Response(stream, {
      headers: {
        "content-type": "application/pdf",
        "content-disposition": `attachment; filename="${userExportFileName(params, now)}"`,
        "cache-control": "private, no-store"
      }
    });
  } catch (error) {
    console.error("[utenti-pdf] generazione fallita:", error);
    return NextResponse.json({ error: "PDF_FAILED" }, { status: 502 });
  }
}
