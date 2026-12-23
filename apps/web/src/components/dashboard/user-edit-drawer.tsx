"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import { Printer } from "lucide-react";
import {
  InstallmentPlanStatus,
  InstallmentStatus,
  PaymentProvider,
  PaymentStatus,
  SubscriptionTier,
  UserRole,
  type Installment,
  type InstallmentPlan,
  type Payment,
  type UserDocument
} from "@gestionale/db";

import {
  type ActionResult,
  assignEntryPackageActionState,
  assignInstructorActionState,
  assignSubscriptionActionState,
  changeSubscriptionStartDateActionState,
  changeUserRoleActionState,
  deactivateSubscriptionActionState,
  deleteUserActionState,
  reactivateSubscriptionActionState,
  removeEntryPackageActionState,
  updateAssociationMembershipActionState
} from "@/app/actions/dashboard-actions";
import { AdminDocumentsTab } from "@/components/dashboard/admin-documents-tab";
import { UserAccessLogList } from "@/components/dashboard/user-access-log-list";
import { UserAuditLogList } from "@/components/dashboard/user-audit-log-list";
import { UserProfileSection } from "@/components/dashboard/user-profile-section";
import { Sk, SkStatus } from "@/components/skeletons/sk";
import { Button, ButtonLink } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { useConfirm } from "@/components/ui/confirm";
import { DatePicker, todayYmd } from "@/components/ui/date-picker";
import { Drawer } from "@/components/ui/dialog";
import { Field, Input } from "@/components/ui/field";
import { Section } from "@/components/ui/page";
import { Combobox, Select } from "@/components/ui/select";
import { EmptyState, Notice, Status, type Tone } from "@/components/ui/status";
import { Tabs } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/toast-provider";
import { Tooltip } from "@/components/ui/tooltip";
import { UserAvatar } from "@/components/ui/user-avatar";
import { associationStatus, type AssociationState } from "@/lib/association";
import { roleLabel } from "@/lib/roles";
import {
  formatEuroCents,
  isEligibleForDoorAccess,
  isEntryPackageActive,
  isSubscriptionActive,
  isSuspendedForArrears,
  subscriptionStatus,
  tierLabel
} from "@/lib/subscription";

export type DrawerUserRow = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: UserRole;
  accessCode: string;
  phoneNumber: string | null;
  address: string | null;
  dateOfBirth: Date | null;
  associationMember: boolean;
  associationExpiresAt: Date | null;
  assignedInstructorId: string | null;
  assignedInstructor: { firstName: string; lastName: string } | null;
  documents: UserDocument[];
  subscription: {
    tier: SubscriptionTier;
    startsAt: Date;
    endsAt: Date;
    deactivatedAt: Date | null;
    autoRenew: boolean;
    endsAtManual: boolean;
    arrearsSuspendedAt: Date | null;
  } | null;
  entryPackage: {
    totalEntries: number;
    remainingEntries: number;
    deactivatedAt: Date | null;
  } | null;
  payments: Payment[];
  installmentPlans: (InstallmentPlan & { installments: Installment[] })[];
  /** Schede di allenamento assegnate all'iscritto (per la stampa dalla reception). */
  workoutAssignmentsReceived: {
    assignedAt: Date;
    template: {
      id: string;
      name: string;
      daysPerWeek: number;
      createdBy: { firstName: string; lastName: string };
    };
  }[];
};

/** Quanto basta per l'intestazione del drawer mentre il dettaglio arriva. */
export type DrawerUserPreview = Pick<DrawerUserRow, "id" | "firstName" | "lastName" | "email" | "role">;

type UserEditDrawerProps = {
  /** Intestazione: disponibile subito, dalla riga della tabella. */
  preview: DrawerUserPreview;
  /** Dettaglio completo; `null` finché il server non l'ha mandato. */
  user: DrawerUserRow | null;
  opened: boolean;
  onClose: () => void;
  instructors: { id: string; firstName: string; lastName: string; email: string }[];
  profilePhotoUrl?: string;
};

