import { ArrowRight } from "lucide-react";
import {
  DocumentStatus,
  SubscriptionTier,
  type UserDocument,
  UserRole,
  type WorkoutPlan
} from "@gestionale/db";

import { saveWorkoutPlanAction } from "@/app/actions/dashboard-actions";
import { ButtonLink } from "@/components/ui/button";
import { Section } from "@/components/ui/page";
import { Notice, Status } from "@/components/ui/status";
import {
  CORE_DOCUMENT_TYPES,
  documentTypeLabel,
  getDocumentSlot,
  getMissingDocumentTypes,
  getUploadSlotsForType,
  hasRequiredDocuments
} from "@/lib/documents";
import {
  effectiveEndsAt,
  isEntryPackageActive,
  isSubscriptionActive,
  subscriptionStatus,
  tierLabel
} from "@/lib/subscription";

import { BirthdayCelebration } from "./birthday-celebration";
import { MaskedAccessCode } from "../ui/masked-access-code";
import { UserAvatar } from "../ui/user-avatar";
import { WeeklyPlanForm } from "../ui/weekly-plan-form";

type SubscriberDashboardProps = {
  accessCode: string;
  firstName: string;
  workoutPlan: WorkoutPlan | null;
  subscription: {
    tier: SubscriptionTier;
    startsAt: Date;
    endsAt: Date;
    arrearsSuspendedAt?: Date | null;
  } | null;
  entryPackage: {
    totalEntries: number;
    remainingEntries: number;
    deactivatedAt: Date | null;
  } | null;
  assignedInstructor: {
    firstName: string;
    lastName: string;
    email: string;
  } | null;
  instructorPhotoUrl?: string | null;
  documents: UserDocument[];
  /** True se oggi è il compleanno dell'utente (match mese+giorno, non anno). */
  isBirthdayToday: boolean;
};

