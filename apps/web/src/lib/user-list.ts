import { UserRole, type UserDocument, type UserSubscription } from "@gestionale/db";

import { romeDayEndExclusiveUtc, romeDayStartUtc } from "@/lib/datetime";
import { getMedicalCertificateExpiry, medicalCertificateStatus } from "@/lib/medical-certificate";
import { roleLabel } from "@/lib/roles";
import { isSubscriptionActive } from "@/lib/subscription";

/*
 * Elenco «Utenti»: parametri (ricerca, ordine, filtri, pagina), come si
 * scrivono nell'indirizzo e come si applicano. Modulo puro, usato dal server
 * (che filtra e taglia la pagina) e dal browser (che scrive l'indirizzo).
 * Le regole dei filtri sono quelle di sempre: prima giravano nel browser su
 * tutti gli utenti, ora girano sul server su un elenco leggero.
 */

export type SortMode = "alpha" | "registration";
export type AssociationFilter = "all" | "member" | "non_member";
export type SubscriptionFilter = "all" | "active" | "expired" | "none";
export type CertificateFilter = "all" | "valid" | "soon" | "expired" | "missing";
/** Su quale data si applica il periodo scelto nel calendario. */
export type DateField = "registration" | "subscriptionEnd" | "certificateEnd";

export type UserListParams = {
  q: string;
  sort: SortMode;
  association: AssociationFilter;
  subscription: SubscriptionFilter;
  certificate: CertificateFilter;
  dateField: DateField;
  dateFrom: string | null;
  dateTo: string | null;
  page: number;
};

export const USERS_PAGE_SIZE = 50;

export const DEFAULT_USER_LIST_PARAMS: UserListParams = {
  q: "",
  sort: "alpha",
  association: "all",
  subscription: "all",
  certificate: "all",
  dateField: "registration",
  dateFrom: null,
  dateTo: null,
  page: 1
};

const SORTS: readonly SortMode[] = ["alpha", "registration"];
const ASSOCIATIONS: readonly AssociationFilter[] = ["all", "member", "non_member"];
const SUBSCRIPTIONS: readonly SubscriptionFilter[] = ["all", "active", "expired", "none"];
const CERTIFICATES: readonly CertificateFilter[] = ["all", "valid", "soon", "expired", "missing"];
const DATE_FIELDS: readonly DateField[] = ["registration", "subscriptionEnd", "certificateEnd"];
const YMD = /^\d{4}-\d{2}-\d{2}$/;

type RawParams = Record<string, string | string[] | undefined>;

function one(raw: RawParams, key: string): string | undefined {
  const value = raw[key];
  return Array.isArray(value) ? value[0] : value;
}

function pick<T extends string>(value: string | undefined, allowed: readonly T[], fallback: T): T {
  return allowed.find((item) => item === value) ?? fallback;
}

/** Legge i parametri dall'indirizzo; qualunque valore non valido torna al default. */
export function parseUserListParams(raw: RawParams): UserListParams {
  const page = Number.parseInt(one(raw, "pagina") ?? "", 10);
  const from = one(raw, "dal");
  const to = one(raw, "al");

  return {
    q: (one(raw, "q") ?? "").trim().slice(0, 120),
    sort: pick(one(raw, "ordine"), SORTS, DEFAULT_USER_LIST_PARAMS.sort),
    association: pick(one(raw, "assoc"), ASSOCIATIONS, DEFAULT_USER_LIST_PARAMS.association),
    subscription: pick(one(raw, "abb"), SUBSCRIPTIONS, DEFAULT_USER_LIST_PARAMS.subscription),
    certificate: pick(one(raw, "cert"), CERTIFICATES, DEFAULT_USER_LIST_PARAMS.certificate),
    dateField: pick(one(raw, "campo"), DATE_FIELDS, DEFAULT_USER_LIST_PARAMS.dateField),
    dateFrom: from && YMD.test(from) ? from : null,
    dateTo: to && YMD.test(to) ? to : null,
    page: Number.isFinite(page) && page > 0 ? page : 1
  };
}

/**
 * Parametri → query string, senza i valori di default (indirizzo corto).
 * `openUserId` è l'utente aperto nel drawer (`utente=`).
 */
export function userListQueryString(params: UserListParams, openUserId?: string | null): string {
  const qs = new URLSearchParams();
  if (params.q) qs.set("q", params.q);
  if (params.sort !== DEFAULT_USER_LIST_PARAMS.sort) qs.set("ordine", params.sort);
  if (params.association !== "all") qs.set("assoc", params.association);
  if (params.subscription !== "all") qs.set("abb", params.subscription);
  if (params.certificate !== "all") qs.set("cert", params.certificate);
  // Il campo data conta solo se c'è un periodo selezionato.
  if ((params.dateFrom || params.dateTo) && params.dateField !== DEFAULT_USER_LIST_PARAMS.dateField) {
    qs.set("campo", params.dateField);
  }
  if (params.dateFrom) qs.set("dal", params.dateFrom);
  if (params.dateTo) qs.set("al", params.dateTo);
  if (params.page > 1) qs.set("pagina", String(params.page));
  if (openUserId) qs.set("utente", openUserId);
  return qs.toString();
}