type UserDrawerBodyProps = {
  user: DrawerUserRow;
  onClose: () => void;
  instructors: UserEditDrawerProps["instructors"];
};

const ROLE_OPTIONS = [
  { value: UserRole.SUBSCRIBER, label: "Iscritto" },
  { value: UserRole.INSTRUCTOR, label: "Istruttore" },
  { value: UserRole.ADMIN, label: "Admin" }
];

const SUBSCRIPTION_OPTIONS = [
  { value: SubscriptionTier.DAILY, label: "Giornaliero" },
  { value: SubscriptionTier.MONTHLY, label: "Mensile" },
  { value: SubscriptionTier.QUARTERLY, label: "Trimestrale" },
  { value: SubscriptionTier.YEARLY, label: "Annuale" },
  { value: SubscriptionTier.BIENNIAL, label: "Biennale" }
];

const PAYMENT_STATUS: Record<PaymentStatus, { label: string; tone: Tone; strong?: boolean }> = {
  [PaymentStatus.PAID]: { label: "Pagato", tone: "ok" },
  [PaymentStatus.PENDING]: { label: "In attesa", tone: "info" },
  [PaymentStatus.AUTHORIZED]: { label: "Autorizzato", tone: "info" },
  [PaymentStatus.FAILED]: { label: "Fallito", tone: "bad", strong: true },
  [PaymentStatus.CANCELED]: { label: "Annullato", tone: "neutral" },
  [PaymentStatus.REFUNDED]: { label: "Rimborsato", tone: "warn" }
};

const INSTALLMENT_STATUS: Record<InstallmentStatus, { label: string; tone: Tone; strong?: boolean }> = {
  [InstallmentStatus.PAID]: { label: "Pagata", tone: "ok" },
  [InstallmentStatus.SCHEDULED]: { label: "Programmata", tone: "neutral" },
  [InstallmentStatus.FAILED]: { label: "Fallita", tone: "bad", strong: true },
  [InstallmentStatus.REFUNDED]: { label: "Rimborsata", tone: "warn" }
};

const PLAN_STATUS: Record<InstallmentPlanStatus, { label: string; tone: Tone }> = {
  [InstallmentPlanStatus.ACTIVE]: { label: "In corso", tone: "info" },
  [InstallmentPlanStatus.COMPLETED]: { label: "Completato", tone: "ok" },
  [InstallmentPlanStatus.DEFAULTED]: { label: "Insoluto", tone: "bad" },
  [InstallmentPlanStatus.CANCELED]: { label: "Annullato", tone: "neutral" }
};

const day = (date: Date | string) => new Date(date).toLocaleDateString("it-IT");

function providerLabel(provider: PaymentProvider): string {
  switch (provider) {
    case PaymentProvider.REVOLUT:
      return "Revolut";
    case PaymentProvider.KLARNA:
      return "Klarna";
    default:
      return provider;
  }
}

function useActionToast(result: ActionResult) {
  const { addToast } = useToast();
  useEffect(() => {
    if (!result) return;
    addToast(result.message, !result.ok ? "error" : result.warning ? "warning" : "success");
  }, [result, addToast]);
}

function toYmd(date: Date): string {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0")
  ].join("-");
}

function AssociationStatus({ status }: { status: AssociationState }) {
  switch (status.kind) {
    case "expired":
      return (
        <Status tone="bad" strong>
          Associazione scaduta
        </Status>
      );
    case "soon":
      return <Status tone="warn">{`Associazione: scade tra ${status.days} gg`}</Status>;
    case "valid":
      return <Status tone="ok">Associazione valida</Status>;
    default:
      return null;
  }
}

