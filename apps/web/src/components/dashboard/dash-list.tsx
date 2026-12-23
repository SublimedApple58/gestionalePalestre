import { type ReactNode } from "react";

import { ArrowLink, PageHeader, Section } from "@/components/ui/page";

const numberFormat = new Intl.NumberFormat("it-IT", { useGrouping: "always" });

type DashListProps = {
  title: string;
  count: number;
  /** `bad` colora il conteggio: per ciò che è già scaduto o fallito. */
  tone?: "default" | "bad";
  note?: ReactNode;
  /** Con un limite è l'anteprima nella dashboard; senza, è la pagina con l'elenco intero. */
  limit?: number;
  /** Pagina con l'elenco intero (link «Vedi tutti» dell'anteprima). */
  href?: string;
  children: ReactNode;
};

/**
 * Elenco «da guardare» dell'admin. Lo stesso componente fa da sezione nella
 * dashboard (prime righe e «Vedi tutti») e da pagina intera.
 */
export function DashList({ title, count, tone = "default", note, limit, href, children }: DashListProps) {
  if (typeof limit === "number") {
    return (
      <Section
        title={title}
        count={count}
        countTone={tone}
        note={note}
        actions={href && count > limit ? <ArrowLink href={href}>Vedi tutti</ArrowLink> : undefined}
      >
        {children}
      </Section>
    );
  }

  return (
    <>
      <PageHeader
        title={title}
        aside={numberFormat.format(count)}
        lede={note}
        back={{ href: "/dashboard", label: "Dashboard" }}
      />
      {children}
    </>
  );
}
