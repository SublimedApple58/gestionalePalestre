import { DocumentType, UserRole, type Prisma, type PrismaClient } from "@gestionale/db";

import { romeDayEndExclusiveUtc, romeDayStartUtc } from "@/lib/datetime";
import { roleLabel } from "@/lib/roles";
import { USER_EXPORT_MAX_ROWS, type UserExportRow } from "@/lib/user-export";
import { filterAndSortUsers, type UserFilterRow, type UserListParams } from "@/lib/user-list";

/*
 * Righe dell'export PDF dell'elenco Utenti: UNA lettura, con i filtri già
 * applicati dal database e solo i campi che il foglio stampa (più quelli che
 * servono alle regole). Il risultato passa poi da `filterAndSortUsers`, la
 * stessa funzione della lista: il `where` qui sotto non è mai più stretto di
 * quelle regole, quindi numeri e ordine coincidono sempre con ciò che si vede
 * in /utenti. Sola lettura.
 */

type Db = PrismaClient;

const ROLES = [UserRole.ADMIN, UserRole.INSTRUCTOR, UserRole.SUBSCRIBER] as const;

/** Il filtro o il periodo guardano il certificato medico? Solo allora lo si legge. */
function needsCertificate(params: UserListParams): boolean {
  const hasRange = !!(params.dateFrom || params.dateTo);
  return params.certificate !== "all" || (hasRange && params.dateField === "certificateEnd");
}

/** I filtri dell'elenco tradotti per il database (stesse regole di `filterAndSortUsers`). */
export function buildUserExportWhere(params: UserListParams, now: Date): Prisma.UserWhereInput {
  const and: Prisma.UserWhereInput[] = [];

  if (params.association === "member") and.push({ associationMember: true });
  if (params.association === "non_member") and.push({ associationMember: false });

  if (params.subscription === "active") {
    // isSubscriptionActive: non disattivato, iniziato, e non oltre la fine
    // effettiva (la scadenza, o prima la sospensione per rata insoluta).
    and.push({
      subscription: {
        is: {
          deactivatedAt: null,
          startsAt: { lte: now },
          endsAt: { gte: now },
          OR: [{ arrearsSuspendedAt: null }, { arrearsSuspendedAt: { gte: now } }]
        }
      }
    });
  }
  // «Scaduti»: qui basta "ha un abbonamento"; attivi e programmati li toglie la regola.
  if (params.subscription === "expired") and.push({ subscription: { isNot: null } });
  if (params.subscription === "none") and.push({ subscription: { is: null } });

  // Il filtro certificato guarda solo gli iscritti; lo stato lo decide la regola.
  if (params.certificate !== "all") and.push({ role: UserRole.SUBSCRIBER });

  if (params.dateFrom || params.dateTo) {
    const range: Prisma.DateTimeFilter = {};
    if (params.dateFrom) range.gte = romeDayStartUtc(params.dateFrom);
    if (params.dateTo) range.lt = romeDayEndExclusiveUtc(params.dateTo);
    if (params.dateField === "registration") and.push({ createdAt: range });
    if (params.dateField === "subscriptionEnd") and.push({ subscription: { is: { endsAt: range } } });
    // Scadenza certificato: dipende dal documento valido, resta alla regola.
  }

  // Ricerca: ogni parola in almeno un campo (nome, cognome, email, ruolo).
  for (const token of params.q.toLowerCase().split(/\s+/).filter(Boolean)) {
    const roles = ROLES.filter((role) => roleLabel(role).toLowerCase().includes(token));
    and.push({
      OR: [
        { firstName: { contains: token, mode: "insensitive" } },
        { lastName: { contains: token, mode: "insensitive" } },
        { email: { contains: token, mode: "insensitive" } },
        ...(roles.length > 0 ? [{ role: { in: roles } }] : [])
      ]
    });
  }

  return and.length > 0 ? { AND: and } : {};
}

export type UserExportResult =
  | { ok: true; rows: UserExportRow[] }
  /** Troppi utenti per un solo PDF: vanno ristretti i filtri. */
  | { ok: false; reason: "too_many" };

export async function loadUserExportRows(
  db: Db,
  params: UserListParams,
  now: Date = new Date()
): Promise<UserExportResult> {
  const users = await db.user.findMany({
    where: buildUserExportWhere(params, now),
    take: USER_EXPORT_MAX_ROWS + 1,
    select: {
      id: true,
      firstName: true,
      lastName: true,
      email: true,
      phoneNumber: true,
      address: true,
      role: true,
      createdAt: true,
      associationMember: true,
      subscription: {
        select: {
          tier: true,
          startsAt: true,
          endsAt: true,
          deactivatedAt: true,
          arrearsSuspendedAt: true
        }
      },
      ...(needsCertificate(params)
        ? {
            documents: {
              where: { type: DocumentType.MEDICAL_CERTIFICATE },
              select: { type: true, status: true, medicalCertificateExpiresAt: true }
            }
          }
        : {})
    }
  });

  if (users.length > USER_EXPORT_MAX_ROWS) {
    return { ok: false, reason: "too_many" };
  }

  const candidates = users.map((user) => ({
    ...user,
    documents: (user as { documents?: UserFilterRow["documents"] }).documents ?? []
  }));

  const rows = filterAndSortUsers(candidates, params, now).map(
    (user): UserExportRow => ({
      id: user.id,
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email,
      phoneNumber: user.phoneNumber,
      address: user.address,
      subscription: user.subscription
    })
  );

  return { ok: true, rows };
}
