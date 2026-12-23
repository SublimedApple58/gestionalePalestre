"use client";

import { Check, ChevronDown, Search } from "lucide-react";
import { Popover as RadixPopover, Select as RadixSelect } from "radix-ui";
import { type ReactNode, useId, useMemo, useRef, useState } from "react";

import { cx } from "@/lib/cx";

export type SelectOption = {
  value: string;
  label: string;
  /** Riga piccola sotto l'etichetta (es. email dell'istruttore). */
  details?: string;
  disabled?: boolean;
};

type SelectBase = {
  /** Con `name` il valore viaggia nel form come un campo normale. */
  name?: string;
  options: ReadonlyArray<SelectOption>;
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  size?: "sm" | "md";
  /** `quiet`: senza bordo, per i filtri in una barra. */
  variant?: "field" | "quiet";
  /** Testo fisso prima del valore (es. «Ordina:»). */
  prefix?: ReactNode;
  /** Filtro con un valore diverso da quello di partenza: il testo si accende. */
  active?: boolean;
  id?: string;
  "aria-label"?: string;
  className?: string;
};

// Radix non ammette il valore vuoto: lo si traveste e lo si rimette a posto.
const EMPTY = "__vuoto__";
const enc = (value: string) => (value === "" ? EMPTY : value);
const dec = (value: string) => (value === EMPTY ? "" : value);

function useValue(value: string | undefined, defaultValue: string | undefined, onValueChange?: (v: string) => void) {
  const [inner, setInner] = useState(defaultValue ?? "");
  const current = value !== undefined ? value : inner;
  const set = (next: string) => {
    if (value === undefined) setInner(next);
    onValueChange?.(next);
  };
  return [current, set] as const;
}

/** Elenco a scelta singola. Sostituisce il `<select>` del browser ovunque. */
export function Select({
  name,
  options,
  value,
  defaultValue,
  onValueChange,
  placeholder = "Seleziona",
  disabled,
  size = "md",
  variant = "field",
  prefix,
  active,
  id,
  className,
  ...rest
}: SelectBase) {
  const [current, setCurrent] = useValue(value, defaultValue, onValueChange);
  const hasOption = options.some((option) => option.value === current);

  return (
    <>
      {name ? <input type="hidden" name={name} value={current} /> : null}
      <RadixSelect.Root
        value={hasOption ? enc(current) : undefined}
        onValueChange={(next) => setCurrent(dec(next))}
        disabled={disabled}
      >
        <RadixSelect.Trigger
          id={id}
          className={cx("ui-select", className)}
          data-size={size}
          data-variant={variant}
          data-active={active ? "true" : undefined}
          {...rest}
        >
          <span className="ui-select-value">
            {prefix ? <span className="t-subtle">{prefix} </span> : null}
            <RadixSelect.Value placeholder={placeholder} />
          </span>
          <RadixSelect.Icon asChild>
            <ChevronDown className="ui-select-chevron" aria-hidden="true" />
          </RadixSelect.Icon>
        </RadixSelect.Trigger>
        <RadixSelect.Portal>
          <RadixSelect.Content
            className="ui-pop"
            data-select="true"
            position="popper"
            sideOffset={6}
            collisionPadding={8}
          >
            <RadixSelect.Viewport className="ui-pop-viewport">
              {options.map((option) => (
                <RadixSelect.Item
                  key={option.value}
                  value={enc(option.value)}
                  disabled={option.disabled}
                  className="ui-pop-item"
                >
                  <span className="ui-pop-item-text">
                    <RadixSelect.ItemText>{option.label}</RadixSelect.ItemText>
                    {option.details ? <small>{option.details}</small> : null}
                  </span>
                  <RadixSelect.ItemIndicator asChild>
                    <Check className="ui-pop-item-check" aria-hidden="true" />
                  </RadixSelect.ItemIndicator>
                </RadixSelect.Item>
              ))}
            </RadixSelect.Viewport>
          </RadixSelect.Content>
        </RadixSelect.Portal>
      </RadixSelect.Root>
    </>
  );
}

