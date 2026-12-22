import type { Metadata } from "next";
import { cache } from "react";
import { notFound } from "next/navigation";
import { db, UserRole } from "@gestionale/db";

import { openSans } from "@/app/fonts";
import { SchedaPrintFrame } from "@/components/dashboard/scheda-print-frame";
import { SchedaPrintSheet } from "@/components/dashboard/scheda-print-sheet";
import { requireRole } from "@/lib/session";
import {
  getPrintableScheda,
  type PrintableScheda
} from "@/lib/services/workout-template-service";

import "./stampa.css";

export const dynamic = "force-dynamic";

type StampaSchedaPageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ utente?: string | string[] }>;
};

/**
 * Carica la scheda da stampare applicando il controllo accessi:
 * - iscritto: solo le schede assegnate a lui (`?utente` ignorato);
 * - admin/reception: la scheda dell'iscritto indicato in `?utente=<id>`.
 * In ogni altro caso `null` → 404.
 */
const loadScheda = cache(
  async (templateId: string, utente: string | undefined): Promise<PrintableScheda | null> => {
    const user = await requireRole([UserRole.ADMIN, UserRole.SUBSCRIBER]);
    const memberId = user.role === UserRole.ADMIN ? utente : user.id;

    if (!memberId) {
      return null;
    }

    try {
      return await getPrintableScheda(db, templateId, memberId);
    } catch {
      return null;
    }
  }
);

function singleParam(value: string | string[] | undefined): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

export async function generateMetadata({
  params,
  searchParams
}: StampaSchedaPageProps): Promise<Metadata> {
  const { id } = await params;
  const { utente } = await searchParams;
  const scheda = await loadScheda(id, singleParam(utente));

  // Il titolo è anche il nome proposto dal browser per "Salva come PDF".
  return {
    title: scheda
      ? `Scheda ${scheda.member.firstName} ${scheda.member.lastName} · ${scheda.detail.name}`
      : "Scheda di allenamento",
    robots: { index: false }
  };
}

export default async function StampaSchedaPage({ params, searchParams }: StampaSchedaPageProps) {
  const { id } = await params;
  const { utente } = await searchParams;
  const scheda = await loadScheda(id, singleParam(utente));

  if (!scheda) {
    notFound();
  }

  return (
    <SchedaPrintFrame>
      <SchedaPrintSheet scheda={scheda} footerFontFamily={openSans.style.fontFamily} />
    </SchedaPrintFrame>
  );
}
