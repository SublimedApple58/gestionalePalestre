import { type SubscriptionTier } from "@gestionale/db";

import { formatRomeDate, formatRomeDateTime, romeYmd } from "@/lib/datetime";
import { isSubscriptionActive, tierLabel } from "@/lib/subscription";
import { type UserListParams } from "@/lib/user-list";

/*
 * «Esporta PDF» dell'elenco Utenti: testi e impaginazione del foglio.
 * Modulo puro (niente DB, niente browser): riceve le righe già filtrate e
 * ordinate con le stesse regole della lista e restituisce l'HTML che Chromium
 * trasforma in PDF. Le colonne sono quelle della lista, più il telefono.
 */

/** Oltre questo numero di righe l'export si rifiuta: si restringono i filtri. */
export const USER_EXPORT_MAX_ROWS = 5000;

export type UserExportRow = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber: string | null;
  address: string | null;
  subscription: {
    tier: SubscriptionTier;
    startsAt: Date;
    endsAt: Date;
    deactivatedAt: Date | null;
    arrearsSuspendedAt: Date | null;
  } | null;
};

/** Titolo del foglio: con il filtro «Attivi» è l'elenco degli iscritti attivi. */
export function userExportTitle(params: UserListParams, now: Date): string {
  const day = formatRomeDate(now);
  return params.subscription === "active" ? `Iscritti attivi al ${day}` : `Elenco utenti al ${day}`;
}

/** Nome del file scaricato, es. `iscritti-attivi-2026-12-23.pdf`. */
export function userExportFileName(params: UserListParams, now: Date): string {
  const base = params.subscription === "active" ? "iscritti-attivi" : "utenti";
  return `${base}-${romeYmd(now)}.pdf`;
}

const ymdToIt = (ymd: string) => ymd.split("-").reverse().join("/");

/** I filtri applicati, in chiaro: finiscono sotto il titolo del foglio. */
export function userExportFilterSummary(params: UserListParams): string[] {
  const parts: string[] = [];

  if (params.subscription === "active") parts.push("Abbonamento attivo");
  if (params.subscription === "expired") parts.push("Abbonamento scaduto");
  if (params.subscription === "none") parts.push("Senza abbonamento");

  if (params.association === "member") parts.push("Iscritti all'associazione");
  if (params.association === "non_member") parts.push("Non iscritti all'associazione");

  if (params.certificate === "valid") parts.push("Certificato valido");
  if (params.certificate === "soon") parts.push("Certificato in scadenza");
  if (params.certificate === "expired") parts.push("Certificato scaduto");
  if (params.certificate === "missing") parts.push("Certificato senza scadenza");

  if (params.dateFrom || params.dateTo) {
    const field =
      params.dateField === "registration"
        ? "Iscrizione"
        : params.dateField === "subscriptionEnd"
          ? "Scadenza abbonamento"
          : "Scadenza certificato";
    const range =
      params.dateFrom && params.dateTo
        ? `dal ${ymdToIt(params.dateFrom)} al ${ymdToIt(params.dateTo)}`
        : params.dateFrom
          ? `dal ${ymdToIt(params.dateFrom)}`
          : `fino al ${ymdToIt(params.dateTo as string)}`;
    parts.push(`${field} ${range}`);
  }

  if (params.q) parts.push(`Ricerca «${params.q}»`);

  parts.push(params.sort === "registration" ? "Ordine per data di iscrizione" : "Ordine alfabetico per cognome");
  return parts;
}

