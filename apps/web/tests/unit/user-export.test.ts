import { SubscriptionTier, UserRole } from "@gestionale/db";
import { describe, expect, it } from "vitest";

import { buildUserExportWhere, loadUserExportRows } from "@/lib/services/user-export-service";
import {
  renderUserExportHtml,
  subscriptionExportLabel,
  USER_EXPORT_MAX_ROWS,
  userExportFileName,
  userExportFilterSummary,
  userExportTitle
} from "@/lib/user-export";
import { DEFAULT_USER_LIST_PARAMS, type UserListParams } from "@/lib/user-list";

const NOW = new Date("2026-12-23T10:00:00Z");
const day = (offset: number) => new Date(NOW.getTime() + offset * 86_400_000);
const params = (over: Partial<UserListParams> = {}): UserListParams => ({ ...DEFAULT_USER_LIST_PARAMS, ...over });

const sub = (from: number, to: number, extra: Record<string, unknown> = {}) => ({
  tier: SubscriptionTier.YEARLY,
  startsAt: day(from),
  endsAt: day(to),
  deactivatedAt: null,
  arrearsSuspendedAt: null,
  ...extra
});

function dbUser(id: string, over: Record<string, unknown> = {}) {
  return {
    id,
    firstName: "Mario",
    lastName: "Rossi",
    email: `${id}@example.com`,
    phoneNumber: null,
    address: null,
    role: UserRole.SUBSCRIBER,
    createdAt: day(-100),
    associationMember: false,
    subscription: null,
    ...over
  };
}

/** Finto db: registra gli argomenti dell'unica lettura e restituisce le righe date. */
function fakeDb(rows: unknown[]) {
  const calls: { where: unknown; take: number; select: Record<string, unknown> }[] = [];
  const db = {
    user: {
      findMany: async (args: { where: unknown; take: number; select: Record<string, unknown> }) => {
        calls.push(args);
        return rows;
      }
    }
  };
  return { db: db as never, calls };
}

describe("buildUserExportWhere", () => {
  it("senza filtri non restringe", () => {
    expect(buildUserExportWhere(params(), NOW)).toEqual({});
  });

  it("«Attivi» traduce isSubscriptionActive: non disattivato, iniziato, non oltre la fine effettiva", () => {
    expect(buildUserExportWhere(params({ subscription: "active" }), NOW)).toEqual({
      AND: [
        {
          subscription: {
            is: {
              deactivatedAt: null,
              startsAt: { lte: NOW },
              endsAt: { gte: NOW },
              OR: [{ arrearsSuspendedAt: null }, { arrearsSuspendedAt: { gte: NOW } }]
            }
          }
        }
      ]
    });
  });

  it("associazione, senza abbonamento e certificato vanno nel database", () => {
    expect(
      buildUserExportWhere(params({ association: "member", subscription: "none", certificate: "soon" }), NOW)
    ).toEqual({
      AND: [{ associationMember: true }, { subscription: { is: null } }, { role: UserRole.SUBSCRIBER }]
    });
  });

  it("il periodo usa i giorni italiani sul campo scelto", () => {
    const where = buildUserExportWhere(
      params({ dateField: "subscriptionEnd", dateFrom: "2026-12-01", dateTo: "2026-12-31" }),
      NOW
    );
    expect(where).toEqual({
      AND: [
        {
          subscription: {
            is: { endsAt: { gte: new Date("2026-11-30T23:00:00Z"), lt: new Date("2026-12-31T23:00:00Z") } }
          }
        }
      ]
    });
  });

  it("la ricerca chiede ogni parola in nome, cognome, email o ruolo", () => {
    const where = buildUserExportWhere(params({ q: "Rossi istr" }), NOW) as { AND: { OR: unknown[] }[] };
    expect(where.AND).toHaveLength(2);
    expect(where.AND[0]?.OR).toHaveLength(3);
    expect(where.AND[1]?.OR).toContainEqual({ role: { in: [UserRole.INSTRUCTOR] } });
  });
});