export function SubscriberDashboard({
  accessCode,
  firstName,
  workoutPlan,
  subscription,
  entryPackage,
  assignedInstructor,
  instructorPhotoUrl,
  documents,
  isBirthdayToday
}: SubscriberDashboardProps) {
  const subscriptionActive = isSubscriptionActive(subscription);
  const subStatus = subscriptionStatus(subscription);
  // Il pacchetto ingressi dà accesso AL POSTO dell'abbonamento (mutuamente esclusivi).
  const entryActive = isEntryPackageActive(entryPackage);
  const hasAccess = subscriptionActive || entryActive;
  const documentsReady = hasRequiredDocuments(UserRole.SUBSCRIBER, documents);
  const missingDocuments = getMissingDocumentTypes(UserRole.SUBSCRIBER, documents);
  const canEnterGym = hasAccess && documentsReady;

  const pendingTypes = CORE_DOCUMENT_TYPES.filter((type) => {
    const sides = getUploadSlotsForType(type);
    const slots = sides.map((side) => getDocumentSlot(documents, { type, side }));

    if (slots.every((slot) => slot?.status === DocumentStatus.APPROVED)) {
      return false;
    }

    return slots.some((slot) =>
      slot
        ? slot.status === DocumentStatus.UPLOADED ||
          slot.status === DocumentStatus.AI_PROCESSING ||
          slot.status === DocumentStatus.PENDING_ADMIN_REVIEW
        : false
    );
  });

  const blockedByPendingReview =
    pendingTypes.length > 0 &&
    missingDocuments.length > 0 &&
    missingDocuments.every((type) => pendingTypes.includes(type));

  // Empty-state: subscriber senza NESSUN accesso (né abbonamento né pacchetto
  // ingressi). Chi ha un pacchetto ingressi attivo vede la dashboard normale.
  // Saltiamo la dashboard "normale" e spingiamo diretto all'acquisto:
  // nessuna card metrica vuota, niente noise — solo l'azione da fare.
  if (!hasAccess) {
    return (
      <div className="dash-narrow">
        {isBirthdayToday ? <BirthdayCelebration firstName={firstName} /> : null}

        <section className="dash-empty">
          <h2 className="t-title">
            {subStatus === "pending"
              ? "Abbonamento in arrivo"
              : subStatus === "deactivated"
              ? "Abbonamento disattivato"
              : subscription
              ? "Abbonamento scaduto"
              : "Nessun abbonamento attivo"}
          </h2>

          <p className="dash-empty-text">
            {subStatus === "pending" && subscription
              ? `Il tuo abbonamento ${tierLabel(subscription.tier)} parte il ${new Date(
                  subscription.startsAt
                ).toLocaleDateString("it-IT", {
                  day: "2-digit",
                  month: "long",
                  year: "numeric"
                })}. Potrai accedere alla palestra da quel giorno.`
              : subStatus === "deactivated"
              ? "Il tuo abbonamento è stato disattivato. Contatta la reception per riattivarlo."
              : subscription
              ? `Il tuo abbonamento ${tierLabel(subscription.tier)} è scaduto il ${effectiveEndsAt(
                  subscription
                ).toLocaleDateString("it-IT", {
                  day: "2-digit",
                  month: "long",
                  year: "numeric"
                })}. Rinnovalo per tornare ad allenarti.`
              : "Attiva un piano per accedere alla palestra e alle tue schede di allenamento."}
          </p>

          {subStatus === "pending" || subStatus === "deactivated" ? null : (
            <>
              <ButtonLink
                href="/checkout"
                variant="primary"
                size="lg"
                iconRight={<ArrowRight aria-hidden="true" />}
                className="dash-empty-cta"
              >
                {subscription ? "Rinnova ora" : "Scegli il piano"}
              </ButtonLink>

              <p className="dash-empty-note">Da 70€/mese · Nessun rinnovo automatico · Pagamento sicuro</p>
            </>
          )}
        </section>
      </div>
    );
  }

  return (
    <div className="dash-narrow">
      {isBirthdayToday ? <BirthdayCelebration firstName={firstName} /> : null}

      {/* ── Codice d'ingresso: la cosa che serve all'iscritto ─────── */}
      {canEnterGym ? (
        <MaskedAccessCode code={accessCode} />
      ) : (
        <Notice tone="warn">
          <strong>Codice d&apos;ingresso non disponibile.</strong>{" "}
          {!hasAccess
            ? "Viene mostrato solo con abbonamento o pacchetto ingressi attivo."
            : blockedByPendingReview
            ? `Documenti in verifica: ${pendingTypes.map((type) => documentTypeLabel(type)).join(", ")}.`
            : `Mancano ${missingDocuments.map((type) => documentTypeLabel(type)).join(", ")}.`}
        </Notice>
      )}

      <Section title="Il tuo accesso">
        <dl className="ui-facts">
          {entryActive && !subscription && entryPackage ? (
            <>
              <dt>Accesso</dt>
              <dd>
                <Status tone="ok">Pacchetto ingressi attivo</Status>
              </dd>
              <dt>Ingressi rimasti</dt>
              <dd className="t-num">
                {entryPackage.remainingEntries} di {entryPackage.totalEntries}
              </dd>
            </>
          ) : (
            <>
              <dt>Abbonamento</dt>
              <dd>
                {subscription ? (
                  <Status tone={subscriptionActive ? "ok" : "bad"} strong={!subscriptionActive}>
                    {tierLabel(subscription.tier)} {subscriptionActive ? "attivo" : "scaduto"}
                  </Status>
                ) : (
                  <span className="t-subtle">—</span>
                )}
              </dd>
              <dt>Scadenza</dt>
              <dd className="t-num">
                {subscription ? effectiveEndsAt(subscription).toLocaleDateString("it-IT") : "—"}
              </dd>
            </>
          )}
          <dt>Documenti</dt>
          <dd>
            <Status tone={documentsReady ? "ok" : "bad"} strong={!documentsReady}>
              {documentsReady
                ? "Completi"
                : missingDocuments.length === 1
                ? "1 mancante"
                : `${missingDocuments.length} mancanti`}
            </Status>
          </dd>
          <dt>Istruttore</dt>
          <dd>
            {assignedInstructor ? (
              <span className="ui-person">
                <UserAvatar
                  firstName={assignedInstructor.firstName}
                  lastName={assignedInstructor.lastName}
                  profilePhotoUrl={instructorPhotoUrl}
                  size="xs"
                />
                <span className="ui-person-text">
                  {assignedInstructor.firstName} {assignedInstructor.lastName}
                </span>
              </span>
            ) : (
              <span className="t-subtle">Nessun istruttore assegnato</span>
            )}
          </dd>
        </dl>
      </Section>

      <WeeklyPlanForm action={saveWorkoutPlanAction} plan={workoutPlan} />
    </div>
  );
}
