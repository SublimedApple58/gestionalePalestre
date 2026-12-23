"use client";

import { RefreshCw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import type { AuditAction } from "@gestionale/db";

import { Button } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";
import { Section } from "@/components/ui/page";
import { EmptyState, Notice, Status, type Tone } from "@/components/ui/status";
import { DrawerListSkeleton } from "./drawer-list-skeleton";

type LogRow = {
  id: string;
  action: AuditAction;
  payload: unknown;
  createdAt: string;
  actor: { id: string; firstName: string; lastName: string } | null;
  targetSnapshot: { firstName: string; lastName: string; email: string } | null;
};

const ACTION_LABEL: Record<AuditAction, string> = {
  USER_CREATED: "Utente creato",
  USER_DELETED: "Utente eliminato",
  ROLE_CHANGED: "Ruolo modificato",
  INSTRUCTOR_ASSIGNED: "Istruttore assegnato",
  INSTRUCTOR_UNASSIGNED: "Istruttore rimosso",
  ADDRESS_UPDATED: "Indirizzo aggiornato",
  SUBSCRIPTION_ASSIGNED: "Abbonamento assegnato",
  SUBSCRIPTION_DEACTIVATED: "Abbonamento disattivato",
  SUBSCRIPTION_REACTIVATED: "Abbonamento riattivato",
  SUBSCRIPTION_DATE_CHANGED: "Data abbonamento modificata",
  SUBSCRIPTION_AUTO_UPDATED: "Abbonamento aggiornato dal sistema",
  ENTRY_PACKAGE_ASSIGNED: "Pacchetto ingressi assegnato",
  ENTRY_PACKAGE_REMOVED: "Pacchetto ingressi rimosso",
  DOC_APPROVED: "Documento approvato",
  DOC_REJECTED: "Documento rifiutato",
  DOC_REUPLOAD_REQUESTED: "Reupload documento richiesto",
  WORKOUT_TEMPLATE_ASSIGNED: "Scheda assegnata",
  WORKOUT_TEMPLATE_UNASSIGNED: "Scheda rimossa",
  ASSOCIATION_MEMBERSHIP_CHANGED: "Iscrizione associazione aggiornata",
  DOC_DELETED: "Documento rimosso",
  DOC_ADMIN_UPLOADED: "Documento caricato (admin)",
  PROFILE_UPDATED: "Anagrafica modificata"
};

const ACTION_TONE: Partial<Record<AuditAction, Tone>> = {
  USER_CREATED: "ok",
  USER_DELETED: "bad",
  SUBSCRIPTION_DEACTIVATED: "warn",
  SUBSCRIPTION_REACTIVATED: "ok",
  SUBSCRIPTION_ASSIGNED: "ok",
  ENTRY_PACKAGE_ASSIGNED: "ok",
  ENTRY_PACKAGE_REMOVED: "warn",
  DOC_APPROVED: "ok",
  DOC_REJECTED: "bad",
  DOC_REUPLOAD_REQUESTED: "warn"
};

const dateFormatter = new Intl.DateTimeFormat("it-IT", {
  timeZone: "Europe/Rome",
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit"
});

function fmtDay(iso: string): string {
  return new Date(iso).toLocaleDateString("it-IT", { timeZone: "Europe/Rome" });
}

function describePayload(action: AuditAction, payload: unknown): string | null {
  if (!payload || typeof payload !== "object") return null;
  const p = payload as Record<string, unknown>;

  switch (action) {
    case "ROLE_CHANGED": {
      const before = (p.before as { role?: string } | null)?.role ?? "—";
      const after = (p.after as { role?: string } | null)?.role ?? "—";
      return `${before} → ${after}`;
    }
    case "PROFILE_UPDATED": {
      const before = (p.before ?? {}) as Record<string, string | null>;
      const after = (p.after ?? {}) as Record<string, string | null>;
      const labels: Record<string, string> = {
        firstName: "Nome",
        lastName: "Cognome",
        email: "Email",
        phoneNumber: "Telefono",
        address: "Indirizzo",
        dateOfBirth: "Nascita",
        taxCode: "CF"
      };
      const show = (field: string, value: string | null | undefined) =>
        !value ? "—" : field === "dateOfBirth" ? fmtDay(`${value}T12:00:00Z`) : value;
      const parts = Object.keys(after).map(
        (f) => `${labels[f] ?? f}: ${show(f, before[f])} → ${show(f, after[f])}`
      );
      return parts.length ? parts.join(" · ") : null;
    }
    case "ADDRESS_UPDATED": {
      const after = (p.after as { address?: string | null } | null)?.address;
      return after ? `Nuovo indirizzo: "${after}"` : "Indirizzo rimosso";
    }
    case "SUBSCRIPTION_ASSIGNED": {
      const tier = p.tier as string | undefined;
      return tier ? `Tier: ${tier}` : null;
    }
    case "SUBSCRIPTION_DATE_CHANGED": {
      const after = p.after as { startsAt?: string; endsAt?: string; endsAtManual?: boolean } | null;
      if (!after?.startsAt) return null;
      const end = after.endsAt
        ? ` · scadenza ${fmtDay(after.endsAt)}${after.endsAtManual ? " (personalizzata)" : ""}`
        : "";
      return `Nuovo inizio: ${fmtDay(after.startsAt)}${end}`;
    }
    case "SUBSCRIPTION_AUTO_UPDATED": {
      const before = p.before as { endsAt?: string | null; arrearsSuspendedAt?: string | null } | null;
      const after = p.after as { endsAt?: string | null; arrearsSuspendedAt?: string | null } | null;
      const source = typeof p.source === "string" ? p.source.split(":").slice(0, 2).join(" ") : "sistema";
      const parts: string[] = [source];
      if (before?.endsAt !== after?.endsAt && after?.endsAt) {
        parts.push(`scadenza ${before?.endsAt ? fmtDay(before.endsAt) : "—"} → ${fmtDay(after.endsAt)}`);
      }
      if (!before?.arrearsSuspendedAt && after?.arrearsSuspendedAt) parts.push("accesso sospeso (rata insoluta)");
      if (before?.arrearsSuspendedAt && !after?.arrearsSuspendedAt) parts.push("sospensione rimossa");
      return parts.join(" · ");
    }
    case "DOC_APPROVED":
    case "DOC_REJECTED":
    case "DOC_REUPLOAD_REQUESTED": {
      const type = p.type as string | undefined;
      const reason = p.reason as string | undefined;
      const parts = [type ? type.replace(/_/g, " ").toLowerCase() : null, reason ? `"${reason}"` : null];
      return parts.filter(Boolean).join(" — ") || null;
    }
    default:
      return null;
  }
}

export function UserAuditLogList({ userId }: { userId: string }) {
  const [items, setItems] = useState<LogRow[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchPage = useCallback(
    async (curCursor: string | null) => {
      const params = new URLSearchParams();
      if (curCursor) params.set("cursor", curCursor);
      params.set("limit", "30");
      const res = await fetch(`/api/utenti/${userId}/audit-logs?${params.toString()}`);
      if (!res.ok) throw new Error(`Errore server (${res.status})`);
      return (await res.json()) as { items: LogRow[]; nextCursor: string | null };
    },
    [userId]
  );

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchPage(null);
      setItems(data.items);
      setCursor(data.nextCursor);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Errore");
    } finally {
      setLoading(false);
    }
  }, [fetchPage]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const loadMore = async () => {
    if (!cursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const data = await fetchPage(cursor);
      setItems((prev) => [...prev, ...data.items]);
      setCursor(data.nextCursor);
    } catch (e) {
      console.warn("[audit-log] loadMore failed:", e);
    } finally {
      setLoadingMore(false);
    }
  };

  if (loading) return <DrawerListSkeleton />;

  if (error) {
    return (
      <Notice tone="bad" action={<Button size="sm" onClick={refresh}>Riprova</Button>}>
        {error}
      </Notice>
    );
  }

  return (
    <Section
      size="sm"
      title="Cronologia azioni"
      actions={
        <IconButton size="sm" label="Aggiorna" onClick={refresh}>
          <RefreshCw aria-hidden="true" />
        </IconButton>
      }
    >
      {items.length === 0 ? (
        <EmptyState layout="inline">Nessuna azione registrata su questo utente.</EmptyState>
      ) : (
        <ul className="ui-rows" data-flush="true">
          {items.map((it) => {
            const desc = describePayload(it.action, it.payload);
            const actorName = it.actor ? `${it.actor.firstName} ${it.actor.lastName}` : "Sistema";
            return (
              <li key={it.id} className="ui-row" data-align="start">
                <div className="ui-row-main">
                  <Status tone={ACTION_TONE[it.action] ?? "neutral"} wrap>
                    {ACTION_LABEL[it.action] ?? it.action}
                  </Status>
                  {desc ? (
                    <div className="udrawer-log-desc">{desc}</div>
                  ) : null}
                  <div className="ui-row-sub">da {actorName}</div>
                </div>
                <div className="ui-row-aside">{dateFormatter.format(new Date(it.createdAt))}</div>
              </li>
            );
          })}
        </ul>
      )}

      {cursor ? (
        <div className="udrawer-more">
          <Button size="sm" onClick={loadMore} loading={loadingMore}>
            Carica altri
          </Button>
        </div>
      ) : null}
    </Section>
  );
}
