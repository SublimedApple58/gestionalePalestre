import type { Metadata } from "next";
import { cache } from "react";
import { notFound } from "next/navigation";
import { db } from "@gestionale/db";

import { openSans } from "@/app/fonts";
import { SchedaPrintFrame } from "@/components/dashboard/scheda-print-frame";
import { SchedaPrintSheet } from "@/components/dashboard/scheda-print-sheet";
import { verifyPrintToken } from "@/lib/print-token";
import { requireSessionUser } from "@/lib/session";
import {
  authorizeSchedaPrint,
  loadPrintableScheda,
  type PrintableScheda
} from "@/lib/services/workout-template-service";

import "./stampa.css";

export const dynamic = "force-dynamic";

type StampaSchedaPageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{
    utente?: string | string[];
    /** Link di stampa firmato (vedi lib/print-token.ts): vale al posto della sessione. */
    t?: string | string[];
    /** Impaginazione iniziale: "una" colonna, altrimenti due. */
    layout?: string | string[];
  }>;
};

/**
 * Carica la scheda da stampare. Chi può stampare cosa lo decide
 * `authorizeSchedaPrint`:
 * - iscritto: la sua copia personale (`?utente` ignorato);
 * - admin e istruttore: con `?utente=<id>` la copia di quell'iscritto, senza
 *   la copia senza nome.
 * Con un link di stampa firmato (`?t=`) i permessi sono già stati controllati
 * da chi l'ha emesso: niente sessione.
 * In ogni altro caso `null` → 404.
 */
const loadScheda = cache(
  async (
    templateId: string,
    utente: string | undefined,
    token: string | undefined
  ): Promise<PrintableScheda | null> => {
    if (token) {
      const target = await verifyPrintToken(token, templateId);
      if (!target) {
        return null;
      }
      return loadPrintableScheda(db, target).catch(() => null);
    }

    const user = await requireSessionUser();

    try {
      const target = await authorizeSchedaPrint(db, {
        templateId,
        viewer: { id: user.id, role: user.role },
        memberId: utente ?? null
      });
      return await loadPrintableScheda(db, target);
    } catch {
      return null;
    }
  }
);

function singleParam(value: string | string[] | undefined): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

/** Titolo della pagina: è anche il nome proposto dal browser per "Salva come PDF". */
function schedaTitle(scheda: PrintableScheda): string {
  return scheda.member
    ? `Scheda ${scheda.member.firstName} ${scheda.member.lastName} · ${scheda.detail.name}`
    : `Scheda ${scheda.detail.name}`;
}

export async function generateMetadata({
  params,
  searchParams
}: StampaSchedaPageProps): Promise<Metadata> {
  const { id } = await params;
  const { utente, t } = await searchParams;
  const scheda = await loadScheda(id, singleParam(utente), singleParam(t));

  return {
    title: scheda ? schedaTitle(scheda) : "Scheda di allenamento",
    robots: { index: false }
  };
}

export default async function StampaSchedaPage({ params, searchParams }: StampaSchedaPageProps) {
  const { id } = await params;
  const { utente, t, layout } = await searchParams;
  const memberId = singleParam(utente);
  const token = singleParam(t);
  const scheda = await loadScheda(id, memberId, token);

  if (!scheda) {
    notFound();
  }

  // Stesso foglio in PDF: con la sessione, o con lo stesso link firmato.
  const pdfQuery = new URLSearchParams();
  if (token) {
    pdfQuery.set("t", token);
  } else if (memberId) {
    pdfQuery.set("utente", memberId);
  }
  const pdfQueryString = pdfQuery.toString();
  const pdfHref = `/api/schede/${id}/pdf${pdfQueryString ? `?${pdfQueryString}` : ""}`;

  return (
    <SchedaPrintFrame
      initialLayout={singleParam(layout) === "una" ? "una" : "due"}
      pdfHref={pdfHref}
    >
      <SchedaPrintSheet scheda={scheda} footerFontFamily={openSans.style.fontFamily} />
    </SchedaPrintFrame>
  );
}