/** Stesse parole della colonna «Abbonamento» della lista. */
export function subscriptionExportLabel(
  subscription: UserExportRow["subscription"],
  now: Date
): { tier: string; status: string } | null {
  if (!subscription) return null;
  const tier = tierLabel(subscription.tier);
  if (subscription.deactivatedAt) return { tier, status: "Disattivato" };
  if (isSubscriptionActive(subscription, now)) {
    return { tier, status: `scade ${formatRomeDate(subscription.endsAt)}` };
  }
  if (subscription.startsAt > now) {
    return { tier, status: `Inizia il ${formatRomeDate(subscription.startsAt)}` };
  }
  return { tier, status: `Scaduto il ${formatRomeDate(subscription.endsAt)}` };
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const EMPTY = '<span class="empty">—</span>';

const SHEET_CSS = `
  @page { size: A4 landscape; margin: 12mm 11mm 15mm; }
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; }
  body {
    font-family: "Helvetica Neue", Helvetica, Arial, "Open Sans", sans-serif;
    font-size: 9pt;
    line-height: 1.3;
    color: #111;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  header {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: 10mm;
    padding-bottom: 4mm;
    margin-bottom: 4mm;
    border-bottom: 1.5pt solid #111;
  }
  .kicker {
    margin: 0 0 1.5mm;
    font-size: 8pt;
    font-weight: 700;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    color: #c2111f;
  }
  h1 { margin: 0; font-size: 20pt; line-height: 1.1; font-weight: 800; letter-spacing: -0.01em; }
  .summary { margin: 2mm 0 0; font-size: 9pt; color: #444; }
  .total { text-align: right; white-space: nowrap; }
  .total-label {
    display: block;
    font-size: 8pt;
    font-weight: 700;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: #555;
  }
  .total-value { display: block; font-size: 24pt; line-height: 1; font-weight: 800; }
  .generated { display: block; margin-top: 1.5mm; font-size: 8pt; color: #555; }
  table { width: 100%; border-collapse: collapse; table-layout: fixed; }
  thead { display: table-header-group; }
  th {
    padding: 2mm 2mm;
    text-align: left;
    font-size: 7.5pt;
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: #333;
    background: #f0f0f0;
    border-bottom: 0.75pt solid #999;
  }
  td {
    padding: 1.3mm 2mm;
    vertical-align: top;
    border-bottom: 0.5pt solid #cfcfcf;
    overflow-wrap: anywhere;
  }
  tr { break-inside: avoid; page-break-inside: avoid; }
  .col-n { width: 12mm; }
  .col-check { width: 8mm; }
  .col-name { width: 17%; }
  .col-email { width: 21%; }
  .col-phone { width: 10.5%; }
  .col-sub { width: 18%; }
  td.n { text-align: right; color: #666; white-space: nowrap; overflow-wrap: normal; font-variant-numeric: tabular-nums; }
  th.n { text-align: right; }
  .box { display: block; width: 3.6mm; height: 3.6mm; margin-top: 0.2mm; border: 0.75pt solid #555; border-radius: 0.6mm; }
  .last { font-weight: 700; }
  .phone { white-space: nowrap; font-variant-numeric: tabular-nums; }
  .tier { font-weight: 700; white-space: nowrap; }
  .status { color: #333; white-space: nowrap; font-variant-numeric: tabular-nums; }
  .empty { color: #999; }
  .none { padding: 10mm 0; text-align: center; color: #555; }
`;

export type UserExportSheet = {
  title: string;
  rows: UserExportRow[];
  /** Filtri applicati, in chiaro (vedi `userExportFilterSummary`). */
  filters: string[];
  /** Momento dell'estrazione: è anche l'«adesso» degli stati abbonamento. */
  generatedAt: Date;
};

/** Il foglio completo, pronto per Chromium (A4 orizzontale). */
export function renderUserExportHtml(sheet: UserExportSheet): string {
  const { title, rows, filters, generatedAt } = sheet;
  const count = new Intl.NumberFormat("it-IT").format(rows.length);

  const body = rows
    .map((row, index) => {
      const sub = subscriptionExportLabel(row.subscription, generatedAt);
      return `<tr>
<td class="n">${index + 1}</td>
<td><span class="box"></span></td>
<td><span class="last">${escapeHtml(row.lastName)}</span> ${escapeHtml(row.firstName)}</td>
<td>${escapeHtml(row.email)}</td>
<td class="phone">${row.phoneNumber?.trim() ? escapeHtml(row.phoneNumber.trim()) : EMPTY}</td>
<td>${row.address?.trim() ? escapeHtml(row.address.trim()) : EMPTY}</td>
<td>${sub ? `<span class="tier">${escapeHtml(sub.tier)}</span> <span class="status">${escapeHtml(sub.status)}</span>` : EMPTY}</td>
</tr>`;
    })
    .join("\n");

  return `<!doctype html>
<html lang="it">
<head>
<meta charset="utf-8">
<title>${escapeHtml(title)}</title>
<style>${SHEET_CSS}</style>
</head>
<body>
<header>
  <div>
    <p class="kicker">House of Muscle</p>
    <h1>${escapeHtml(title)}</h1>
    <p class="summary">${filters.map(escapeHtml).join(" · ")}</p>
  </div>
  <div class="total">
    <span class="total-label">Totale</span>
    <span class="total-value">${count}</span>
    <span class="generated">Generato il ${escapeHtml(formatRomeDateTime(generatedAt).slice(0, -3))}</span>
  </div>
</header>
<table>
  <colgroup>
    <col class="col-n"><col class="col-check"><col class="col-name"><col class="col-email"><col class="col-phone"><col><col class="col-sub">
  </colgroup>
  <thead>
    <tr>
      <th class="n">N.</th>
      <th></th>
      <th>Cognome e nome</th>
      <th>Email</th>
      <th>Telefono</th>
      <th>Indirizzo</th>
      <th>Abbonamento</th>
    </tr>
  </thead>
  <tbody>
${body || '<tr><td colspan="7" class="none">Nessun utente con questi filtri.</td></tr>'}
  </tbody>
</table>
</body>
</html>`;
}
