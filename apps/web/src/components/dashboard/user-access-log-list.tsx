"use client";

import { RefreshCw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import type { AccessEventType } from "@gestionale/db";

import { Button } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";
import { Section } from "@/components/ui/page";
import { EmptyState, Notice, Status, type Tone } from "@/components/ui/status";
import { DrawerListSkeleton } from "./drawer-list-skeleton";

type AccessRow = {
  id: string;
  eventType: AccessEventType;
  note: string | null;
  occurredAt: string;
};

const EVENT_LABEL: Record<AccessEventType, string> = {
  KEYPAD_UNLOCK: "Ingresso tastierino",
  DOOR_OPEN: "Apertura porta (remoto)",
  ENTRY_SIMULATION: "Simulazione (storico)"
};

const EVENT_TONE: Record<AccessEventType, Tone> = {
  KEYPAD_UNLOCK: "ok",
  DOOR_OPEN: "info",
  ENTRY_SIMULATION: "neutral"
};

const dateFormatter = new Intl.DateTimeFormat("it-IT", {
  timeZone: "Europe/Rome",
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit"
});

export function UserAccessLogList({ userId }: { userId: string }) {
  const [items, setItems] = useState<AccessRow[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchPage = useCallback(
    async (curCursor: string | null) => {
      const params = new URLSearchParams();
      if (curCursor) params.set("cursor", curCursor);
      params.set("limit", "30");
      const res = await fetch(`/api/utenti/${userId}/access-events?${params.toString()}`);
      if (!res.ok) throw new Error(`Errore server (${res.status})`);
      return (await res.json()) as { items: AccessRow[]; nextCursor: string | null };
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
      console.warn("[access-events] loadMore failed:", e);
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
      title="Storico accessi"
      actions={
        <IconButton size="sm" label="Aggiorna" onClick={refresh}>
          <RefreshCw aria-hidden="true" />
        </IconButton>
      }
    >
      {items.length === 0 ? (
        <EmptyState layout="inline">Nessun ingresso registrato per questo iscritto.</EmptyState>
      ) : (
        <ul className="ui-rows" data-flush="true">
          {items.map((it) => (
            <li key={it.id} className="ui-row" data-align="start">
              <div className="ui-row-main">
                <Status tone={EVENT_TONE[it.eventType] ?? "neutral"}>{EVENT_LABEL[it.eventType] ?? it.eventType}</Status>
                {it.note ? (
                  <div className="ui-row-sub" data-wrap="true">
                    {it.note}
                  </div>
                ) : null}
              </div>
              <div className="ui-row-aside">{dateFormatter.format(new Date(it.occurredAt))}</div>
            </li>
          ))}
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
