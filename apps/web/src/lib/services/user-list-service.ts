import {
  DocumentType,
  UserRole,
  type PrismaClient,
  type SubscriptionTier
} from "@gestionale/db";

import { getMissingDocumentTypes, getMissingOverallDocumentTypes } from "@/lib/documents";
import { getProfilePhotoUrl, getProfilePhotoUrls } from "@/lib/profile-photo";
import {
  filterAndSortUsers,
  USERS_PAGE_SIZE,
  type UserListParams
} from "@/lib/user-list";

/*
 * Dati della pagina «Utenti». Prima la pagina caricava tutti gli utenti con
 * pagamenti, rate, schede e una foto firmata a testa (18,9 MB): ora
 *  1. un elenco leggero di tutti (solo i campi che servono a filtri e ordine),
 *  2. le righe complete della sola pagina richiesta,
 *  3. il dettaglio di un utente solo quando si apre il suo drawer.
 * Filtrare in memoria sull'elenco leggero tiene le regole identiche a prima
 * (stesse funzioni); con qualche migliaio di utenti costa pochi millisecondi.
 */

type Db = PrismaClient;

/** Riga della tabella: solo quello che la tabella mostra. */
export type UserListRow = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: UserRole;
  address: string | null;
  instructorName: string | null;
  subscription: {
    tier: SubscriptionTier;
    startsAt: Date;
    endsAt: Date;
    deactivatedAt: Date | null;
    arrearsSuspendedAt: Date | null;
  } | null;
  /** complete = tutti approvati; blocking = all'iscritto manca un obbligatorio. */
  documents: "complete" | "blocking" | "incomplete";
};

export type UserListPage = {
  rows: UserListRow[];
  /** Utenti in tutto, senza filtri. */
  total: number;
  /** Utenti che passano ricerca e filtri. */
  matching: number;
  page: number;
  pageCount: number;
  photoUrls: Record<string, string>;
};

export async function loadUserListPage(db: Db, params: UserListParams): Promise<UserListPage> {
  const light = await db.user.findMany({
    select: {
      id: true,
      firstName: true,
      lastName: true,
      email: true,
      role: true,
      createdAt: true,
      associationMember: true,
      subscription: {
        select: { startsAt: true, endsAt: true, deactivatedAt: true, arrearsSuspendedAt: true }
      },
      documents: {
        where: { type: DocumentType.MEDICAL_CERTIFICATE },
        select: { type: true, status: true, medicalCertificateExpiresAt: true }
      }
    }
  });

  const matching = filterAndSortUsers(light, params);
  const pageCount = Math.max(1, Math.ceil(matching.length / USERS_PAGE_SIZE));
  const page = Math.min(params.page, pageCount);
  const ids = matching
    .slice((page - 1) * USERS_PAGE_SIZE, page * USERS_PAGE_SIZE)
    .map((u) => u.id);

  const [pageUsers, photoUrlMap] = await Promise.all([
    db.user.findMany({
      where: { id: { in: ids } },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        role: true,
        address: true,
        assignedInstructor: { select: { firstName: true, lastName: true } },
        subscription: {
          select: {
            tier: true,
            startsAt: true,
            endsAt: true,
            deactivatedAt: true,
            arrearsSuspendedAt: true
          }
        },
        documents: {
          select: { type: true, side: true, status: true, medicalCertificateExpiresAt: true }
        }
      }
    }),
    getProfilePhotoUrls(ids)
  ]);

  const byId = new Map(pageUsers.map((u) => [u.id, u]));
  const rows: UserListRow[] = [];
  for (const id of ids) {
    const u = byId.get(id);
    if (!u) continue;
    const missingOverall = getMissingOverallDocumentTypes(u.documents);
    const missingRequired = getMissingDocumentTypes(u.role, u.documents);
    rows.push({
      id: u.id,
      firstName: u.firstName,
      lastName: u.lastName,
      email: u.email,
      role: u.role,
      address: u.address,
      instructorName: u.assignedInstructor
        ? `${u.assignedInstructor.firstName} ${u.assignedInstructor.lastName}`
        : null,
      subscription: u.subscription,
      documents:
        missingOverall.length === 0
          ? "complete"
          : u.role === UserRole.SUBSCRIBER && missingRequired.length > 0
            ? "blocking"
            : "incomplete"
    });
  }

  return {
    rows,
    total: light.length,
    matching: matching.length,
    page,
    pageCount,
    photoUrls: Object.fromEntries(photoUrlMap)
  };
}

/** Tutto quello che serve al drawer di modifica, per un solo utente. */
export async function loadUserDetail(db: Db, userId: string) {
  const [user, profilePhotoUrl] = await Promise.all([
    db.user.findUnique({
      where: { id: userId },
      include: {
        subscription: true,
        entryPackage: true,
        documents: true,
        assignedInstructor: { select: { firstName: true, lastName: true } },
        payments: { orderBy: { createdAt: "desc" }, take: 20 },
        installmentPlans: {
          // I piani annullati (duplicati/fantasma bonificati) non devono sporcare
          // il pannello admin: mostriamo solo quelli reali.
          where: { status: { not: "CANCELED" } },
          include: { installments: { orderBy: { sequenceNumber: "asc" } } },
          orderBy: { createdAt: "desc" }
        },
        // Schede assegnate: la reception le stampa dal drawer (tab "Schede").
        workoutAssignmentsReceived: {
          orderBy: { assignedAt: "desc" },
          select: {
            assignedAt: true,
            template: {
              select: {
                id: true,
                name: true,
                daysPerWeek: true,
                createdBy: { select: { firstName: true, lastName: true } }
              }
            }
          }
        }
      }
    }),
    getProfilePhotoUrl(userId)
  ]);

  return user ? { user, profilePhotoUrl } : null;
}

/** Istruttori per la tendina «Assegna istruttore» del drawer. */
export function listInstructorOptions(db: Db) {
  return db.user.findMany({
    where: { role: UserRole.INSTRUCTOR },
    select: { id: true, firstName: true, lastName: true, email: true },
    orderBy: [{ lastName: "asc" }, { firstName: "asc" }]
  });
}
