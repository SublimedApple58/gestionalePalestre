import Link from "next/link";
import { ChevronRight } from "lucide-react";

import { Status } from "@/components/ui/status";
import { daysUntil } from "@/lib/association";

import { DashList } from "./dash-list";

export type ExpiringAssociationRow = {
  id: string;
  firstName: string;
  lastName: string;
  associationExpiresAt: Date;
};

export function AssociationExpiringSection({
  items,
  limit,
  href
}: {
  items: ExpiringAssociationRow[];
  limit?: number;
  href?: string;
}) {
  const visible = typeof limit === "number" ? items.slice(0, limit) : items;

  return (
    <DashList title="Associazioni in scadenza" count={items.length} limit={limit} href={href}>
      <ul className="ui-rows">
        {visible.map((u) => {
          const days = daysUntil(new Date(u.associationExpiresAt));
          const expired = days < 0;
          return (
            <li key={u.id}>
              <Link href={`/utenti?utente=${u.id}`} className="ui-row">
                <div className="ui-row-main">
                  <div className="ui-row-title">
                    {u.firstName} {u.lastName}
                  </div>
                  <div className="ui-row-sub">
                    {expired ? "Scaduta il " : "Scade il "}
                    {new Date(u.associationExpiresAt).toLocaleDateString("it-IT")}
                  </div>
                </div>
                <Status tone={expired ? "bad" : "warn"} strong>
                  {expired ? "Scaduta" : days === 0 ? "Oggi" : `Tra ${days} gg`}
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
