"use client";

import { Tabs as RadixTabs } from "radix-ui";
import { type ReactNode, useLayoutEffect, useRef, useState } from "react";

import { cx } from "@/lib/cx";

export type TabItem = {
  value: string;
  label: ReactNode;
  /** Numero accanto all'etichetta (es. quanti documenti). */
  count?: number;
  content: ReactNode;
};

type TabsProps = {
  items: TabItem[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  /** Nome dell'elenco di schede per i lettori di schermo. */
  label: string;
  /** Una scheda già aperta resta montata quando si passa a un'altra: non perde lo stato e non ricarica i dati. */
  keepMounted?: boolean;
  className?: string;
  listClassName?: string;
};

/** Schede con la riga rossa che scorre sotto la voce attiva. */
export function Tabs({ items, value, defaultValue, onValueChange, label, keepMounted, className, listClassName }: TabsProps) {
  const [inner, setInner] = useState(defaultValue ?? items[0]?.value ?? "");
  const current = value ?? inner;
  const listRef = useRef<HTMLDivElement | null>(null);
  const [ready, setReady] = useState(false);

  // Schede già viste (aggiornate in render: niente effetti).
  const [visited, setVisited] = useState<ReadonlySet<string>>(() => new Set([current]));
  if (keepMounted && !visited.has(current)) setVisited(new Set(visited).add(current));

  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list) return;

    const place = () => {
      const active = list.querySelector<HTMLElement>('[data-state="active"]');
      if (!active) return;
      list.style.setProperty("--ink-x", `${active.offsetLeft}px`);
      list.style.setProperty("--ink-w", `${active.offsetWidth}px`);
    };

    place();
    const frame = requestAnimationFrame(() => setReady(true));
    const observer = new ResizeObserver(place);
    observer.observe(list);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [current, items.length]);

  return (
    <RadixTabs.Root
      className={className}
      value={current}
      onValueChange={(next) => {
        setInner(next);
        onValueChange?.(next);
      }}
    >
      <RadixTabs.List
        ref={listRef}
        aria-label={label}
        className={cx("ui-tabs-list", listClassName)}
        data-ready={ready ? "true" : undefined}
      >
        {items.map((item) => (
          <RadixTabs.Trigger key={item.value} value={item.value} className="ui-tab">
            {item.label}
            {item.count !== undefined ? <span className="ui-tab-count">{item.count}</span> : null}
          </RadixTabs.Trigger>
        ))}
        <span className="ui-tabs-ink" aria-hidden="true" />
      </RadixTabs.List>
      {items.map((item) => (
        <RadixTabs.Content
          key={item.value}
          value={item.value}
          className="ui-tab-panel"
          forceMount={keepMounted && item.value !== current && visited.has(item.value) ? true : undefined}
        >
          {item.content}
        </RadixTabs.Content>
      ))}
    </RadixTabs.Root>
  );
}