describe("loadUserExportRows", () => {
  it("una sola lettura, con tetto e senza documenti quando non servono", async () => {
    const { db, calls } = fakeDb([dbUser("a", { subscription: sub(-10, 10) })]);
    const result = await loadUserExportRows(db, params({ subscription: "active" }), NOW);

    expect(calls).toHaveLength(1);
    expect(calls[0]?.take).toBe(USER_EXPORT_MAX_ROWS + 1);
    expect(calls[0]?.select.documents).toBeUndefined();
    expect(calls[0]?.select.passwordHash).toBeUndefined();
    expect(calls[0]?.select.accessCode).toBeUndefined();
    expect(result).toEqual({
      ok: true,
      rows: [
        {
          id: "a",
          firstName: "Mario",
          lastName: "Rossi",
          email: "a@example.com",
          phoneNumber: null,
          address: null,
          subscription: sub(-10, 10)
        }
      ]
    });
  });

  it("legge il certificato solo se un filtro lo guarda", async () => {
    const { db, calls } = fakeDb([]);
    await loadUserExportRows(db, params({ certificate: "expired" }), NOW);
    expect(calls[0]?.select.documents).toBeDefined();
  });

  it("le regole della lista hanno l'ultima parola e l'ordine è per cognome", async () => {
    const { db } = fakeDb([
      dbUser("z", { lastName: "Zeta", subscription: sub(-10, 10) }),
      // Sospeso per rata insoluta prima di adesso: non è attivo.
      dbUser("s", { lastName: "Sospeso", subscription: sub(-10, 10, { arrearsSuspendedAt: day(-1) }) }),
      dbUser("a", { lastName: "alfa", subscription: sub(-10, 10) }),
      dbUser("f", { lastName: "Futuro", subscription: sub(5, 40) })
    ]);
    const result = await loadUserExportRows(db, params({ subscription: "active" }), NOW);
    expect(result.ok && result.rows.map((row) => row.id)).toEqual(["a", "z"]);
  });

  it("oltre il tetto si rifiuta", async () => {
    const { db } = fakeDb(Array.from({ length: USER_EXPORT_MAX_ROWS + 1 }, (_, i) => dbUser(`u${i}`)));
    expect(await loadUserExportRows(db, params(), NOW)).toEqual({ ok: false, reason: "too_many" });
  });
});

describe("foglio PDF", () => {
  it("titolo, nome file e filtri in chiaro", () => {
    expect(userExportTitle(params({ subscription: "active" }), NOW)).toBe("Iscritti attivi al 23/12/2026");
    expect(userExportTitle(params(), NOW)).toBe("Elenco utenti al 23/12/2026");
    expect(userExportFileName(params({ subscription: "active" }), NOW)).toBe("iscritti-attivi-2026-12-23.pdf");
    expect(userExportFileName(params(), NOW)).toBe("utenti-2026-12-23.pdf");
    expect(
      userExportFilterSummary(
        params({ subscription: "active", q: "rossi", dateFrom: "2026-12-01", dateTo: "2026-12-31" })
      )
    ).toEqual([
      "Abbonamento attivo",
      "Iscrizione dal 01/12/2026 al 31/12/2026",
      "Ricerca «rossi»",
      "Ordine alfabetico per cognome"
    ]);
  });

  it("l'abbonamento ha le stesse parole della lista", () => {
    expect(subscriptionExportLabel(null, NOW)).toBeNull();
    expect(subscriptionExportLabel(sub(-10, 10), NOW)).toEqual({ tier: "Annuale", status: "scade 02/01/2027" });
    expect(subscriptionExportLabel(sub(-40, -10), NOW)).toEqual({ tier: "Annuale", status: "Scaduto il 13/12/2026" });
    expect(subscriptionExportLabel(sub(5, 40), NOW)).toEqual({ tier: "Annuale", status: "Inizia il 28/12/2026" });
    expect(subscriptionExportLabel(sub(-10, 10, { deactivatedAt: day(-1) }), NOW)).toEqual({
      tier: "Annuale",
      status: "Disattivato"
    });
  });

  it("l'HTML riporta totale e righe, e non lascia passare markup dai dati", () => {
    const html = renderUserExportHtml({
      title: "Iscritti attivi al 23/12/2026",
      filters: ["Abbonamento attivo"],
      generatedAt: NOW,
      rows: [
        {
          id: "a",
          firstName: "Mario",
          lastName: "<script>alert(1)</script>",
          email: "mario@example.com",
          phoneNumber: "+39 333 1234567",
          address: null,
          subscription: sub(-10, 10)
        }
      ]
    });
    expect(html).toContain("<h1>Iscritti attivi al 23/12/2026</h1>");
    expect(html).toContain('<span class="total-value">1</span>');
    expect(html).toContain("Generato il 23/12/2026, 11:00");
    expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(html).not.toContain("<script>");
    expect(html).toContain("+39 333 1234567");
    expect(html).toContain("scade 02/01/2027");
  });
});