function AssociationSection({ user }: { user: DrawerUserRow }) {
  const [result, action, pending] = useActionState(updateAssociationMembershipActionState, null);
  useActionToast(result);
  const [member, setMember] = useState(user.associationMember);

  const initialExpiry = user.associationExpiresAt ? toYmd(new Date(user.associationExpiresAt)) : todayYmd();
  const status = associationStatus(
    user.associationMember,
    user.associationExpiresAt ? new Date(user.associationExpiresAt) : null
  );

  return (
    <Section size="sm" title="Associazione sportiva" actions={<AssociationStatus status={status} />}>
      <form action={action} className="ui-stack udrawer-form">
        <input type="hidden" name="targetUserId" value={user.id} />
        <input type="hidden" name="associationMember" value={member ? "true" : "false"} />
        <Checkbox checked={member} onCheckedChange={setMember}>
          Iscritto ad associazione
        </Checkbox>
        {member ? (
          <Field
            label="Scadenza iscrizione"
            as="div"
            hint="Quando mancano 14 giorni o meno, l'utente compare nell'avviso della dashboard."
            className="udrawer-reveal"
          >
            <DatePicker name="associationExpiresAt" aria-label="Scadenza iscrizione" defaultValue={initialExpiry} />
          </Field>
        ) : null}
        <div className="ui-form-actions" data-align="start">
          <Button type="submit" loading={pending}>
            Salva iscrizione
          </Button>
        </div>
      </form>
    </Section>
  );
}

function SubscriptionFacts({ user }: { user: DrawerUserRow }) {
  const sub = user.subscription;
  const hasPackage = isEntryPackageActive(user.entryPackage) && user.entryPackage;

  if (!sub && !hasPackage) {
    return <EmptyState layout="inline">Nessun abbonamento attivo.</EmptyState>;
  }

  const subStatus = sub ? subscriptionStatus(sub) : null;
  const suspended = sub ? isSuspendedForArrears(sub) : false;

  return (
    <>
      <dl className="ui-facts" data-flush="true">
        {sub ? (
          <>
            <dt>Stato</dt>
            <dd>
              {subStatus === "deactivated" ? (
                <Status tone="warn">Disattivato{sub.deactivatedAt ? ` il ${day(sub.deactivatedAt)}` : ""}</Status>
              ) : subStatus === "active" ? (
                <Status tone="ok">{tierLabel(sub.tier)} attivo</Status>
              ) : subStatus === "pending" ? (
                <Status tone="info">
                  {tierLabel(sub.tier)} programmato, inizia il {day(sub.startsAt)}
                </Status>
              ) : suspended ? (
                <Status tone="bad" strong>
                  {tierLabel(sub.tier)} sospeso
                </Status>
              ) : (
                <Status tone="bad" strong>
                  {tierLabel(sub.tier)} scaduto il {day(sub.endsAt)}
                </Status>
              )}
            </dd>
            <dt>Periodo</dt>
            <dd className="udrawer-period">
              <span className="t-num">
                {day(sub.startsAt)} → {day(sub.endsAt)}
              </span>
              {sub.endsAtManual ? (
                <Tooltip label="Scadenza impostata a mano dalla reception: nessun ricalcolo automatico la modifica.">
                  <span className="udrawer-manual" tabIndex={0}>
                    Scadenza personalizzata
                  </span>
                </Tooltip>
              ) : null}
            </dd>
          </>
        ) : null}
        {hasPackage ? (
          <>
            <dt>Pacchetto ingressi</dt>
            <dd className="t-num">
              {hasPackage.remainingEntries} di {hasPackage.totalEntries} rimasti
            </dd>
          </>
        ) : null}
      </dl>
      {sub && suspended && sub.arrearsSuspendedAt ? (
        <Notice tone="warn" className="udrawer-notice">
          <strong>Accesso sospeso per rata insoluta</strong> dal {day(sub.arrearsSuspendedAt)}. La scadenza reale (
          {day(sub.endsAt)}) resta salva e torna valida appena la rata viene pagata.
        </Notice>
      ) : null}
    </>
  );
}

