"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, UserPlus } from "lucide-react";
import { UserRole } from "@gestionale/db";

import { createUserByAdminAction } from "@/app/actions/dashboard-actions";
import { roleLabel } from "@/lib/roles";
import { type UserListRow } from "@/lib/services/user-list-service";
import { isSubscriptionActive, tierLabel } from "@/lib/subscription";
import {
  DEFAULT_USER_LIST_PARAMS,
  paginationItems,
  userListQueryString,
  USERS_PAGE_SIZE,
  type AssociationFilter,
  type CertificateFilter,
  type DateField,
  type SortMode,
  type SubscriptionFilter,
  type UserListParams
} from "@/lib/user-list";
import { Button } from "@/components/ui/button";
import { DateRangePicker, type DateRangeShortcut } from "@/components/ui/date-picker";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input } from "@/components/ui/field";
import { PasswordInput, SearchInput } from "@/components/ui/inputs";
import { Page, PageHeader } from "@/components/ui/page";
import { Select } from "@/components/ui/select";
import { SubmitButton } from "@/components/ui/submit-button";
import { EmptyState, Notice, Status } from "@/components/ui/status";
import { UserAvatar } from "@/components/ui/user-avatar";
import { UserEditDrawer, type DrawerUserPreview, type DrawerUserRow } from "./user-edit-drawer";

type UserManagementProps = {
  /** Le righe della pagina corrente, già filtrate e ordinate dal server. */
  rows: UserListRow[];
  /** Utenti in tutto e utenti che passano ricerca e filtri. */
  total: number;
  matching: number;
  pageCount: number;
  /** Parametri applicati dal server (quelli dell'indirizzo). */
  params: UserListParams;
  instructors: { id: string; firstName: string; lastName: string; email: string }[];
  /** Utente aperto nel drawer (`utente=` nell'indirizzo) e il suo dettaglio. */
  openUserId: string | null;
  openUser: DrawerUserRow | null;
  openUserPhotoUrl: string | null;
  errorMessage?: string | null;
  profilePhotoUrls?: Record<string, string>;
};

const ROLE_OPTIONS = [
  { value: UserRole.SUBSCRIBER, label: "Iscritto" },
  { value: UserRole.INSTRUCTOR, label: "Istruttore" },
  { value: UserRole.ADMIN, label: "Admin" }
];

const SORT_OPTIONS: { value: SortMode; label: string }[] = [
  { value: "alpha", label: "Alfabetico" },
  { value: "registration", label: "Data iscrizione" }
];

const ASSOCIATION_OPTIONS: { value: AssociationFilter; label: string }[] = [
  { value: "all", label: "Tutti" },
  { value: "member", label: "Iscritti" },
  { value: "non_member", label: "Non iscritti" }
];

const SUBSCRIPTION_OPTIONS: { value: SubscriptionFilter; label: string }[] = [
  { value: "all", label: "Tutti" },
  { value: "active", label: "Attivi" },
  { value: "expired", label: "Scaduti" },
  { value: "none", label: "Senza" }
];

const CERTIFICATE_OPTIONS: { value: CertificateFilter; label: string }[] = [
  { value: "all", label: "Tutti" },
  { value: "valid", label: "Valido" },
  { value: "soon", label: "In scadenza" },
  { value: "expired", label: "Scaduto" },
  { value: "missing", label: "Senza scadenza" }
];

const DATE_FIELD_OPTIONS: { value: DateField; label: string }[] = [
  { value: "registration", label: "Iscrizione" },
  { value: "subscriptionEnd", label: "Scadenza abbonamento" },
  { value: "certificateEnd", label: "Scadenza certificato" }
];

/** Attesa dopo l'ultimo tasto prima di chiedere la ricerca al server. */
const SEARCH_DEBOUNCE_MS = 250;

const numberFormat = new Intl.NumberFormat("it-IT", { useGrouping: "always" });

