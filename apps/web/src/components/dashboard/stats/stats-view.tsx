"use client";

import { useRouter } from "next/navigation";
import { type PointerEvent, useState, useTransition } from "react";

import { DatePicker, todayYmd } from "@/components/ui/date-picker";
import { Page, PageHeader, Section } from "@/components/ui/page";
import { Segmented } from "@/components/ui/segmented";
import type { GymStats } from "@/lib/services/gym-stats-service";

const RANGES = [
  { value: "30", label: "30 giorni" },
  { value: "90", label: "90 giorni" },
  { value: "365", label: "12 mesi" }
] as const;

const WEEKDAYS = ["Lun", "Mar", "Mer", "Gio", "Ven", "Sab", "Dom"];
const WEEKDAYS_LONG = ["Lunedì", "Martedì", "Mercoledì", "Giovedì", "Venerdì", "Sabato", "Domenica"];
const MONTHS_LONG: Record<string, string> = {
  gen: "Gennaio",
  feb: "Febbraio",
  mar: "Marzo",
  apr: "Aprile",
  mag: "Maggio",
  giu: "Giugno",
  lug: "Luglio",
  ago: "Agosto",
  set: "Settembre",
  ott: "Ottobre",
  nov: "Novembre",
  dic: "Dicembre"
};

const numberFormat = new Intl.NumberFormat("it-IT", { useGrouping: "always" });

function fmt(n: number): string {
  return numberFormat.format(n);
}
function dec(n: number): string {
  return n.toLocaleString("it-IT", { maximumFractionDigits: 1 });
}
function daysToMonths(days: number): string {
  return days > 0 ? (days / 30.44).toLocaleString("it-IT", { maximumFractionDigits: 1 }) : "0";
}

/** Massimo «tondo» dell'asse: 1, 2, 2,5 o 5 per una potenza di dieci. */
function niceMax(value: number): number {
  if (value <= 4) return 4;
  const pow = 10 ** Math.floor(Math.log10(value));
  const unit = value / pow;
  const step = unit <= 1 ? 1 : unit <= 2 ? 2 : unit <= 2.5 ? 2.5 : unit <= 5 ? 5 : 10;
  return step * pow;
}