function UserDrawerBody({ user, onClose, instructors }: UserDrawerBodyProps) {
  const { addToast } = useToast();
  const confirm = useConfirm();
  const [, startDelete] = useTransition();

  const [roleResult, roleAction, rolePending] = useActionState(changeUserRoleActionState, null);
  const [instrResult, instrAction, instrPending] = useActionState(assignInstructorActionState, null);
  const [subResult, subAction, subPending] = useActionState(assignSubscriptionActionState, null);
  const [deleteResult, deleteAction, deletePending] = useActionState(deleteUserActionState, null);
  const [deactivateResult, deactivateAction, deactivatePending] = useActionState(
    deactivateSubscriptionActionState,
    null
  );
  const [reactivateResult, reactivateAction, reactivatePending] = useActionState(
    reactivateSubscriptionActionState,
    null
  );
  const [startDateResult, startDateAction, startDatePending] = useActionState(
    changeSubscriptionStartDateActionState,
    null
  );
  const [entryAssignResult, entryAssignAction, entryAssignPending] = useActionState(
    assignEntryPackageActionState,
    null
  );
  const [entryRemoveResult, entryRemoveAction, entryRemovePending] = useActionState(
    removeEntryPackageActionState,
    null
  );

  useActionToast(roleResult);
  useActionToast(instrResult);
  useActionToast(subResult);
  useActionToast(deactivateResult);
  useActionToast(reactivateResult);
  useActionToast(startDateResult);
  useActionToast(entryAssignResult);
  useActionToast(entryRemoveResult);

  useEffect(() => {
    if (!deleteResult) return;
    if (deleteResult.ok) {
      addToast(deleteResult.message, "success");
      onClose();
    } else {
      addToast(deleteResult.message, "error");
    }
  }, [deleteResult, addToast, onClose]);

  const askDelete = async () => {
    const ok = await confirm({
      title: `Eliminare ${user.firstName} ${user.lastName}?`,
      description: "L'utente viene eliminato definitivamente, con i suoi dati. Non si può annullare.",
      confirmLabel: "Elimina utente",
      tone: "danger"
    });
    if (!ok) return;
    const formData = new FormData();
    formData.set("targetUserId", user.id);
    startDelete(() => deleteAction(formData));
  };

  const instructorOptions = instructors.map((i) => ({
    value: i.id,
    label: `${i.firstName} ${i.lastName}`,
    details: i.email
  }));

  const isSubscriber = user.role === UserRole.SUBSCRIBER;
  const packageActive = isEntryPackageActive(user.entryPackage);

  const tabItems = [
    {
      value: "dettagli",
      label: "Dettagli",
      content: (
        <>
          <UserProfileSection user={user} />

          <Section size="sm" title="Ruolo">
            <form action={roleAction} className="ui-inline-form">
              <input type="hidden" name="targetUserId" value={user.id} />
              <Select name="role" aria-label="Ruolo" options={ROLE_OPTIONS} defaultValue={user.role} />
              <Button type="submit" loading={rolePending}>
                Salva ruolo
              </Button>
            </form>
          </Section>

          {isSubscriber && instructors.length > 0 ? (
            <Section size="sm" title="Istruttore assegnato">
              <form action={instrAction} className="ui-inline-form">
                <input type="hidden" name="subscriberId" value={user.id} />
                <Combobox
                  name="instructorId"
                  aria-label="Istruttore"
                  options={instructorOptions}
                  defaultValue={user.assignedInstructorId ?? undefined}
                  placeholder="Scegli un istruttore"
                  searchPlaceholder="Cerca istruttore"
                />
                <Button type="submit" loading={instrPending}>
                  Assegna
                </Button>
              </form>
            </Section>
          ) : null}

          <AssociationSection user={user} />

          <Section size="sm" title="Elimina utente" note="Toglie l'account e tutti i suoi dati. Non si può annullare.">
            <Button variant="danger" onClick={askDelete} loading={deletePending}>
              Elimina utente
            </Button>
          </Section>
        </>
      )
    },
    {
      value: "abbonamento",
      label: "Abbonamento",
      content: (
        <>
          <Section size="sm" title="Stato attuale">
            <SubscriptionFacts user={user} />
          </Section>

          {user.subscription ? (
            <Section
              size="sm"
              title="Gestione abbonamento"
              note="Senza scadenza, viene ricalcolata dal piano (una scadenza personalizzata resta com'è)."
              actions={
                user.subscription.deactivatedAt ? (
                  <form action={reactivateAction}>
                    <input type="hidden" name="targetUserId" value={user.id} />
                    <Button type="submit" variant="inverse" size="sm" loading={reactivatePending}>
                      Riattiva abbonamento
                    </Button>
                  </form>
                ) : (
                  <form action={deactivateAction}>
                    <input type="hidden" name="targetUserId" value={user.id} />
                    <Button type="submit" variant="danger" size="sm" loading={deactivatePending}>
                      Disattiva abbonamento
                    </Button>
                  </form>
                )
              }
            >
              <form action={startDateAction} className="ui-stack udrawer-form">
                <input type="hidden" name="targetUserId" value={user.id} />
                <div className="ui-grid udrawer-grid" data-cols="2">
                  <Field label="Nuovo inizio" as="div">
                    <DatePicker name="startsAt" aria-label="Nuova data di inizio" defaultValue={todayYmd()} />
                  </Field>
                  <Field label="Scadenza" aside="facoltativa" as="div">
                    <DatePicker name="endsAt" aria-label="Data di scadenza" clearable />
                  </Field>
                </div>
                <div className="ui-form-actions" data-align="start">
                  <Button type="submit" loading={startDatePending}>
                    Aggiorna date
                  </Button>
                </div>
              </form>
            </Section>
          ) : null}

          <Section
            size="sm"
            title="Assegna abbonamento"
            note={isSubscriber ? undefined : "Solo gli iscritti possono avere un abbonamento."}
          >
            <form action={subAction} className="ui-stack udrawer-form">
              <input type="hidden" name="targetUserId" value={user.id} />
              <div className="ui-grid udrawer-grid" data-cols="2">
                <Field label="Piano" as="div">
                  <Select
                    name="tier"
                    aria-label="Piano"
                    options={SUBSCRIPTION_OPTIONS}
                    defaultValue={user.subscription?.tier ?? SubscriptionTier.MONTHLY}
                    disabled={!isSubscriber}
                  />
                </Field>
                <Field label="Inizio" as="div">
                  <DatePicker
                    name="startsAt"
                    aria-label="Data di inizio"
                    defaultValue={todayYmd()}
                    disabled={!isSubscriber}
                  />
                </Field>
              </div>
              <div className="ui-form-actions" data-align="start">
                <Button type="submit" loading={subPending} disabled={!isSubscriber}>
                  Aggiorna abbonamento
                </Button>
              </div>
            </form>
          </Section>

          <Section
            size="sm"
            title="Pacchetto ingressi"
            note="Per chi non ha l'abbonamento: ingressi a consumo. A zero il codice si disabilita."
            actions={
              isSubscriber && !isEligibleForDoorAccess(user.subscription) && packageActive ? (
                <form action={entryRemoveAction}>
                  <input type="hidden" name="targetUserId" value={user.id} />
                  <Button type="submit" variant="danger" size="sm" loading={entryRemovePending}>
                    Rimuovi pacchetto
                  </Button>
                </form>
              ) : undefined
            }
          >
            {!isSubscriber ? (
              <EmptyState layout="inline">Solo gli iscritti possono avere un pacchetto ingressi.</EmptyState>
            ) : isEligibleForDoorAccess(user.subscription) ? (
              <Notice tone="warn">
                Questo utente ha un abbonamento attivo. Rimuovilo prima di assegnare un pacchetto ingressi.
              </Notice>
            ) : (
              <form action={entryAssignAction} className="ui-inline-form">
                <input type="hidden" name="targetUserId" value={user.id} />
                <Input
                  name="totalEntries"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={500}
                  aria-label="Numero di ingressi"
                  placeholder="10"
                  suffix="ingressi"
                  defaultValue={user.entryPackage?.totalEntries ?? 10}
                  required
                />
                <Button type="submit" loading={entryAssignPending}>
                  {packageActive ? "Riassegna pacchetto" : "Assegna pacchetto"}
                </Button>
              </form>
            )}
          </Section>
        </>
      )
    },
    {
      value: "pagamenti",
      label: "Pagamenti",
      content: (
        <>
          <Section size="sm" title="Storico pagamenti">
            {user.payments.length === 0 ? (
              <EmptyState layout="inline">Nessun pagamento registrato per questo utente.</EmptyState>
            ) : (
              <ul className="ui-rows" data-flush="true">
                {user.payments.map((p) => {
                  const status = PAYMENT_STATUS[p.status];
                  return (
                    <li key={p.id} className="ui-row">
                      <div className="ui-row-main">
                        <div className="ui-row-title t-num">{formatEuroCents(p.amountCents)}</div>
                        <div className="ui-row-sub">
                          {providerLabel(p.provider)} · {tierLabel(p.tier)}
                        </div>
                      </div>
                      <div className="ui-row-aside udrawer-pay-aside">
                        {status ? (
                          <Status tone={status.tone} strong={status.strong}>
                            {status.label}
                          </Status>
                        ) : (
                          <Status>{p.status}</Status>
                        )}
                        <span>{day(p.paidAt ?? p.createdAt)}</span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Section>

          {user.installmentPlans.map((plan) => {
            const paid = plan.installments.filter((i) => i.status === InstallmentStatus.PAID).length;
            const planStatus = PLAN_STATUS[plan.status];
            return (
              <Section
                key={plan.id}
                size="sm"
                title={`${plan.installmentsCount} rate da ${formatEuroCents(plan.installmentAmountCents)}`}
                note={`${paid} di ${plan.installmentsCount} pagate · totale ${formatEuroCents(plan.totalAmountCents)}`}
                actions={planStatus ? <Status tone={planStatus.tone}>{planStatus.label}</Status> : <Status>{plan.status}</Status>}
              >
                <ul className="ui-rows udrawer-installments" data-flush="true">
                  {plan.installments.map((inst) => {
                    const status = INSTALLMENT_STATUS[inst.status];
                    return (
                      <li key={inst.id} className="ui-row">
                        <span className="udrawer-installment-n t-num">{inst.sequenceNumber}</span>
                        <span className="ui-row-main t-num">{day(inst.dueAt)}</span>
                        <span className="t-num">{formatEuroCents(inst.amountCents)}</span>
                        <span className="udrawer-installment-status">
                          {status ? (
                            <Status tone={status.tone} strong={status.strong}>
                              {status.label}
                            </Status>
                          ) : (
                            <Status>{inst.status}</Status>
                          )}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </Section>
            );
          })}
        </>
      )
    },
    {
      value: "documenti",
      label: "Documenti",
      content: <AdminDocumentsTab userId={user.id} documents={user.documents} />
    },
    {
      value: "schede",
      label: "Schede",
      content: (
        <Section size="sm" title="Schede di allenamento">
          {user.workoutAssignmentsReceived.length === 0 ? (
            <EmptyState layout="inline">Nessuna scheda assegnata a questo utente.</EmptyState>
          ) : (
            <ul className="ui-rows" data-flush="true">
              {user.workoutAssignmentsReceived.map(({ template, assignedAt }) => (
                <li key={template.id} className="ui-row">
                  <div className="ui-row-main">
                    <div className="ui-row-title">{template.name}</div>
                    <div className="ui-row-sub" data-wrap="true">
                      {template.daysPerWeek === 1
                        ? "1 giorno a settimana"
                        : `${template.daysPerWeek} giorni a settimana`}
                      {" · "}
                      {template.createdBy.firstName} {template.createdBy.lastName}
                      {" · assegnata il "}
                      {day(assignedAt)}
                    </div>
                  </div>
                  {/* Vista A4 con le foto degli esercizi, in una nuova scheda del browser. */}
                  <ButtonLink
                    href={`/schede/${template.id}/stampa?utente=${user.id}`}
                    external
                    target="_blank"
                    rel="noopener"
                    size="sm"
                    icon={<Printer aria-hidden="true" />}
                  >
                    Stampa
                  </ButtonLink>
                </li>
              ))}
            </ul>
          )}
        </Section>
      )
    },
    {
      value: "accessi",
      label: "Accessi",
      content: <UserAccessLogList userId={user.id} />
    },
    {
      value: "cronologia",
      label: "Cronologia",
      content: <UserAuditLogList userId={user.id} />
    }
  ];

  return (
    <>
      <div className="udrawer-summary">
        {user.subscription ? (
          isSubscriptionActive(user.subscription) ? (
            <Status tone="ok">Abbonamento attivo</Status>
          ) : (
            <Status>Abbonamento non attivo</Status>
          )
        ) : (
          <Status>Nessun abbonamento</Status>
        )}
        <AssociationStatus
          status={associationStatus(
            user.associationMember,
            user.associationExpiresAt ? new Date(user.associationExpiresAt) : null
          )}
        />
        <span className="udrawer-summary-fact">
          Codice <strong className="t-num">{user.accessCode}</strong>
        </span>
        {user.phoneNumber ? (
          <a className="udrawer-summary-fact" href={`tel:${user.phoneNumber.replace(/\s+/g, "")}`}>
            Tel <strong className="t-num">{user.phoneNumber}</strong>
          </a>
        ) : null}
      </div>

      <Tabs
        label="Sezioni della scheda utente"
        items={tabItems}
        defaultValue="dettagli"
        keepMounted
        className="udrawer-tabs"
      />
    </>
  );
}

/**
 * Drawer di modifica utente. Si apre subito con l'intestazione presa dalla
 * riga della tabella; il corpo (abbonamento, pagamenti, documenti, schede)
 * compare quando arriva il dettaglio di quell'utente.
 */
export function UserEditDrawer({ preview, user, opened, onClose, instructors, profilePhotoUrl }: UserEditDrawerProps) {
  const head = user ?? preview;

  return (
    <Drawer
      open={opened}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      label={`Scheda di ${head.firstName} ${head.lastName}`}
      size="lg"
      header={
        <div className="ui-person udrawer-head">
          <UserAvatar
            firstName={head.firstName}
            lastName={head.lastName}
            profilePhotoUrl={profilePhotoUrl}
            size="md"
          />
          <div className="ui-person-text">
            <div className="ui-drawer-title t-truncate">
              {head.firstName} {head.lastName}
            </div>
            <div className="ui-person-sub">
              {roleLabel(head.role)} · {head.email}
            </div>
          </div>
        </div>
      }
    >
      {user ? (
        <UserDrawerBody
          // Rimonta il corpo quando arriva (o cambia) l'utente: gli stati
          // inizializzati dai suoi dati partono da quelli giusti.
          key={user.id}
          user={user}
          onClose={onClose}
          instructors={instructors}
        />
      ) : (
        <UserDrawerSkeleton />
      )}
    </Drawer>
  );
}

/** Corpo del drawer mentre il dettaglio arriva: riepilogo, schede, due sezioni. */
function UserDrawerSkeleton() {
  return (
    <div className="sk-page" aria-busy="true">
      <SkStatus />
      <div className="udrawer-summary">
        <Sk w={132} h={14} />
        <Sk w={104} h={14} />
        <Sk w={96} h={14} />
      </div>
      <div className="udrawer-sk-tabs">
        {[58, 86, 76, 78, 50, 54, 82].map((w, i) => (
          <Sk key={i} w={w} h={14} />
        ))}
      </div>
      <div className="udrawer-sk-body">
        <Sk w={96} h={16} />
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="udrawer-sk-row">
            <Sk w={110} h={13} />
            <Sk w={i % 2 === 0 ? 180 : 130} h={13} />
          </div>
        ))}
        <Sk w={64} h={16} style={{ marginTop: 24 }} />
        <Sk h={36} r={8} />
      </div>
    </div>
  );
}
