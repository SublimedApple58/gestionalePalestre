"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ChevronRight, ClipboardList, Printer, Search } from "lucide-react";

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
    return "Non assegnata";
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
    return (
      <div className="empty-state schede-empty">
        <ClipboardList size={28} aria-hidden="true" />
        <p>Nessuna scheda.</p>
        <span>Le schede si creano dall&apos;app, nella sezione Schede.</span>
      </div>
    );
  }

  return (
    <div className="staff-schede">
      <div className="staff-schede-search">
        <Search size={16} aria-hidden="true" />
        <input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Cerca per nome o istruttore"
          aria-label="Cerca una scheda"
        />
        <span className="staff-schede-count" aria-live="polite">
          {visible.length === schede.length
            ? `${schede.length} schede`
            : `${visible.length} di ${schede.length}`}
        </span>
      </div>

      {visible.length === 0 ? (
        <p className="staff-schede-none">Nessuna scheda corrisponde alla ricerca.</p>
      ) : (
        <ul className="staff-schede-list" role="list">
          {visible.map((scheda) => (
            <li key={scheda.id} className="staff-scheda-row">
              <Link href={`/schede/${scheda.id}`} className="staff-scheda-main">
                <span className="staff-scheda-title">{scheda.name}</span>
                <span className="staff-scheda-meta">
                  {`${scheda.createdBy.firstName} ${scheda.createdBy.lastName}`}
                  <span aria-hidden="true"> · </span>
                  {scheda.daysPerWeek === 1 ? "1 giorno" : `${scheda.daysPerWeek} giorni`}
                  <span aria-hidden="true"> · </span>
                  {assigneesLabel(scheda.assigneeCount)}
                  <span className="staff-scheda-date">
                    <span aria-hidden="true"> · </span>
                    {`aggiornata il ${dateFormatter.format(new Date(scheda.updatedAt))}`}
                  </span>
                </span>
                <ChevronRight size={18} aria-hidden="true" className="staff-scheda-chevron" />
              </Link>
              {/* Copia senza nome, in una nuova scheda del browser. */}
              <a
                href={`/schede/${scheda.id}/stampa`}
                target="_blank"
                rel="noopener"
                className="staff-scheda-print"
                aria-label={`Stampa la scheda ${scheda.name}`}
              >
                <Printer size={18} aria-hidden="true" />
                <span>Stampa</span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
