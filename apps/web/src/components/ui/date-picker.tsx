"use client";

import { CalendarDays, ChevronLeft, ChevronRight, X } from "lucide-react";
import { Popover as RadixPopover } from "radix-ui";
import { type ReactNode, useMemo, useState } from "react";

import { cx } from "@/lib/cx";
import { Button } from "./button";

/*
 * Date del gestionale: sempre stringhe `AAAA-MM-GG` (quelle che viaggiano nei
 * form e negli indirizzi). Un solo calendario per data singola e periodo.
 */

const WEEKDAYS = ["L", "M", "M", "G", "V", "S", "D"];
const WEEKDAY_NAMES = ["lunedì", "martedì", "mercoledì", "giovedì", "venerdì", "sabato", "domenica"];
const MONTHS = [
  "gennaio",
  "febbraio",
  "marzo",
  "aprile",
  "maggio",
  "giugno",
  "luglio",
  "agosto",
  "settembre",
  "ottobre",
  "novembre",
  "dicembre"
];
const MONTHS_SHORT = MONTHS.map((month) => month.slice(0, 3));

const pad = (n: number) => String(n).padStart(2, "0");

export function toYmd(year: number, month: number, day: number): string {
  const date = new Date(year, month, day);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function todayYmd(): string {
  const now = new Date();
  return toYmd(now.getFullYear(), now.getMonth(), now.getDate());
}

function parts(ymd: string): { y: number; m: number; d: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd);
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]) - 1;
  const d = Number(match[3]);
  const date = new Date(y, m, d);
  if (date.getFullYear() !== y || date.getMonth() !== m || date.getDate() !== d) return null;
  return { y, m, d };
}

/** `2026-12-23` → `23/12/2026`: la forma che si scrive a mano. */
export function formatDateInput(ymd: string | null | undefined): string {
  const p = ymd ? parts(ymd) : null;
  return p ? `${pad(p.d)}/${pad(p.m + 1)}/${p.y}` : "";
}

/** `2026-12-23` → `23 dic 2026`: la forma che si legge. */
export function formatDateShort(ymd: string | null | undefined, withYear = true): string {
  const p = ymd ? parts(ymd) : null;
  if (!p) return "";
  return withYear ? `${p.d} ${MONTHS_SHORT[p.m]} ${p.y}` : `${p.d} ${MONTHS_SHORT[p.m]}`;
}

/** Accetta `23/12/2026`, `23-12-26`, `23.12.2026`, `23122026`. */
export function parseDateInput(text: string): string | null {
  const clean = text.trim();
  if (!clean) return null;
  let match = /^(\d{1,2})[\/.\-\s](\d{1,2})[\/.\-\s](\d{2}|\d{4})$/.exec(clean);
  if (!match) match = /^(\d{2})(\d{2})(\d{4})$/.exec(clean);
  if (!match) return null;
  const day = Number(match[1]);
  const month = Number(match[2]) - 1;
  let year = Number(match[3]);
  if (year < 100) year += year > 40 ? 1900 : 2000;
  const ymd = `${year}-${pad(month + 1)}-${pad(day)}`;
  return parts(ymd) ? ymd : null;
}

type CalendarProps = {
  /** Data scelta (singola) oppure estremi del periodo. */
  value?: string | null;
  rangeStart?: string | null;
  rangeEnd?: string | null;
  onPick: (ymd: string) => void;
  min?: string;
  max?: string;
  /** Mese mostrato all'apertura quando non c'è una data scelta. */
  initialMonth?: string;
};

type View = { y: number; m: number };

