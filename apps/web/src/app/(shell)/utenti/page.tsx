import { db, UserRole } from "@gestionale/db";

import { UserManagement } from "@/components/dashboard/user-management";
import {
  listInstructorOptions,
  loadUserDetail,
  loadUserListPage
} from "@/lib/services/user-list-service";
import { requireRole } from "@/lib/session";
import { parseUserListParams } from "@/lib/user-list";

export const dynamic = "force-dynamic";

const ERROR_MAP: Record<string, string> = {
  forbidden: "Azione non autorizzata per il tuo ruolo.",
  email_exists: "Email già registrata.",
  last_admin: "Non puoi rimuovere o modificare l'ultimo admin.",
  invalid_role: "Assegnazione non valida per il ruolo selezionato.",
  not_found: "Elemento non trovato.",
  "utente-non-valido": "Dati utente non validi.",
  "ruolo-non-valido": "Ruolo selezionato non valido.",
  "utente-non-trovato": "Utente non trovato.",
  "abbonamento-non-valido": "Dati abbonamento non validi.",
  "assegnazione-non-valida": "Assegnazione istruttore non valida."
};

type UtentiPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

/**
 * Utenti: ricerca, filtri, ordine e pagina arrivano dall'indirizzo e si
 * applicano sul server; al browser va una pagina di 50 righe. `utente=<id>`
 * apre il drawer: il dettaglio (pagamenti, rate, schede, documenti) si carica
 * solo per quell'utente.
 */
export default async function UtentiPage({ searchParams }: UtentiPageProps) {
  await requireRole([UserRole.ADMIN]);
  const raw = await searchParams;
  const params = parseUserListParams(raw);
  const openUserId = typeof raw.utente === "string" && raw.utente ? raw.utente : null;
  const errorKey = typeof raw.error === "string" ? raw.error : null;

  const [list, instructors, detail] = await Promise.all([
    loadUserListPage(db, params),
    listInstructorOptions(db),
    openUserId ? loadUserDetail(db, openUserId) : null
  ]);

  return (
    <UserManagement
      rows={list.rows}
      total={list.total}
      matching={list.matching}
      pageCount={list.pageCount}
      // La pagina effettiva: se i filtri hanno accorciato l'elenco, l'ultima valida.
      params={{ ...params, page: list.page }}
      instructors={instructors}
      openUserId={openUserId}
      openUser={detail?.user ?? null}
      openUserPhotoUrl={detail?.profilePhotoUrl ?? null}
      errorMessage={errorKey ? (ERROR_MAP[errorKey] ?? null) : null}
      profilePhotoUrls={list.photoUrls}
    />
  );
}
