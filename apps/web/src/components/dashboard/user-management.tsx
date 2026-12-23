"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, FileDown, Pencil, Search, UserPlus } from "lucide-react";
import { Modal, Button, Input, Typography, Space, Flex } from "antd";
import { UserRole } from "@gestionale/db";

import { createUserByAdminAction } from "@/app/actions/dashboard-actions";
import { roleLabel } from "@/lib/roles";
import { type UserListRow } from "@/lib/services/user-list-service";
import { isSubscriptionActive, tierLabel } from "@/lib/subscription";
import {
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
import { CustomSelect } from "@/components/ui/custom-select";
import { UserAvatar } from "@/components/ui/user-avatar";
import { AccessDateRange } from "./access-date-range";
import { UserEditDrawer, type DrawerUserPreview, type DrawerUserRow } from "./user-edit-drawer";

const { Text } = Typography;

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
  { value: UserRole.ADMIN, label: "Admin" },
  { value: UserRole.INSTRUCTOR, label: "Istruttore" },
  { value: UserRole.SUBSCRIBER, label: "Iscritto" }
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
  { value: "subscriptionEnd", label: "Scad. abbonamento" },
  { value: "certificateEnd", label: "Scad. certificato" }
];

/** Attesa dopo l'ultimo tasto prima di chiedere la ricerca al server. */
const SEARCH_DEBOUNCE_MS = 250;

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
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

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

  /**
   * Esporta in PDF l'elenco a video: stessi filtri dell'indirizzo, tutte le
   * pagine. Il server legge e impagina; qui arriva solo il file da salvare.
   */
  const exportPdf = async () => {
    setExporting(true);
    setExportError(null);
    try {
      const qs = userListQueryString({ ...params, page: 1 });
      const response = await fetch(qs ? `/api/utenti/pdf?${qs}` : "/api/utenti/pdf");
      if (!response.ok) {
        setExportError(
          response.status === 422
            ? "Troppi utenti per un solo PDF: restringi i filtri."
            : response.status === 401 || response.status === 403
              ? "Sessione scaduta: accedi di nuovo."
              : "Non sono riuscito a creare il PDF. Riprova."
        );
        return;
      }
      const fileName =
        /filename="([^"]+)"/.exec(response.headers.get("content-disposition") ?? "")?.[1] ?? "utenti.pdf";
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = url;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch {
      setExportError("Non sono riuscito a creare il PDF. Riprova.");
    } finally {
      setExporting(false);
    }
  };

  const firstRow = matching === 0 ? 0 : (filters.page - 1) * USERS_PAGE_SIZE + 1;
  const lastRow = Math.min(matching, firstRow + rows.length - 1);
  const numberFormat = new Intl.NumberFormat("it-IT");

  return (
    <>
      {/* ── Pagina utenti ─────────────────────────────────────────── */}
      <div className="utenti-page page-enter">

        {/* Header pagina */}
        <header className="utenti-header">
          <div className="utenti-header-title">
            <p className="panel-kicker">Gestione</p>
            <h1 className="utenti-title">Utenti</h1>
          </div>
          <div className="utenti-header-actions">
            <div className="user-search-wrap">
              <Search size={15} className="user-search-icon" aria-hidden="true" />
              <input
                type="search"
                className="user-search-input"
                placeholder="Cerca per nome, email o ruolo…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                aria-label="Cerca utente"
              />
            </div>
            <button
              type="button"
              className="button button-primary"
              onClick={() => setShowAddModal(true)}
            >
              <UserPlus size={16} aria-hidden="true" />
              Aggiungi utente
            </button>
          </div>
        </header>

        {/* Error banner */}
        {errorMessage && (
          <p className="error-banner utenti-error-banner">{errorMessage}</p>
        )}

        {/* Toolbar filtri */}
        <div className="utenti-filters">
          <div className="utenti-filter-group">
            <span className="utenti-filter-label">Ordina</span>
            <div className="seg" role="group" aria-label="Ordina utenti">
              {SORT_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  className={`seg-btn ${filters.sort === opt.value ? "active" : ""}`}
                  aria-pressed={filters.sort === opt.value}
                  onClick={() => update({ sort: opt.value })}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="utenti-filter-group">
            <span className="utenti-filter-label">Associazione</span>
            <div className="seg" role="group" aria-label="Filtra per iscrizione associazione">
              {ASSOCIATION_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  className={`seg-btn ${filters.association === opt.value ? "active" : ""}`}
                  aria-pressed={filters.association === opt.value}
                  onClick={() => update({ association: opt.value })}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="utenti-filter-group">
            <span className="utenti-filter-label">Abbonamento</span>
            <div className="seg" role="group" aria-label="Filtra per stato abbonamento">
              {SUBSCRIPTION_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  className={`seg-btn ${filters.subscription === opt.value ? "active" : ""}`}
                  aria-pressed={filters.subscription === opt.value}
                  onClick={() => update({ subscription: opt.value })}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="utenti-filter-group">
            <span className="utenti-filter-label">Certificato</span>
            <div className="seg" role="group" aria-label="Filtra per stato certificato medico">
              {CERTIFICATE_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  className={`seg-btn ${filters.certificate === opt.value ? "active" : ""}`}
                  aria-pressed={filters.certificate === opt.value}
                  onClick={() => update({ certificate: opt.value })}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="utenti-filter-group">
            <span className="utenti-filter-label">Periodo</span>
            <div className="seg" role="group" aria-label="Scegli il campo data da filtrare">
              {DATE_FIELD_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  className={`seg-btn ${filters.dateField === opt.value ? "active" : ""}`}
                  aria-pressed={filters.dateField === opt.value}
                  onClick={() => update({ dateField: opt.value })}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <AccessDateRange
              from={filters.dateFrom}
              to={filters.dateTo}
              allowFuture={filters.dateField !== "registration"}
              onChange={(from, to) => update({ dateFrom: from, dateTo: to })}
            />
          </div>
        </div>

        {/* Meta riga: conteggio utenti */}
        <div className="utenti-meta" ref={tableTop}>
          <span className="utenti-meta-count" aria-live="polite">
            {matching === total
              ? `${numberFormat.format(total)} utenti`
              : `${numberFormat.format(matching)} di ${numberFormat.format(total)} utenti`}
          </span>
          <div className="utenti-export">
            {exportError ? (
              <span className="utenti-export-error" role="alert">
                {exportError}
              </span>
            ) : null}
            <button
              type="button"
              className="button button-ghost small"
              onClick={exportPdf}
              disabled={exporting || isPending || matching === 0}
              title="Scarica in PDF l'elenco con i filtri scelti, tutte le pagine"
            >
              <FileDown size={14} aria-hidden="true" />
              {exporting ? "Preparo il PDF…" : "Esporta PDF"}
            </button>
          </div>
        </div>

        {/* Tabella: mentre il server risponde resta al suo posto, attenuata */}
        <div className={isPending ? "utenti-table-wrap is-pending" : "utenti-table-wrap"} aria-busy={isPending}>
          <div className="table-wrapper responsive-table">
            <table>
              <thead>
                <tr>
                  <th>Nome</th>
                  <th>Email</th>
                  <th>Indirizzo</th>
                  <th>Ruolo</th>
                  <th>Istruttore</th>
                  <th>Abbonamento</th>
                  <th>Documenti</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 ? (
                  <tr>
                    <td colSpan={8}>
                      <div className="empty-state">Nessun utente trovato.</div>
                    </td>
                  </tr>
                ) : (
                  rows.map((user) => (
                    <tr key={user.id}>
                      <td data-label="Nome">
                        <div className="user-cell">
                          <UserAvatar
                            firstName={user.firstName}
                            profilePhotoUrl={profilePhotoUrls[user.id]}
                            size="sm"
                          />
                          <span>{`${user.firstName} ${user.lastName}`}</span>
                        </div>
                      </td>

                      <td data-label="Email">{user.email}</td>

                      <td data-label="Indirizzo">
                        {user.address ?? <span className="td-empty">—</span>}
                      </td>

                      <td data-label="Ruolo">
                        <span className="td-role-badge" data-role={user.role}>
                          {roleLabel(user.role)}
                        </span>
                      </td>

                      <td data-label="Istruttore">
                        {user.instructorName ?? <span className="td-empty">—</span>}
                      </td>

                      <td data-label="Abbonamento">
                        <SubscriptionCell subscription={user.subscription} />
                      </td>

                      <td data-label="Documenti">
                        {user.documents === "complete" ? (
                          <span className="status-badge ok">Completi</span>
                        ) : user.documents === "blocking" ? (
                          <span className="status-badge missing">Bloccante</span>
                        ) : (
                          <span className="status-badge warning">Incompleto</span>
                        )}
                      </td>

                      <td data-label="Azioni" className="td-actions">
                        <button
                          type="button"
                          className="button button-ghost small"
                          onClick={() => openDrawer(user)}
                          aria-label={`Modifica ${user.firstName} ${user.lastName}`}
                        >
                          <Pencil size={13} aria-hidden="true" />
                          Modifica
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Paginazione */}
        <nav className="utenti-pagination" aria-label="Pagine dell'elenco utenti">
          <span className="utenti-pagination-info">
            {matching === 0
              ? "Nessun risultato"
              : `${numberFormat.format(firstRow)}–${numberFormat.format(lastRow)} di ${numberFormat.format(matching)}`}
          </span>
          {pageCount > 1 ? (
            <div className="utenti-pages">
              <button
                type="button"
                className="utenti-page-btn"
                onClick={() => goToPage(filters.page - 1)}
                disabled={filters.page <= 1}
                aria-label="Pagina precedente"
              >
                <ChevronLeft size={16} aria-hidden="true" />
              </button>
              {paginationItems(filters.page, pageCount).map((item, index) =>
                item === null ? (
                  <span key={`gap-${index}`} className="utenti-page-gap" aria-hidden="true">
                    …
                  </span>
                ) : (
                  <button
                    key={item}
                    type="button"
                    className={item === filters.page ? "utenti-page-btn active" : "utenti-page-btn"}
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
                className="utenti-page-btn"
                onClick={() => goToPage(filters.page + 1)}
                disabled={filters.page >= pageCount}
                aria-label="Pagina successiva"
              >
                <ChevronRight size={16} aria-hidden="true" />
              </button>
            </div>
          ) : null}
        </nav>

      </div>

      {/* ── Drawer modifica utente ────────────────────────────────────── */}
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

      {/* ── Modale aggiungi utente ─── */}
      <Modal
        open={showAddModal}
        onCancel={() => setShowAddModal(false)}
        footer={null}
        title={
          <div>
            <Text style={{ fontSize: 11, textTransform: "uppercase", letterSpacing: "0.1em", fontWeight: 700, color: "#f09ca3", display: "block" }}>
              Nuovo account
            </Text>
            <Text style={{ fontSize: 18, fontWeight: 700, color: "white" }}>
              Aggiungi utente
            </Text>
          </div>
        }
        centered
        width={480}
        className="dark-modal"
        style={{
          background:
            "radial-gradient(ellipse at 20% -10%, rgba(223,37,49,0.18), transparent 45%), radial-gradient(ellipse at 80% 110%, rgba(80,10,20,0.15), transparent 40%), linear-gradient(180deg, rgba(22,22,30,0.99), rgba(10,10,16,0.99))",
          border: "1px solid rgba(223,37,49,0.28)",
          boxShadow: "0 0 0 1px rgba(255,255,255,0.06) inset, 0 24px 56px rgba(0,0,0,0.6)"
        }}
        styles={{
          header: {
            background: "transparent",
            borderBottom: "1px solid rgba(255,255,255,0.07)",
            paddingBottom: 16
          },
          body: {
            padding: "16px 24px 24px"
          }
        }}
      >
        <form action={createUserByAdminAction}>
          <Space direction="vertical" size="middle" style={{ width: "100%" }}>
            <Flex gap={12}>
              <div style={{ flex: 1 }}>
                <label className="antd-form-label">Nome</label>
                <Input
                  name="firstName"
                  required
                  autoComplete="off"
                  className="dark-input"
                />
              </div>
              <div style={{ flex: 1 }}>
                <label className="antd-form-label">Cognome</label>
                <Input
                  name="lastName"
                  required
                  autoComplete="off"
                  className="dark-input"
                />
              </div>
            </Flex>
            <div>
              <label className="antd-form-label">Email</label>
              <Input
                name="email"
                type="email"
                required
                autoComplete="off"
                className="dark-input"
              />
            </div>
            <div>
              <label className="antd-form-label">Password</label>
              <Input.Password
                name="password"
                required
                minLength={8}
                className="dark-input"
              />
            </div>
            <CustomSelect
              name="role"
              label="Ruolo"
              options={ROLE_OPTIONS}
              defaultValue={UserRole.SUBSCRIBER}
              required
            />
            <Flex gap={12} style={{ marginTop: 8 }}>
              <Button type="primary" htmlType="submit" style={{ flex: 1 }}>
                Crea account
              </Button>
              <Button
                onClick={() => setShowAddModal(false)}
                style={{ flex: 1 }}
              >
                Annulla
              </Button>
            </Flex>
          </Space>
        </form>
      </Modal>
    </>
  );
}

function SubscriptionCell({ subscription }: { subscription: UserListRow["subscription"] }) {
  if (!subscription) return <span className="td-empty">—</span>;

  const endStr = new Date(subscription.endsAt).toLocaleDateString("it-IT");
  const startStr = new Date(subscription.startsAt).toLocaleDateString("it-IT");
  const active = isSubscriptionActive(subscription);
  // Non ancora iniziato (startsAt nel futuro): NON è scaduto, è programmato →
  // altrimenti si vedrebbe "scaduto" con una data futura.
  const notStarted = !subscription.deactivatedAt && new Date(subscription.startsAt) > new Date();

  return (
    <span className="td-subscription">
      <span className="td-subscription-tier">{tierLabel(subscription.tier)}</span>
      {subscription.deactivatedAt ? (
        <span className="td-subscription-status deactivated">Disattivato</span>
      ) : active ? (
        <span className="td-subscription-date">scade {endStr}</span>
      ) : notStarted ? (
        <span className="td-subscription-status pending">Inizia il {startStr}</span>
      ) : (
        <span className="td-subscription-status expired">Scaduto il {endStr}</span>
      )}
    </span>
  );
}