export function StatsView({
  stats,
  rangeDays,
  asOf
}: {
  stats: GymStats;
  rangeDays: number;
  asOf: string | null;
}) {
  const { members, usage, retention } = stats;
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const avgPerMonth = Math.round(members.newPerMonth.reduce((s, m) => s + m.value, 0) / 12);
  const prevMonth = members.newPerMonth[members.newPerMonth.length - 2]?.value ?? 0;
  const momDelta = members.newThisMonth - prevMonth;
  const oneOff = Math.max(0, members.payers - members.renewers);
  const rangeLabel = rangeDays === 365 ? "ultimi 12 mesi" : `ultimi ${rangeDays} giorni`;

  // Abbonamenti per tipo: la data mostrata è quella davvero usata dal calcolo.
  const asOfInput = members.activeByTierAsOf.slice(0, 10);
  const today = todayYmd();
  const isToday = !asOf || asOf === today;
  const tierMax = Math.max(1, ...members.activeByTier.map((t) => t.value));

  function go(range: number, day: string | null) {
    const q = new URLSearchParams({ range: String(range) });
    if (day && day !== today) q.set("asOf", day);
    startTransition(() => router.push(`/statistiche?${q.toString()}`, { scroll: false }));
  }

  return (
    <Page>
      <PageHeader
        title="Statistiche"
        actions={
          <Segmented
            label="Periodo"
            value={String(rangeDays) as (typeof RANGES)[number]["value"]}
            onValueChange={(value) => go(Number(value), asOf)}
            options={RANGES}
          />
        }
      />

      <div className="st-body" aria-busy={pending}>
        <div className="st-kpis">
          <div className="ui-stat st-kpi" data-lead="true">
            <span className="ui-stat-label">Iscritti attivi</span>
            <span className="ui-stat-value">{fmt(members.active)}</span>
            <span className="ui-stat-note">su {fmt(members.total)} totali</span>
          </div>
          <div className="ui-stat st-kpi">
            <span className="ui-stat-label">Nuovi questo mese</span>
            <span className="ui-stat-value">{fmt(members.newThisMonth)}</span>
            <span className="ui-stat-note">
              <span className="st-delta" data-dir={momDelta >= 0 ? "up" : "down"}>
                {momDelta >= 0 ? "+" : "−"}
                {fmt(Math.abs(momDelta))}
              </span>{" "}
              sul mese scorso · media {fmt(avgPerMonth)}
            </span>
          </div>
          <div className="ui-stat st-kpi">
            <span className="ui-stat-label">Inattivi da 30 giorni</span>
            <span className="ui-stat-value">{fmt(usage.inactive30)}</span>
            <span className="ui-stat-note">da ricontattare</span>
          </div>
          <div className="ui-stat st-kpi">
            <span className="ui-stat-label">Tasso di rinnovo</span>
            <span className="ui-stat-value">
              {dec(members.renewalRatePct)}
              <small>%</small>
            </span>
            <span className="ui-stat-note">
              {fmt(members.renewers)} rinnovati · {fmt(oneOff)} una tantum
            </span>
          </div>
        </div>

        <div className="st-two">
          <Section title="Nuovi iscritti" note="Per mese, ultimi 12 mesi.">
            <MonthBars months={members.newPerMonth} />
          </Section>

          <Section
            title="Abbonamenti attivi"
            count={members.activeSubsTotal}
            note={isToday ? "Per tipo, a oggi." : `Per tipo, al ${asOfInput.split("-").reverse().join("/")}.`}
            actions={
              <DatePicker
                variant="button"
                size="sm"
                value={asOfInput}
                max={today}
                onChange={(value) => go(rangeDays, value || null)}
                aria-label="Giorno a cui contare gli abbonamenti attivi"
              />
            }
          >
            {members.activeByTier.length === 0 ? (
              <p className="t-subtle">Nessun abbonamento attivo a questa data.</p>
            ) : (
              <ul className="st-tiers">
                {members.activeByTier.map((t) => (
                  <li className="st-tier" key={t.label}>
                    <span className="st-tier-label">{t.label}</span>
                    <span className="st-tier-track">
                      <span className="st-tier-fill" style={{ width: `${(t.value / tierMax) * 100}%` }} />
                    </span>
                    <span className="st-tier-value">{fmt(t.value)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Section>
        </div>

        <Section title="Ingressi al giorno" note="Aperture dal tastierino, ultimi 30 giorni.">
          <DayLine days={usage.perDay} total={usage.accessesLast30} />
          <div className="st-strip" data-cols="3">
            <div className="ui-stat">
              <span className="ui-stat-label">Media al giorno</span>
              <span className="ui-stat-value" data-size="md">
                {fmt(usage.avgPerDay)}
              </span>
            </div>
            <div className="ui-stat">
              <span className="ui-stat-label">A settimana per iscritto</span>
              <span className="ui-stat-value" data-size="md">
                {dec(usage.avgPerActiveMemberWeek)}
              </span>
            </div>
            <div className="ui-stat">
              <span className="ui-stat-label">Giorni tra un ingresso e l&apos;altro</span>
              <span className="ui-stat-value" data-size="md">
                {dec(usage.avgDaysBetween)}
              </span>
            </div>
          </div>
        </Section>

        <Section
          title="Quando la palestra è più piena"
          note={`Ingressi per giorno e ora, ${rangeLabel}.`}
        >
          <Heatmap rows={usage.heatmap} peakLabel={usage.peakLabel} />
        </Section>

        <Section title="Fidelizzazione">
          <div className="st-strip" data-flush="true">
            <div className="ui-stat">
              <span className="ui-stat-label">Abbandoni</span>
              <span className="ui-stat-value" data-size="md">
                {dec(retention.churnRatePct)}
                <small>%</small>
              </span>
              <span className="ui-stat-note">negli {rangeLabel}</span>
            </div>
            <div className="ui-stat">
              <span className="ui-stat-label">Rinnovi automatici</span>
              <span className="ui-stat-value" data-size="md">
                {dec(retention.autoRenewPct)}
                <small>%</small>
              </span>
              <span className="ui-stat-note">degli abbonamenti attivi</span>
            </div>
            <div className="ui-stat">
              <span className="ui-stat-label">Durata media</span>
              <span className="ui-stat-value" data-size="md">
                {daysToMonths(retention.avgDurationDays)}
                <small>mesi</small>
              </span>
              <span className="ui-stat-note">di un abbonamento</span>
            </div>
            <div className="ui-stat">
              <span className="ui-stat-label">Prima della disdetta</span>
              <span className="ui-stat-value" data-size="md">
                {retention.avgDaysToCancel > 0 ? daysToMonths(retention.avgDaysToCancel) : "—"}
                {retention.avgDaysToCancel > 0 ? <small>mesi</small> : null}
              </span>
              <span className="ui-stat-note">in media</span>
            </div>
          </div>
        </Section>

        <p className="st-foot">
          La frequenza conta gli ingressi reali al tastierino: l&apos;app non registra i singoli allenamenti.
          Abbandoni, rinnovi automatici e disdette sono esatti da quando il tracciamento è attivo.
        </p>
      </div>
    </Page>
  );
}

/* ── Nuovi iscritti per mese ─────────────────────────────────────────────── */

function MonthBars({ months }: { months: GymStats["members"]["newPerMonth"] }) {
  const [hover, setHover] = useState<number | null>(null);
  const top = niceMax(Math.max(1, ...months.map((m) => m.value)));
  const peak = months.reduce((best, m, i) => (m.value > (months[best]?.value ?? 0) ? i : best), 0);
  const last = months.length - 1;
  const shown = hover ?? last;
  const current = months[shown];

  return (
    <figure className="st-chart">
      <figcaption className="st-readout" aria-live="off">
        <span className="st-readout-value">{current ? fmt(current.value) : "—"}</span>
        <span className="st-readout-label">
          {current ? (MONTHS_LONG[current.label] ?? current.label) : ""}
          {hover === null ? " (mese in corso)" : ""}
        </span>
      </figcaption>
      <div className="st-plot" onPointerLeave={() => setHover(null)}>
        <Grid top={top} />
        <div className="st-bars">
          {months.map((m, i) => (
            <div
              key={i}
              className="st-bar"
              data-active={i === shown ? "true" : undefined}
              onPointerEnter={() => setHover(i)}
            >
              {(i === peak || i === last) && hover === null ? (
                <span className="st-bar-value" style={{ bottom: `${(m.value / top) * 100}%` }}>
                  {fmt(m.value)}
                </span>
              ) : null}
              <span className="st-bar-fill" style={{ height: `${(m.value / top) * 100}%` }} />
            </div>
          ))}
        </div>
      </div>
      <div className="st-x st-x-bars" aria-hidden="true">
        {months.map((m, i) => (
          <span key={i} data-active={i === shown ? "true" : undefined}>
            {m.label}
          </span>
        ))}
      </div>
      <table className="sr-only">
        <caption>Nuovi iscritti per mese</caption>
        <tbody>
          {months.map((m, i) => (
            <tr key={i}>
              <th scope="row">{MONTHS_LONG[m.label] ?? m.label}</th>
              <td>{m.value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

/* ── Ingressi al giorno ──────────────────────────────────────────────────── */

const LINE_W = 1000;
const LINE_H = 200;

function DayLine({ days, total }: { days: GymStats["usage"]["perDay"]; total: number }) {
  const [hover, setHover] = useState<number | null>(null);
  const n = days.length;
  const top = niceMax(Math.max(1, ...days.map((d) => d.value)));
  const xOf = (i: number) => (n <= 1 ? 0 : i / (n - 1));
  const yOf = (v: number) => 1 - v / top;
  const path = days.map((d, i) => `${i === 0 ? "M" : "L"}${(xOf(i) * LINE_W).toFixed(1)},${(yOf(d.value) * LINE_H).toFixed(1)}`).join(" ");
  const current = hover === null ? null : days[hover];

  function onMove(event: PointerEvent<HTMLDivElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (event.clientX - box.left) / box.width));
    setHover(Math.round(ratio * (n - 1)));
  }

  return (
    <figure className="st-chart">
      <figcaption className="st-readout">
        <span className="st-readout-value">{fmt(current ? current.value : total)}</span>
        <span className="st-readout-label">{current ? `ingressi il ${current.label}` : "ingressi in 30 giorni"}</span>
      </figcaption>
      <div className="st-plot st-plot-line" onPointerMove={onMove} onPointerLeave={() => setHover(null)}>
        <Grid top={top} />
        <svg viewBox={`0 0 ${LINE_W} ${LINE_H}`} preserveAspectRatio="none" aria-hidden="true">
          <path d={path} className="st-line" />
        </svg>
        {current && hover !== null ? (
          <>
            <span className="st-cross" style={{ left: `${xOf(hover) * 100}%` }} />
            <span className="st-dot" style={{ left: `${xOf(hover) * 100}%`, top: `${yOf(current.value) * 100}%` }} />
          </>
        ) : null}
      </div>
      <div className="st-x st-x-line" aria-hidden="true">
        <span>{days[0]?.label}</span>
        <span>{days[Math.floor((n - 1) / 2)]?.label}</span>
        <span>{days[n - 1]?.label}</span>
      </div>
      <table className="sr-only">
        <caption>Ingressi al giorno</caption>
        <tbody>
          {days.map((d, i) => (
            <tr key={i}>
              <th scope="row">{d.label}</th>
              <td>{d.value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

/** Tre righe di riferimento con il valore a sinistra. */
function Grid({ top }: { top: number }) {
  return (
    <div className="st-grid" aria-hidden="true">
      {[1, 0.5, 0].map((t) => (
        <span key={t} style={{ top: `${(1 - t) * 100}%` }}>
          <i>{fmt(Math.round(top * t))}</i>
        </span>
      ))}
    </div>
  );
}

/* ── Affluenza per giorno e ora ──────────────────────────────────────────── */

const HEAT_STEPS = 5;

function Heatmap({ rows, peakLabel }: { rows: number[][]; peakLabel: string | null }) {
  const [hover, setHover] = useState<{ day: number; hour: number } | null>(null);
  const max = Math.max(1, ...rows.flat());
  const level = (v: number) => (v <= 0 ? 0 : Math.max(1, Math.ceil((v / max) * HEAT_STEPS)));
  const value = hover ? (rows[hover.day]?.[hover.hour] ?? 0) : null;

  return (
    <figure className="st-chart">
      <figcaption className="st-readout">
        {hover && value !== null ? (
          <>
            <span className="st-readout-value">{fmt(value)}</span>
            <span className="st-readout-label">
              ingressi · {WEEKDAYS_LONG[hover.day]} dalle {String(hover.hour).padStart(2, "0")} alle{" "}
              {String(hover.hour + 1).padStart(2, "0")}
            </span>
          </>
        ) : peakLabel ? (
          <>
            <span className="st-readout-value">{peakLabel}</span>
            <span className="st-readout-label">la fascia più piena</span>
          </>
        ) : (
          <span className="st-readout-label">Nessun ingresso nel periodo.</span>
        )}
      </figcaption>
      <div className="st-heat" onPointerLeave={() => setHover(null)}>
        {rows.map((row, day) => (
          <div className="st-heat-row" key={day}>
            <span className="st-heat-day">{WEEKDAYS[day]}</span>
            {row.map((v, hour) => (
              <span
                key={hour}
                className="st-heat-cell"
                data-level={level(v)}
                data-active={hover?.day === day && hover.hour === hour ? "true" : undefined}
                onPointerEnter={() => setHover({ day, hour })}
              />
            ))}
          </div>
        ))}
        <div className="st-heat-row st-heat-hours" aria-hidden="true">
          <span className="st-heat-day" />
          {Array.from({ length: 24 }, (_, h) => (
            <span key={h}>{h % 3 === 0 ? String(h).padStart(2, "0") : ""}</span>
          ))}
        </div>
      </div>
      <div className="st-heat-key" aria-hidden="true">
        <span>Meno</span>
        {Array.from({ length: HEAT_STEPS + 1 }, (_, i) => (
          <i key={i} className="st-heat-cell" data-level={i} />
        ))}
        <span>Più</span>
      </div>
      <table className="sr-only">
        <caption>Ingressi per giorno della settimana e ora</caption>
        <tbody>
          {rows.map((row, day) => (
            <tr key={day}>
              <th scope="row">{WEEKDAYS_LONG[day]}</th>
              {row.map((v, hour) => (
                <td key={hour}>{v}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