/** Campi minimi per filtrare e ordinare: niente pagamenti, rate, schede. */
export type UserFilterRow = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: UserRole;
  createdAt: Date;
  associationMember: boolean;
  subscription:
    | (Pick<UserSubscription, "startsAt" | "endsAt"> & {
        deactivatedAt: Date | null;
        arrearsSuspendedAt: Date | null;
      })
    | null;
  /** Basta il certificato medico: è l'unico documento che i filtri guardano. */
  documents: Pick<UserDocument, "type" | "status" | "medicalCertificateExpiresAt">[];
};

/**
 * Filtra e ordina. I giorni del periodo sono giorni italiani (Europe/Rome),
 * a prescindere dal fuso del server.
 */
export function filterAndSortUsers<T extends UserFilterRow>(
  users: T[],
  params: UserListParams,
  now: Date = new Date()
): T[] {
  const tokens = params.q.toLowerCase().split(/\s+/).filter(Boolean);
  const fromMs = params.dateFrom ? romeDayStartUtc(params.dateFrom).getTime() : null;
  const toMsExclusive = params.dateTo ? romeDayEndExclusiveUtc(params.dateTo).getTime() : null;

  const list = users.filter((u) => {
    if (params.association === "member" && !u.associationMember) return false;
    if (params.association === "non_member" && u.associationMember) return false;

    if (params.subscription !== "all") {
      const active = isSubscriptionActive(u.subscription, now);
      // Programmato = abbonamento non disattivato che deve ancora iniziare.
      const notStarted =
        !!u.subscription && !u.subscription.deactivatedAt && new Date(u.subscription.startsAt) > now;
      if (params.subscription === "active" && !active) return false;
      // "Scaduti" = ha un abbonamento non attivo e non futuro (uno che deve
      // ancora partire non è scaduto).
      if (params.subscription === "expired" && (!u.subscription || active || notStarted)) return false;
      if (params.subscription === "none" && u.subscription) return false;
    }

    if (params.certificate !== "all") {
      // Il certificato medico è un requisito degli iscritti: il filtro guarda
      // solo loro (admin e istruttori fuori, per non fare rumore).
      if (u.role !== UserRole.SUBSCRIBER) return false;
      if (medicalCertificateStatus(u.documents, now).kind !== params.certificate) return false;
    }

    if (fromMs !== null || toMsExclusive !== null) {
      // Chi non ha quella data (nessun abbonamento o certificato) esce dai
      // risultati quando il periodo è attivo.
      const target =
        params.dateField === "registration"
          ? u.createdAt
          : params.dateField === "subscriptionEnd"
            ? (u.subscription?.endsAt ?? null)
            : getMedicalCertificateExpiry(u.documents);
      if (!target) return false;
      const t = new Date(target).getTime();
      if (fromMs !== null && t < fromMs) return false;
      if (toMsExclusive !== null && t >= toMsExclusive) return false;
    }

    if (tokens.length === 0) return true;
    // Ogni parola deve comparire in almeno un campo (E tra le parole, O tra i
    // campi): "Mario Rossi", "Rossi Mario" e i pezzi di nome funzionano tutti.
    const haystack = `${u.firstName} ${u.lastName} ${u.email} ${roleLabel(u.role)}`.toLowerCase();
    return tokens.every((token) => haystack.includes(token));
  });

  return list.sort((a, b) => {
    if (params.sort === "registration") {
      // Più recenti prima.
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    }
    // Alfabetico per cognome, poi nome.
    return `${a.lastName} ${a.firstName}`.localeCompare(`${b.lastName} ${b.firstName}`, "it", {
      sensitivity: "base"
    });
  });
}

/**
 * Numeri da mostrare nella paginazione: prima, ultima, quelle attorno alla
 * corrente; `null` dove c'è un salto.
 */
export function paginationItems(page: number, pageCount: number): (number | null)[] {
  if (pageCount <= 7) return Array.from({ length: pageCount }, (_, i) => i + 1);
  const keep = new Set([1, pageCount, page - 1, page, page + 1]);
  if (page <= 3) [2, 3, 4].forEach((n) => keep.add(n));
  if (page >= pageCount - 2) [pageCount - 3, pageCount - 2, pageCount - 1].forEach((n) => keep.add(n));
  const numbers = [...keep].filter((n) => n >= 1 && n <= pageCount).sort((a, b) => a - b);
  const items: (number | null)[] = [];
  numbers.forEach((n, i) => {
    const previous = numbers[i - 1];
    if (previous !== undefined && n - previous > 1) items.push(null);
    items.push(n);
  });
  return items;
}