function ymdFromToday(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function monthEdge(end: boolean): string {
  const now = new Date();
  const d = new Date(now.getFullYear(), now.getMonth() + (end ? 1 : 0), end ? 0 : 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Periodi pronti: indietro per le iscrizioni, in avanti per le scadenze. */
const PAST_SHORTCUTS: DateRangeShortcut[] = [
  { label: "Ultimi 7 giorni", range: () => ({ from: ymdFromToday(-6), to: ymdFromToday(0) }) },
  { label: "Ultimi 30 giorni", range: () => ({ from: ymdFromToday(-29), to: ymdFromToday(0) }) },
  { label: "Questo mese", range: () => ({ from: monthEdge(false), to: ymdFromToday(0) }) }
];

const FUTURE_SHORTCUTS: DateRangeShortcut[] = [
  { label: "Prossimi 7 giorni", range: () => ({ from: ymdFromToday(0), to: ymdFromToday(6) }) },
  { label: "Prossimi 30 giorni", range: () => ({ from: ymdFromToday(0), to: ymdFromToday(29) }) },
  { label: "Questo mese", range: () => ({ from: monthEdge(false), to: monthEdge(true) }) }
];

const previewOf = (u: DrawerUserPreview): DrawerUserPreview => ({
  id: u.id,
  firstName: u.firstName,
  lastName: u.lastName,
  email: u.email,
  role: u.role
});

export function UserManagement({
  rows,
  total,
  matching,
  pageCount,
  params,
  instructors,
  openUserId,
  openUser,
  openUserPhotoUrl,
  errorMessage,
  profilePhotoUrls = {}
}: UserManagementProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  // Lo stato dei comandi è locale (risposta immediata al clic); la verità è
  // l'indirizzo, che il server legge per filtrare e tagliare la pagina.
  const [filters, setFilters] = useState<UserListParams>(params);
  const [search, setSearch] = useState(params.q);
  const [drawerUser, setDrawerUser] = useState<DrawerUserPreview | null>(
    openUser ? previewOf(openUser) : null
  );
  const [showAddModal, setShowAddModal] = useState(false);

  // Un utente in più mentre la finestra è aperta: è stato appena creato, si chiude.
  const [seenTotal, setSeenTotal] = useState(total);
  if (total !== seenTotal) {
    setSeenTotal(total);
    if (total > seenTotal) setShowAddModal(false);
  }

  // Indirizzi chiesti da qui e non ancora confermati dal server. Se il server
  // arriva con un indirizzo che non abbiamo chiesto noi (indietro/avanti del
  // browser, redirect di un'azione, clic su «Utenti»), i comandi lo seguono.
  const serverKey = userListQueryString(params, openUserId);
  const requested = useRef<{ last: string; pending: Set<string> }>({
    last: serverKey,
    pending: new Set([serverKey])
  });

  useEffect(() => {
    const state = requested.current;
    if (state.pending.has(serverKey)) {
      if (serverKey === state.last) state.pending = new Set([serverKey]);
      return;
    }
    requested.current = { last: serverKey, pending: new Set([serverKey]) };
    setFilters(params);
    setSearch(params.q);
    setDrawerUser(openUser ? previewOf(openUser) : null);
    // Solo al cambio di indirizzo: `params` e `openUser` sono quelli di `serverKey`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [serverKey]);

  const go = useCallback(
    (next: UserListParams, openId: string | null) => {
      const qs = userListQueryString(next, openId);
      requested.current.last = qs;
      requested.current.pending.add(qs);
      startTransition(() => {
        router.replace(qs ? `/utenti?${qs}` : "/utenti", { scroll: false });
      });
    },
    [router]
  );

  /** Cambia ricerca, ordine o filtri: si riparte dalla prima pagina. */
  const update = useCallback(
    (patch: Partial<UserListParams>) => {
      const next = { ...filters, ...patch, page: 1 };
      setFilters(next);
      go(next, drawerUser?.id ?? null);
    },
    [go, filters, drawerUser]
  );

  const tableTop = useRef<HTMLDivElement | null>(null);
  const goToPage = (page: number) => {
    const next = { ...filters, page };
    setFilters(next);
    go(next, drawerUser?.id ?? null);
    tableTop.current?.scrollIntoView({ block: "start", behavior: "smooth" });
  };

  // Ricerca: il campo risponde subito, la richiesta parte a digitazione ferma.
  useEffect(() => {
    const q = search.trim();
    if (q === filters.q) return;
    const timer = window.setTimeout(() => update({ q }), SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [search, filters.q, update]);

  const openDrawer = (row: UserListRow) => {
    setDrawerUser(previewOf(row));
    go(filters, row.id);
  };

  const closeDrawer = useCallback(() => {
    setDrawerUser(null);
    go(filters, null);
  }, [go, filters]);

  // Il dettaglio vale solo se è dell'utente aperto adesso.
  const detail = drawerUser && openUser && openUser.id === drawerUser.id ? openUser : null;

  // L'indirizzo punta a un utente che non c'è più (eliminato): si chiude.
  const missingUser = !isPending && !!drawerUser && openUserId === drawerUser.id && !openUser;
  useEffect(() => {
    if (missingUser) closeDrawer();
  }, [missingUser, closeDrawer]);

  // Ultimo utente mostrato: resta nel drawer durante l'animazione di chiusura
  // e tiene il dettaglio mentre il server lo sta rinfrescando dopo un salvataggio.
  const shown = useRef<{ preview: DrawerUserPreview; detail: DrawerUserRow | null; photo?: string } | null>(null);
  if (drawerUser) {
    const previous = shown.current?.preview.id === drawerUser.id ? shown.current : null;
    shown.current = {
      preview: drawerUser,
      detail: detail ?? previous?.detail ?? null,
      photo: (detail ? openUserPhotoUrl : null) ?? profilePhotoUrls[drawerUser.id] ?? previous?.photo
    };
  }

  const firstRow = matching === 0 ? 0 : (filters.page - 1) * USERS_PAGE_SIZE + 1;
  const lastRow = Math.min(matching, firstRow + rows.length - 1);

  const hasFilters =
    filters.association !== "all" ||
    filters.subscription !== "all" ||
    filters.certificate !== "all" ||
    !!filters.dateFrom ||
    !!filters.dateTo;

  const resetFilters = () => {
    setSearch("");
    update({
      q: "",
      association: DEFAULT_USER_LIST_PARAMS.association,
      subscription: DEFAULT_USER_LIST_PARAMS.subscription,
      certificate: DEFAULT_USER_LIST_PARAMS.certificate,
      dateFrom: null,
      dateTo: null
    });
  };

  return (
    <>
      <Page width="wide">
        <PageHeader
          title="Utenti"
          aside={
            <span aria-live="polite">
              {matching === total
                ? numberFormat.format(total)
                : `${numberFormat.format(matching)} di ${numberFormat.format(total)}`}
            </span>
          }
          actions={
            <Button
              variant="primary"
              icon={<UserPlus aria-hidden="true" />}
              onClick={() => setShowAddModal(true)}
              data-shortcut-new=""
            >
              Aggiungi utente
            </Button>
          }
        />

        {errorMessage ? <Notice tone="bad" className="users-error">{errorMessage}</Notice> : null}

        <div className="ui-toolbar users-toolbar">
          <SearchInput
            wrapClassName="ui-toolbar-grow"
            value={search}
            onValueChange={setSearch}
            placeholder="Cerca per nome, email o ruolo"
            aria-label="Cerca utente"
            shortcut="/"
          />
          <div className="ui-toolbar-end">
            <Select
              variant="quiet"
              prefix="Ordina:"
              aria-label="Ordina utenti"
              options={SORT_OPTIONS}
              value={filters.sort}
              onValueChange={(value) => update({ sort: value as SortMode })}
            />
          </div>
        </div>

        <div className="ui-toolbar users-filters">
          <Select
            variant="quiet"
            prefix="Abbonamento:"
            aria-label="Filtra per stato abbonamento"
            options={SUBSCRIPTION_OPTIONS}
            value={filters.subscription}
            active={filters.subscription !== "all"}
            onValueChange={(value) => update({ subscription: value as SubscriptionFilter })}
          />
          <Select
            variant="quiet"
            prefix="Certificato:"
            aria-label="Filtra per stato certificato medico"
            options={CERTIFICATE_OPTIONS}
            value={filters.certificate}
            active={filters.certificate !== "all"}
            onValueChange={(value) => update({ certificate: value as CertificateFilter })}
          />
          <Select
            variant="quiet"
            prefix="Associazione:"
            aria-label="Filtra per iscrizione associazione"
            options={ASSOCIATION_OPTIONS}
            value={filters.association}
            active={filters.association !== "all"}
            onValueChange={(value) => update({ association: value as AssociationFilter })}
          />
          <span className="users-filters-sep" aria-hidden="true" />
          <Select
            variant="quiet"
            prefix="Data di:"
            aria-label="Scegli la data su cui filtrare il periodo"
            options={DATE_FIELD_OPTIONS}
            value={filters.dateField}
            active={!!filters.dateFrom || !!filters.dateTo}
            onValueChange={(value) => update({ dateField: value as DateField })}
          />
          <DateRangePicker
            from={filters.dateFrom}
            to={filters.dateTo}
            placeholder="Periodo"
            max={filters.dateField === "registration" ? ymdFromToday(0) : undefined}
            shortcuts={filters.dateField === "registration" ? PAST_SHORTCUTS : FUTURE_SHORTCUTS}
            onChange={(from, to) => update({ dateFrom: from, dateTo: to })}
          />
          {hasFilters ? (
            <Button variant="ghost" onClick={resetFilters}>
              Azzera filtri
            </Button>
          ) : null}
        </div>

        {/* Elenco: mentre il server risponde resta al suo posto, attenuato */}
        <div className="ui-paged" aria-busy={isPending} ref={tableTop}>
          {rows.length === 0 ? (
            <EmptyState
              title="Nessun utente trovato"
              action={
                hasFilters || filters.q ? (
                  <Button onClick={resetFilters}>Azzera ricerca e filtri</Button>
                ) : undefined
              }
            >
              {hasFilters || filters.q ? "Nessuno corrisponde a ricerca e filtri." : undefined}
            </EmptyState>
          ) : (
            <div className="ui-table-wrap">
              <table className="ui-table users-table">
                <thead>
                  <tr>
                    <th>Nome</th>
                    <th>Abbonamento</th>
                    <th data-col="extra">Documenti</th>
                    <th data-col="extra">Istruttore</th>
                    <th data-col="extra">Ruolo</th>
                    <th data-col="extra">Indirizzo</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((user) => (
                    <tr
                      key={user.id}
                      data-interactive="true"
                      data-selected={drawerUser?.id === user.id ? "true" : undefined}
                      onClick={() => openDrawer(user)}
                    >
                      <td data-col="nome">
                        <div className="ui-person">
                          <UserAvatar
                            firstName={user.firstName}
                            lastName={user.lastName}
                            profilePhotoUrl={profilePhotoUrls[user.id]}
                            size="sm"
                          />
                          <div className="ui-person-text">
                            <button
                              type="button"
                              className="ui-person-name users-open"
                              aria-label={`Apri la scheda di ${user.firstName} ${user.lastName}`}
                            >
                              {user.firstName} {user.lastName}
                            </button>
                            <div className="ui-person-sub">{user.email}</div>
                          </div>
                        </div>
                      </td>
                      <td data-col="abbonamento" data-nowrap="true">
                        <SubscriptionCell subscription={user.subscription} />
                      </td>
                      <td data-col="extra" data-nowrap="true">
                        {user.documents === "complete" ? (
                          <Status tone="ok">Completi</Status>
                        ) : user.documents === "blocking" ? (
                          <Status tone="bad" strong>
                            Bloccante
                          </Status>
                        ) : (
                          <Status tone="warn">Incompleti</Status>
                        )}
                      </td>
                      <td data-col="extra" data-muted="true">
                        {user.instructorName ?? <span className="t-subtle">—</span>}
                      </td>
                      <td data-col="extra" data-muted={user.role === UserRole.SUBSCRIBER ? "true" : undefined}>
                        {roleLabel(user.role)}
                      </td>
                      <td data-col="extra" data-muted="true" data-truncate="true" className="users-address">
                        {user.address ?? <span className="t-subtle">—</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {matching > 0 ? (
          <nav className="ui-pagination" aria-label="Pagine dell'elenco utenti">
            <span>
              {`${numberFormat.format(firstRow)}–${numberFormat.format(lastRow)} di ${numberFormat.format(matching)}`}
            </span>
            {pageCount > 1 ? (
              <div className="ui-pagination-pages">
                <button
                  type="button"
                  className="ui-page-btn"
                  onClick={() => goToPage(filters.page - 1)}
                  disabled={filters.page <= 1}
                  aria-label="Pagina precedente"
                >
                  <ChevronLeft aria-hidden="true" />
                </button>
                {paginationItems(filters.page, pageCount).map((item, index) =>
                  item === null ? (
                    <span key={`gap-${index}`} className="ui-page-gap" aria-hidden="true">
                      …
                    </span>
                  ) : (
                    <button
                      key={item}
                      type="button"
                      className="ui-page-btn"
                      onClick={() => goToPage(item)}
                      aria-label={`Pagina ${item}`}
                      aria-current={item === filters.page ? "page" : undefined}
                    >
                      {item}
                    </button>
                  )
                )}
                <button
                  type="button"
                  className="ui-page-btn"
                  onClick={() => goToPage(filters.page + 1)}
                  disabled={filters.page >= pageCount}
                  aria-label="Pagina successiva"
                >
                  <ChevronRight aria-hidden="true" />
                </button>
              </div>
            ) : null}
          </nav>
        ) : null}
      </Page>

      {shown.current && (
        <UserEditDrawer
          // Un'istanza per utente: cambiando iscritto il drawer riparte pulito.
          key={shown.current.preview.id}
          preview={shown.current.preview}
          user={shown.current.detail}
          opened={!!drawerUser}
          onClose={closeDrawer}
          instructors={instructors}
          profilePhotoUrl={shown.current.photo}
        />
      )}

      <Dialog
        open={showAddModal}
        onOpenChange={setShowAddModal}
        title="Aggiungi utente"
        size="sm"
        dismissOnOutside={false}
      >
        <form className="ui-stack" action={createUserByAdminAction}>
          <div className="ui-grid users-name-grid" data-cols="2">
            <Field label="Nome">
              <Input name="firstName" required autoComplete="off" autoFocus />
            </Field>
            <Field label="Cognome">
              <Input name="lastName" required autoComplete="off" />
            </Field>
          </div>
          <Field label="Email">
            <Input name="email" type="email" required autoComplete="off" />
          </Field>
          <Field label="Password" hint="Almeno 8 caratteri.">
            <PasswordInput name="password" required minLength={8} autoComplete="new-password" />
          </Field>
          <Field label="Ruolo" as="div">
            <Select name="role" aria-label="Ruolo" options={ROLE_OPTIONS} defaultValue={UserRole.SUBSCRIBER} />
          </Field>
          <div className="ui-form-actions">
            <Button onClick={() => setShowAddModal(false)}>Annulla</Button>
            <SubmitButton>Crea account</SubmitButton>
          </div>
        </form>
      </Dialog>
    </>
  );
}

function SubscriptionCell({ subscription }: { subscription: UserListRow["subscription"] }) {
  if (!subscription) return <span className="t-subtle">—</span>;

  const endStr = new Date(subscription.endsAt).toLocaleDateString("it-IT");
  const startStr = new Date(subscription.startsAt).toLocaleDateString("it-IT");
  const tier = tierLabel(subscription.tier);
  // Non ancora iniziato (startsAt nel futuro): NON è scaduto, è programmato →
  // altrimenti si vedrebbe "scaduto" con una data futura.
  const notStarted = !subscription.deactivatedAt && new Date(subscription.startsAt) > new Date();

  if (subscription.deactivatedAt) return <Status tone="warn">{tier} · disattivato</Status>;
  if (isSubscriptionActive(subscription)) return <Status tone="ok">{tier} · fino al {endStr}</Status>;
  if (notStarted) return <Status tone="info">{tier} · dal {startStr}</Status>;
  return (
    <Status tone="bad" strong>
      {tier} · scaduto il {endStr}
    </Status>
  );
}
