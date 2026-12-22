import { DocumentStatus, DocumentType, UserRole } from "@gestionale/db";
import { describe, expect, it } from "vitest";

import {
  DEFAULT_USER_LIST_PARAMS,
  filterAndSortUsers,
  paginationItems,
  parseUserListParams,
  userListQueryString,
  type UserFilterRow,
  type UserListParams
} from "@/lib/user-list";

const NOW = new Date("2026-12-22T10:00:00Z");
const day = (offset: number) => new Date(NOW.getTime() + offset * 86_400_000);

function user(over: Partial<UserFilterRow> & { id: string }): UserFilterRow {
  return {
    firstName: "Mario",
    lastName: "Rossi",
    email: `${over.id}@example.com`,
    role: UserRole.SUBSCRIBER,
    createdAt: day(-100),
    associationMember: false,
    subscription: null,
    documents: [],
    ...over
  };
}

const sub = (from: number, to: number, extra: Partial<NonNullable<UserFilterRow["subscription"]>> = {}) => ({
  startsAt: day(from),
  endsAt: day(to),
  deactivatedAt: null,
  arrearsSuspendedAt: null,
  ...extra
});

const cert = (expiresIn: number | null, status: DocumentStatus = DocumentStatus.APPROVED) => ({
  type: DocumentType.MEDICAL_CERTIFICATE,
  status,
  medicalCertificateExpiresAt: expiresIn === null ? null : day(expiresIn)
});

const params = (over: Partial<UserListParams> = {}): UserListParams => ({ ...DEFAULT_USER_LIST_PARAMS, ...over });
const ids = (list: UserFilterRow[]) => list.map((u) => u.id);

describe("elenco utenti · filtri", () => {
  const users = [
    user({ id: "attivo", subscription: sub(-10, 20) }),
    user({ id: "scaduto", subscription: sub(-60, -5) }),
    user({ id: "programmato", subscription: sub(3, 33) }),
    user({ id: "disattivato", subscription: sub(-10, 20, { deactivatedAt: day(-1) }) }),
    user({ id: "insoluto", subscription: sub(-10, 20, { arrearsSuspendedAt: day(-2) }) }),
    user({ id: "senza" })
  ];

  it("abbonamento: attivi, scaduti (non i programmati), senza", () => {
    expect(ids(filterAndSortUsers(users, params({ subscription: "active" }), NOW))).toEqual(["attivo"]);
    expect(ids(filterAndSortUsers(users, params({ subscription: "expired" }), NOW)).sort()).toEqual(
      ["disattivato", "insoluto", "scaduto"]
    );
    expect(ids(filterAndSortUsers(users, params({ subscription: "none" }), NOW))).toEqual(["senza"]);
  });

  it("certificato: solo iscritti, per stato", () => {
    const list = [
      user({ id: "valido", documents: [cert(200)] }),
      user({ id: "in-scadenza", documents: [cert(10)] }),
      user({ id: "scaduto", documents: [cert(-3)] }),
      user({ id: "non-approvato", documents: [cert(200, DocumentStatus.PENDING_ADMIN_REVIEW)] }),
      user({ id: "admin", role: UserRole.ADMIN, documents: [cert(200)] })
    ];
    expect(ids(filterAndSortUsers(list, params({ certificate: "valid" }), NOW))).toEqual(["valido"]);
    expect(ids(filterAndSortUsers(list, params({ certificate: "soon" }), NOW))).toEqual(["in-scadenza"]);
    expect(ids(filterAndSortUsers(list, params({ certificate: "expired" }), NOW))).toEqual(["scaduto"]);
    expect(ids(filterAndSortUsers(list, params({ certificate: "missing" }), NOW))).toEqual(["non-approvato"]);
  });

  it("associazione", () => {
    const list = [user({ id: "socio", associationMember: true }), user({ id: "no" })];
    expect(ids(filterAndSortUsers(list, params({ association: "member" }), NOW))).toEqual(["socio"]);
    expect(ids(filterAndSortUsers(list, params({ association: "non_member" }), NOW))).toEqual(["no"]);
  });

  it("ricerca: ogni parola in almeno un campo, in qualunque ordine, anche sul ruolo", () => {
    const list = [
      user({ id: "a", firstName: "Mario", lastName: "Rossi" }),
      user({ id: "b", firstName: "Maria", lastName: "Bianchi" }),
      user({ id: "c", firstName: "Luca", lastName: "Verdi", role: UserRole.INSTRUCTOR })
    ];
    expect(ids(filterAndSortUsers(list, params({ q: "rossi mario" }), NOW))).toEqual(["a"]);
    expect(ids(filterAndSortUsers(list, params({ q: "MAR" }), NOW)).sort()).toEqual(["a", "b"]);
    expect(ids(filterAndSortUsers(list, params({ q: "istruttore" }), NOW))).toEqual(["c"]);
    expect(ids(filterAndSortUsers(list, params({ q: "b@example" }), NOW))).toEqual(["b"]);
  });

  it("periodo: giorni italiani, estremi compresi; chi non ha la data esce", () => {
    const list = [
      // 23:30 del 10 a Roma = 22:30 UTC del 10 (dicembre, UTC+1)
      user({ id: "dieci-sera", createdAt: new Date("2026-12-10T22:30:00Z") }),
      // 00:30 dell'11 a Roma = 23:30 UTC del 10
      user({ id: "undici-notte", createdAt: new Date("2026-12-10T23:30:00Z") }),
      user({ id: "con-abb", createdAt: day(-300), subscription: sub(-10, 5) })
    ];
    const tenth = params({ dateFrom: "2026-12-10", dateTo: "2026-12-10" });
    expect(ids(filterAndSortUsers(list, tenth, NOW))).toEqual(["dieci-sera"]);
    const bySubEnd = params({ dateField: "subscriptionEnd", dateFrom: "2026-12-01", dateTo: "2026-12-31" });
    expect(ids(filterAndSortUsers(list, bySubEnd, NOW))).toEqual(["con-abb"]);
  });
});

