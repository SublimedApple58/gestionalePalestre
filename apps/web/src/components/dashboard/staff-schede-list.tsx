"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ChevronRight, Printer } from "lucide-react";

import { ButtonLink } from "@/components/ui/button";
import { SearchInput } from "@/components/ui/inputs";
import { EmptyState } from "@/components/ui/status";
import type { StaffSchedaSummary } from "@/lib/services/workout-template-service";

type StaffSchedeListProps = {
  schede: StaffSchedaSummary[];
};

const dateFormatter = new Intl.DateTimeFormat("it-IT", {
  timeZone: "Europe/Rome",
  day: "numeric",
  month: "short",
  year: "numeric"
});

function assigneesLabel(count: number): string {
  if (count === 0) {
    return "non assegnata";
  }
  return count === 1 ? "1 iscritto" : `${count} iscritti`;
}

/**
 * Elenco schede per lo staff (admin e istruttori): si cerca per nome o autore,
 * si apre la scheda, oppure si stampa subito la copia senza nome.
 */
export function StaffSchedeList({ schede }: StaffSchedeListProps) {
  const [search, setSearch] = useState("");

  const visible = useMemo(() => {
    const tokens = search.toLowerCase().trim().split(/\s+/).filter(Boolean);
    if (tokens.length === 0) {
      return schede;
    }
    return schede.filter((scheda) => {
      const haystack =
        `${scheda.name} ${scheda.createdBy.firstName} ${scheda.createdBy.lastName}`.toLowerCase();
      return tokens.every((token) => haystack.includes(token));
    });
  }, [schede, search]);

  if (schede.length === 0) {
    return <EmptyState title="Nessuna scheda">Le schede si creano dall&apos;app, nella sezione Schede.</EmptyState>;
  }

  return (
    <>
      <div className="ui-toolbar">
        <SearchInput
          value={search}
          onValueChange={setSearch}
          shortcut="/"
          placeholder="Cerca per nome o istruttore"
          aria-label="Cerca una scheda"
          wrapClassName="sch-search"
        />
        {search.trim() ? (
          <span className="t-subtle sch-found" aria-live="polite">
            {visible.length === 1 ? "1 scheda" : `${visible.length} schede`}
          </span>
        ) : null}
      </div>

      {visible.length === 0 ? (
        <EmptyState layout="inline">Nessuna scheda corrisponde alla ricerca.</EmptyState>
      ) : (
        <ul className="ui-rows">
          {visible.map((scheda) => (
            <li key={scheda.id} className="sch-row">
              <Link href={`/schede/${scheda.id}`} className="ui-row sch-row-main">
                <div className="ui-row-main">
                  <div className="ui-row-title">{scheda.name}</div>
                  <div className="ui-row-sub">
                    {`${scheda.createdBy.firstName} ${scheda.createdBy.lastName}`}
                    {" · "}
                    {scheda.daysPerWeek === 1 ? "1 giorno" : `${scheda.daysPerWeek} giorni`}
                    {" · "}
                    {assigneesLabel(scheda.assigneeCount)}
                    <span className="sch-row-date">{` · aggiornata il ${dateFormatter.format(new Date(scheda.updatedAt))}`}</span>
                  </div>
                </div>
                <ChevronRight className="ui-row-chevron" aria-hidden="true" />
              </Link>
              {/* Copia senza nome, in una nuova scheda del browser. */}
              <ButtonLink
                href={`/schede/${scheda.id}/stampa`}
                external
                target="_blank"
                rel="noopener"
                variant="ghost"
                size="sm"
                icon={<Printer aria-hidden="true" />}
                aria-label={`Stampa la scheda ${scheda.name}`}
              >
                Stampa
              </ButtonLink>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