/** Griglia del mese. Titolo cliccabile: mese e anno si scelgono da un elenco. */
export function Calendar({ value, rangeStart, rangeEnd, onPick, min, max, initialMonth }: CalendarProps) {
  const today = todayYmd();
  const anchor = parts(value ?? rangeStart ?? initialMonth ?? today) ?? parts(today)!;
  const [view, setView] = useState<View>({ y: anchor.y, m: anchor.m });
  const [mode, setMode] = useState<"days" | "months" | "years">("days");
  const [hover, setHover] = useState<string | null>(null);

  // Se la data cambia da fuori (scritta a mano), il calendario la segue.
  const [seenValue, setSeenValue] = useState(value);
  if (value !== seenValue) {
    setSeenValue(value);
    const p = value ? parts(value) : null;
    if (p) setView({ y: p.y, m: p.m });
  }

  const cells = useMemo(() => {
    const first = new Date(view.y, view.m, 1);
    const offset = (first.getDay() + 6) % 7;
    return Array.from({ length: 42 }, (_, index) => {
      const date = new Date(view.y, view.m, index - offset + 1);
      return {
        ymd: toYmd(date.getFullYear(), date.getMonth(), date.getDate()),
        day: date.getDate(),
        outside: date.getMonth() !== view.m
      };
    });
  }, [view]);

  const shift = (delta: number) => {
    const date = new Date(view.y, view.m + delta, 1);
    setView({ y: date.getFullYear(), m: date.getMonth() });
  };

  // Mentre si sceglie la fine del periodo, l'anteprima segue il mouse.
  const previewEnd = rangeStart && !rangeEnd ? hover : null;
  const lo = rangeStart && (rangeEnd ?? previewEnd) ? [rangeStart, (rangeEnd ?? previewEnd)!].sort()[0]! : null;
  const hi = rangeStart && (rangeEnd ?? previewEnd) ? [rangeStart, (rangeEnd ?? previewEnd)!].sort()[1]! : null;

  const minYear = min ? Number(min.slice(0, 4)) : 1920;
  const maxYear = max ? Number(max.slice(0, 4)) : new Date().getFullYear() + 10;
  const years = Array.from({ length: maxYear - minYear + 1 }, (_, index) => maxYear - index);

  return (
    <div className="ui-cal">
      <div className="ui-cal-head">
        <Button
          variant="ghost"
          size="sm"
          aria-label="Mese precedente"
          icon={<ChevronLeft aria-hidden="true" />}
          onClick={() => shift(-1)}
          disabled={mode !== "days"}
        />
        <div className="ui-cal-title">
          <button
            type="button"
            data-active={mode === "months" ? "true" : undefined}
            onClick={() => setMode(mode === "months" ? "days" : "months")}
          >
            {MONTHS[view.m]}
          </button>
          <button
            type="button"
            data-active={mode === "years" ? "true" : undefined}
            onClick={() => setMode(mode === "years" ? "days" : "years")}
          >
            {view.y}
          </button>
        </div>
        <Button
          variant="ghost"
          size="sm"
          aria-label="Mese successivo"
          icon={<ChevronRight aria-hidden="true" />}
          onClick={() => shift(1)}
          disabled={mode !== "days"}
        />
      </div>

      {mode === "months" ? (
        <div className="ui-cal-picker">
          {MONTHS.map((month, index) => (
            <button
              key={month}
              type="button"
              data-selected={index === view.m ? "true" : undefined}
              onClick={() => {
                setView({ y: view.y, m: index });
                setMode("days");
              }}
            >
              {month}
            </button>
          ))}
        </div>
      ) : mode === "years" ? (
        <div className="ui-cal-picker">
          {years.map((year) => (
            <button
              key={year}
              type="button"
              data-selected={year === view.y ? "true" : undefined}
              ref={year === view.y ? (node) => node?.scrollIntoView({ block: "center" }) : undefined}
              onClick={() => {
                setView({ y: year, m: view.m });
                setMode("days");
              }}
            >
              {year}
            </button>
          ))}
        </div>
      ) : (
        <div className="ui-cal-grid" onMouseLeave={() => setHover(null)}>
          {WEEKDAYS.map((day, index) => (
            <span key={index} className="ui-cal-dow" aria-label={WEEKDAY_NAMES[index]}>
              {day}
            </span>
          ))}
          {cells.map((cell) => {
            const disabled = Boolean((min && cell.ymd < min) || (max && cell.ymd > max));
            const isEdge = cell.ymd === rangeStart || cell.ymd === rangeEnd;
            const selected = cell.ymd === value || isEdge;
            const inRange = Boolean(lo && hi && cell.ymd >= lo && cell.ymd <= hi);
            return (
              <button
                key={cell.ymd}
                type="button"
                className="ui-cal-day"
                disabled={disabled}
                data-outside={cell.outside ? "true" : undefined}
                data-today={cell.ymd === today ? "true" : undefined}
                data-selected={selected ? "true" : undefined}
                data-in-range={inRange && !selected ? "true" : undefined}
                data-range-start={inRange && cell.ymd === lo ? "true" : undefined}
                data-range-end={inRange && cell.ymd === hi ? "true" : undefined}
                aria-label={`${cell.day} ${MONTHS[Number(cell.ymd.slice(5, 7)) - 1]} ${cell.ymd.slice(0, 4)}`}
                aria-pressed={selected}
                onMouseEnter={() => setHover(cell.ymd)}
                onClick={() => onPick(cell.ymd)}
              >
                {cell.day}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

type DatePickerProps = {
  name?: string;
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  min?: string;
  max?: string;
  required?: boolean;
  disabled?: boolean;
  placeholder?: string;
  size?: "sm" | "md";
  /**
   * `field`: campo in cui la data si può anche scrivere (gg/mm/aaaa).
   * `button`: tasto compatto che mostra la data, per filtri e barre.
   */
  variant?: "field" | "button";
  /** Mostra «Togli» nel calendario quando una data è scelta. */
  clearable?: boolean;
  id?: string;
  "aria-label"?: string;
  className?: string;
};

/** Data singola: si scrive a mano oppure si sceglie dal calendario. */
export function DatePicker({
  name,
  value,
  defaultValue,
  onChange,
  min,
  max,
  required,
  disabled,
  placeholder = "gg/mm/aaaa",
  size = "md",
  variant = "field",
  clearable = false,
  id,
  className,
  ...rest
}: DatePickerProps) {
  const controlled = value !== undefined;
  const [inner, setInner] = useState(defaultValue ?? "");
  const current = controlled ? value : inner;
  const [text, setText] = useState(formatDateInput(current));
  const [open, setOpen] = useState(false);

  // Il testo segue la data quando questa cambia (dal calendario o da fuori).
  const [seenCurrent, setSeenCurrent] = useState(current);
  if (current !== seenCurrent) {
    setSeenCurrent(current);
    setText(formatDateInput(current));
  }

  const commit = (next: string) => {
    if (!controlled) setInner(next);
    onChange?.(next);
  };

  const inBounds = (ymd: string) => !(min && ymd < min) && !(max && ymd > max);

  const commitText = () => {
    if (!text.trim()) {
      if (current && !required) commit("");
      else setText(formatDateInput(current));
      return;
    }
    const parsed = parseDateInput(text);
    if (parsed && inBounds(parsed)) commit(parsed);
    else setText(formatDateInput(current));
  };

  const calendar = (
    <RadixPopover.Portal>
      <RadixPopover.Content className="ui-pop" align="start" sideOffset={6} collisionPadding={8} style={{ padding: 0 }}>
        <Calendar
          value={current || null}
          min={min}
          max={max}
          onPick={(ymd) => {
            commit(ymd);
            setOpen(false);
          }}
        />
        {clearable && current ? (
          <div className="ui-cal-foot" style={{ margin: 0, padding: "8px 12px" }}>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                commit("");
                setOpen(false);
              }}
            >
              Togli la data
            </Button>
          </div>
        ) : null}
      </RadixPopover.Content>
    </RadixPopover.Portal>
  );

  if (variant === "button") {
    return (
      <RadixPopover.Root open={open} onOpenChange={setOpen}>
        {name ? <input type="hidden" name={name} value={current} /> : null}
        <RadixPopover.Trigger asChild>
          <Button
            id={id}
            size={size}
            disabled={disabled}
            icon={<CalendarDays aria-hidden="true" />}
            className={className}
            {...rest}
          >
            {current ? formatDateShort(current) : placeholder}
          </Button>
        </RadixPopover.Trigger>
        {calendar}
      </RadixPopover.Root>
    );
  }

  return (
    <RadixPopover.Root open={open} onOpenChange={setOpen}>
      {name ? <input type="hidden" name={name} value={current} /> : null}
      <RadixPopover.Anchor asChild>
        <span className={cx("ui-input", className)} data-size={size} data-disabled={disabled ? "true" : undefined}>
          <input
            id={id}
            type="text"
            inputMode="numeric"
            autoComplete="off"
            placeholder={placeholder}
            value={text}
            disabled={disabled}
            required={required}
            onChange={(event) => setText(event.target.value)}
            onBlur={commitText}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                // Invio conferma la data scritta senza mandare il form a metà.
                const parsed = parseDateInput(text);
                if (parsed && parsed !== current) {
                  event.preventDefault();
                  commitText();
                }
              }
              if (event.key === "ArrowDown") {
                event.preventDefault();
                setOpen(true);
              }
            }}
            {...rest}
          />
          <RadixPopover.Trigger asChild>
            <button type="button" className="ui-input-action" aria-label="Apri il calendario" disabled={disabled}>
              <CalendarDays aria-hidden="true" />
            </button>
          </RadixPopover.Trigger>
        </span>
      </RadixPopover.Anchor>
      {calendar}
    </RadixPopover.Root>
  );
}

export type DateRangeShortcut = {
  label: string;
  /** Estremi del periodo (compresi). */
  range: () => { from: string; to: string };
};

type DateRangePickerProps = {
  from: string | null;
  to: string | null;
  onChange: (from: string | null, to: string | null) => void;
  /** Testo del tasto quando non c'è un periodo scelto. */
  placeholder?: string;
  min?: string;
  max?: string;
  shortcuts?: DateRangeShortcut[];
  size?: "sm" | "md";
  /** Icona al posto del calendario. */
  icon?: ReactNode;
  className?: string;
};

/**
 * Periodo fra due date. Primo clic l'inizio, secondo clic la fine; il periodo
 * si applica al secondo clic. A tasto pieno una X lo toglie.
 */
export function DateRangePicker({
  from,
  to,
  onChange,
  placeholder = "Periodo",
  min,
  max,
  shortcuts,
  size = "md",
  icon,
  className
}: DateRangePickerProps) {
  const [open, setOpen] = useState(false);
  const [start, setStart] = useState<string | null>(from);
  const [end, setEnd] = useState<string | null>(to);

  // A ogni apertura si riparte dal periodo applicato.
  const changeOpen = (next: boolean) => {
    if (next) {
      setStart(from);
      setEnd(to);
    }
    setOpen(next);
  };

  const pick = (ymd: string) => {
    if (!start || end) {
      setStart(ymd);
      setEnd(null);
      return;
    }
    const [lo, hi] = [start, ymd].sort() as [string, string];
    setStart(lo);
    setEnd(hi);
    onChange(lo, hi);
    setOpen(false);
  };

  const label =
    from && to
      ? from === to
        ? formatDateShort(from)
        : `${formatDateShort(from, from.slice(0, 4) !== to.slice(0, 4))} – ${formatDateShort(to)}`
      : placeholder;

  return (
    <RadixPopover.Root open={open} onOpenChange={changeOpen}>
      <span className="ui-cluster" style={{ gap: 2, flexWrap: "nowrap" }}>
        <RadixPopover.Trigger asChild>
          <Button size={size} icon={icon ?? <CalendarDays aria-hidden="true" />} className={className}>
            {label}
          </Button>
        </RadixPopover.Trigger>
        {from && to ? (
          <Button
            variant="ghost"
            size={size}
            aria-label="Togli il periodo"
            icon={<X aria-hidden="true" />}
            onClick={() => onChange(null, null)}
          />
        ) : null}
      </span>
      <RadixPopover.Portal>
        <RadixPopover.Content className="ui-pop" align="start" sideOffset={6} collisionPadding={8} style={{ padding: 0 }}>
          <div className="ui-cal-with-shortcuts">
            {shortcuts?.length ? (
              <div className="ui-cal-shortcuts">
                {shortcuts.map((shortcut) => (
                  <Button
                    key={shortcut.label}
                    variant="ghost"
                    size="sm"
                    style={{ justifyContent: "flex-start" }}
                    onClick={() => {
                      const range = shortcut.range();
                      onChange(range.from, range.to);
                      setOpen(false);
                    }}
                  >
                    {shortcut.label}
                  </Button>
                ))}
              </div>
            ) : null}
            <Calendar rangeStart={start} rangeEnd={end} onPick={pick} min={min} max={max} />
          </div>
        </RadixPopover.Content>
      </RadixPopover.Portal>
    </RadixPopover.Root>
  );
}
