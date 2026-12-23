"use client";

import { type KeyboardEvent, type ReactNode, useLayoutEffect, useRef, useState } from "react";

import { cx } from "@/lib/cx";

export type SegmentedOption<T extends string> = {
  value: T;
  label: ReactNode;
};

type SegmentedProps<T extends string> = {
  value: T;
  onValueChange: (value: T) => void;
  options: ReadonlyArray<SegmentedOption<T>>;
  /** Nome del gruppo per i lettori di schermo. */
  label: string;
  size?: "sm" | "md";
  block?: boolean;
  className?: string;
};

/**
 * Scelta fra poche opzioni alternative. Il cursore scorre da una voce
 * all'altra; con le frecce ci si sposta da tastiera.
 */
export function Segmented<T extends string>({
  value,
  onValueChange,
  options,
  label,
  size = "md",
  block,
  className
}: SegmentedProps<T>) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [ready, setReady] = useState(false);

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const place = () => {
      const active = root.querySelector<HTMLElement>('[aria-checked="true"]');
      if (!active) return;
      root.style.setProperty("--seg-x", `${active.offsetLeft}px`);
      root.style.setProperty("--seg-w", `${active.offsetWidth}px`);
    };

    place();
    // Il primo posizionamento è senza transizione: si accende al fotogramma dopo.
    const frame = requestAnimationFrame(() => setReady(true));
    const observer = new ResizeObserver(place);
    observer.observe(root);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [value, options.length]);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    const index = options.findIndex((option) => option.value === value);
    const next = options[(index + (event.key === "ArrowRight" ? 1 : -1) + options.length) % options.length];
    if (!next) return;
    onValueChange(next.value);
    requestAnimationFrame(() => {
      rootRef.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus();
    });
  };

  return (
    <div
      ref={rootRef}
      role="radiogroup"
      aria-label={label}
      className={cx("ui-seg", className)}
      data-size={size}
      data-block={block ? "true" : undefined}
      data-ready={ready ? "true" : undefined}
      onKeyDown={onKeyDown}
    >
      <span className="ui-seg-thumb" aria-hidden="true" />
      {options.map((option) => {
        const checked = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={checked}
            tabIndex={checked ? 0 : -1}
            className="ui-seg-item"
            onClick={() => onValueChange(option.value)}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