type ComboboxProps = SelectBase & {
  searchPlaceholder?: string;
  emptyText?: string;
};

/** Come il select, ma con la ricerca dentro: per gli elenchi lunghi. */
export function Combobox({
  name,
  options,
  value,
  defaultValue,
  onValueChange,
  placeholder = "Seleziona",
  searchPlaceholder = "Cerca",
  emptyText = "Nessun risultato",
  disabled,
  size = "md",
  variant = "field",
  prefix,
  active: filterActive,
  id,
  className,
  ...rest
}: ComboboxProps) {
  const [current, setCurrent] = useValue(value, defaultValue, onValueChange);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const listId = useId();
  const listRef = useRef<HTMLDivElement | null>(null);

  const selected = options.find((option) => option.value === current);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((option) => `${option.label} ${option.details ?? ""}`.toLowerCase().includes(q));
  }, [options, query]);

  const choose = (option: SelectOption) => {
    setCurrent(option.value);
    setOpen(false);
  };

  const move = (delta: number) => {
    const next = Math.max(0, Math.min(filtered.length - 1, active + delta));
    setActive(next);
    listRef.current?.querySelector<HTMLElement>(`[data-index="${next}"]`)?.scrollIntoView({ block: "nearest" });
  };

  return (
    <RadixPopover.Root
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) {
          setQuery("");
          setActive(Math.max(0, options.findIndex((option) => option.value === current)));
        }
      }}
    >
      {name ? <input type="hidden" name={name} value={current} /> : null}
      <RadixPopover.Trigger asChild>
        <button
          id={id}
          type="button"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          disabled={disabled}
          className={cx("ui-select", className)}
          data-size={size}
          data-variant={variant}
          data-active={filterActive ? "true" : undefined}
          data-empty={selected ? undefined : "true"}
          {...rest}
        >
          <span className="ui-select-value">
            {prefix ? <span className="t-subtle">{prefix} </span> : null}
            {selected?.label ?? placeholder}
          </span>
          <ChevronDown className="ui-select-chevron" aria-hidden="true" />
        </button>
      </RadixPopover.Trigger>
      <RadixPopover.Portal>
        <RadixPopover.Content
          className="ui-pop"
          align="start"
          sideOffset={6}
          collisionPadding={8}
          style={{ padding: 0, width: "var(--radix-popover-trigger-width)", minWidth: 240 }}
        >
          <div className="ui-pop-search">
            <Search aria-hidden="true" />
            <input
              autoFocus
              value={query}
              placeholder={searchPlaceholder}
              aria-label={searchPlaceholder}
              autoComplete="off"
              spellCheck={false}
              onChange={(event) => {
                setQuery(event.target.value);
                setActive(0);
              }}
              onKeyDown={(event) => {
                if (event.key === "ArrowDown") {
                  event.preventDefault();
                  move(1);
                } else if (event.key === "ArrowUp") {
                  event.preventDefault();
                  move(-1);
                } else if (event.key === "Enter") {
                  event.preventDefault();
                  const option = filtered[active];
                  if (option && !option.disabled) choose(option);
                }
              }}
            />
          </div>
          <div ref={listRef} id={listId} role="listbox" className="ui-pop-scroll ui-pop-viewport">
            {filtered.length === 0 ? (
              <p className="ui-pop-empty">{emptyText}</p>
            ) : (
              filtered.map((option, index) => (
                <button
                  key={option.value}
                  type="button"
                  role="option"
                  aria-selected={option.value === current}
                  disabled={option.disabled}
                  data-index={index}
                  data-active={index === active ? "true" : undefined}
                  className="ui-pop-item"
                  onMouseMove={() => setActive(index)}
                  onClick={() => choose(option)}
                >
                  <span className="ui-pop-item-text">
                    {option.label}
                    {option.details ? <small>{option.details}</small> : null}
                  </span>
                  {option.value === current ? <Check className="ui-pop-item-check" aria-hidden="true" /> : null}
                </button>
              ))
            )}
          </div>
        </RadixPopover.Content>
      </RadixPopover.Portal>
    </RadixPopover.Root>
  );
}
