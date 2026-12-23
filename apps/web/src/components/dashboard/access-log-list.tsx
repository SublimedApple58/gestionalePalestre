import Link from "next/link";
import { UserRole, type AccessEventType } from "@gestionale/db";

import { formatRomeDateTime } from "@/lib/datetime";
import { roleLabel } from "@/lib/roles";

import { UserAvatar } from "../ui/user-avatar";

export type AccessLogRow = {
  id: string;
  eventType: AccessEventType;
  note: string | null;
  occurredAt: Date;
  user: {
    id: string;
    firstName: string;
    lastName: string;
    role: UserRole;
  };
};

const ACCESS_EVENT_LABEL: Record<AccessEventType, string> = {
  KEYPAD_UNLOCK: "Ingresso tastierino",
  DOOR_OPEN: "Apertura porta (remoto)",
  ENTRY_SIMULATION: "Simulazione (storico)"
};

const ACCESS_EVENT_SHORT: Record<AccessEventType, string> = {
  KEYPAD_UNLOCK: "Tastierino",
  DOOR_OPEN: "Porta da remoto",
  ENTRY_SIMULATION: "Simulazione"
};

const shortTime = new Intl.DateTimeFormat("it-IT", {
  timeZone: "Europe/Rome",
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit"
});

/**
 * Ingressi, dal più recente. `compact` per la colonna stretta della
 * dashboard: una riga sola di dettaglio. Ogni riga porta alla scheda utente.
 */
export function AccessLogList({
  logs,
  profilePhotoUrls = {},
  limit,
  compact
}: {
  logs: AccessLogRow[];
  profilePhotoUrls?: Record<string, string>;
  limit?: number;
  compact?: boolean;
}) {
  const visible = typeof limit === "number" ? logs.slice(0, limit) : logs;

  return (
    <ul className="ui-rows" data-flush={compact ? "true" : undefined}>
      {visible.map((log) => (
        <li key={log.id}>
          <Link href={`/utenti?utente=${log.user.id}`} className="ui-row">
            <UserAvatar
              firstName={log.user.firstName}
              lastName={log.user.lastName}
              profilePhotoUrl={profilePhotoUrls[log.user.id]}
              size="sm"
            />
            <div className="ui-row-main">
              <div className="ui-row-title">
                {log.user.firstName} {log.user.lastName}
                {log.user.role !== UserRole.SUBSCRIBER ? (
                  <span className="dash-row-role"> · {roleLabel(log.user.role)}</span>
                ) : null}
              </div>
              <div className="ui-row-sub" data-wrap={compact ? undefined : "true"}>
                {compact
                  ? `${ACCESS_EVENT_SHORT[log.eventType] ?? log.eventType} · ${shortTime.format(new Date(log.occurredAt))}`
                  : `${ACCESS_EVENT_LABEL[log.eventType] ?? log.eventType}${log.note ? ` · ${log.note}` : ""}`}
              </div>
            </div>
            {compact ? null : <span className="ui-row-aside">{formatRomeDateTime(log.occurredAt)}</span>}
          </Link>
        </li>
      ))}
    </ul>
  );
}