describe("elenco utenti · ordine", () => {
  const list = [
    user({ id: "1", firstName: "Zoe", lastName: "bianchi", createdAt: day(-1) }),
    user({ id: "2", firstName: "Anna", lastName: "Bianchi", createdAt: day(-3) }),
    user({ id: "3", firstName: "Ugo", lastName: "Àlfieri", createdAt: day(-2) })
  ];

  it("alfabetico per cognome e nome, senza distinguere maiuscole e accenti", () => {
    expect(ids(filterAndSortUsers(list, params(), NOW))).toEqual(["3", "2", "1"]);
  });

  it("per data di iscrizione, i più recenti prima", () => {
    expect(ids(filterAndSortUsers(list, params({ sort: "registration" }), NOW))).toEqual(["1", "3", "2"]);
  });
});

describe("elenco utenti · indirizzo", () => {
  it("i valori di default non compaiono; quelli scelti tornano uguali", () => {
    expect(userListQueryString(DEFAULT_USER_LIST_PARAMS)).toBe("");
    const chosen = params({
      q: "rossi",
      sort: "registration",
      association: "member",
      subscription: "expired",
      certificate: "soon",
      dateField: "certificateEnd",
      dateFrom: "2026-01-01",
      dateTo: "2026-01-31",
      page: 3
    });
    const qs = userListQueryString(chosen, "user-1");
    const raw = Object.fromEntries(new URLSearchParams(qs));
    expect(parseUserListParams(raw)).toEqual(chosen);
    expect(raw.utente).toBe("user-1");
  });

  it("valori non validi tornano al default", () => {
    expect(parseUserListParams({ ordine: "boh", abb: "x", pagina: "-4", dal: "ieri" })).toEqual(
      DEFAULT_USER_LIST_PARAMS
    );
  });
});

describe("elenco utenti · pagine numerate", () => {
  it("poche pagine: tutte", () => {
    expect(paginationItems(2, 5)).toEqual([1, 2, 3, 4, 5]);
  });

  it("tante pagine: prima, ultima e vicine, con i salti", () => {
    expect(paginationItems(1, 25)).toEqual([1, 2, 3, 4, null, 25]);
    expect(paginationItems(12, 25)).toEqual([1, null, 11, 12, 13, null, 25]);
    expect(paginationItems(25, 25)).toEqual([1, null, 22, 23, 24, 25]);
  });
});
