import Link from "next/link";
import { ChevronRight } from "lucide-react";

import { Status } from "@/components/ui/status";

import { DashList } from "./dash-list";

export type LowActivityRow = {
  id: string;
  firstName: string;
  lastName: string;
  lastAccessAt: Date | string | null;
};

function daysAgo(date: Date): number {
  return Math.floor((Date.now() - date.getTime()) / 86400000);
}

export function LowActivitySection({
  items,
  days = 15,
  limit,
  href
}: {
  items: LowActivityRow[];
  days?: number;
  limit?: number;
  href?: string;
}) {
  const visible = typeof limit === "number" ? items.slice(0, limit) : items;

  return (
    <DashList
      title="Iscritti poco attivi"
      count={items.length}
      note={`Abbonamento attivo, ma nessun ingresso da almeno ${days} giorni.`}
      // È sempre una sezione della dashboard: non ha una pagina sua.
      limit={limit ?? items.length}
      href={href}
    >
      <ul className="ui-rows">
        {visible.map((u) => {
          const last = u.lastAccessAt ? new Date(u.lastAccessAt) : null;
          const gone = last ? daysAgo(last) : null;
          const cold = last === null || (gone !== null && gone >= 30);
          return (
            <li key={u.id}>
              <Link href={`/utenti?utente=${u.id}`} className="ui-row">
                <div className="ui-row-main">
                  <div className="ui-row-title">
                    {u.firstName} {u.lastName}
                  </div>
                  <div className="ui-row-sub">
                    {last ? `Ultimo ingresso il ${last.toLocaleDateString("it-IT")}` : "Nessun ingresso registrato"}
                  </div>
                </div>
                <Status tone={cold ? "bad" : "warn"} strong>
                  {last === null ? "Mai" : gone === 0 ? "Oggi" : `${gone} gg fa`}
                </Status>
                <ChevronRight className="ui-row-chevron" aria-hidden="true" />
              </Link>
            </li>
          );
        })}
      </ul>
    </DashList>
  );
}
