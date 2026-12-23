import { type InstallmentStatus, type UserDocument } from "@gestionale/db";

import { ArrowLink, Section } from "@/components/ui/page";
import { EmptyState } from "@/components/ui/status";

import { AccessLogList, type AccessLogRow } from "./access-log-list";
import { AssociationExpiringSection, type ExpiringAssociationRow } from "./association-expiring-section";
import { BirthdayBanner } from "./birthday-banner";
import { CertificateExpiringSection, type ExpiringCertificateRow } from "./certificate-expiring-section";
import { CertificateReviewHero, type CertReviewRow } from "./certificate-review-hero";
import { DocumentReviewTable } from "./document-review-table";
import { LowActivitySection, type LowActivityRow } from "./low-activity-section";
import { OverdueInstallmentsSection } from "./overdue-installments-section";
import { RefreshAccessLogsButton } from "./refresh-access-logs-button";
import { MaskedAccessCode } from "../ui/masked-access-code";

/** Quanti elementi mostrare in anteprima nella home (il resto in "Vedi tutti"). */
const HOME_PREVIEW = 3;
/** Ultimi ingressi nella colonna di destra. */
const ACCESS_PREVIEW = 6;

export type OverdueInstallmentRow = {
  id: string;
  sequenceNumber: number;
  dueAt: Date;
  amountCents: number;
  status: InstallmentStatus;
  failureReason: string | null;
  plan: {
    id: string;
    installmentsCount: number;
    user: {
      id: string;
      firstName: string;
      lastName: string;
      email: string;
    };
  };
};

type AdminDashboardProps = {
  currentUser: {
    id: string;
    accessCode: string;
  };
  accessLogs: AccessLogRow[];
  reviewDocuments: Array<
    UserDocument & {
      user: {
        id: string;
        firstName: string;
        lastName: string;
        email: string;
      };
      previewUrl: string | null;
    }
  >;
  profilePhotoUrls?: Record<string, string>;
  overdueInstallments?: OverdueInstallmentRow[];
  expiringAssociations?: ExpiringAssociationRow[];
  expiringCertificates?: ExpiringCertificateRow[];
  certsToReview?: CertReviewRow[];
  certsToReviewTotal?: number;
  lowActivitySubscribers?: LowActivityRow[];
};

/**
 * Dashboard dell'admin. A sinistra ciò che chiede un'azione, in ordine
 * d'urgenza; a destra il codice personale, i compleanni e gli ultimi ingressi.
 */
export function AdminDashboard({
  currentUser,
  accessLogs,
  reviewDocuments,
  profilePhotoUrls = {},
  overdueInstallments = [],
  expiringAssociations = [],
  expiringCertificates = [],
  certsToReview = [],
  certsToReviewTotal,
  lowActivitySubscribers = []
}: AdminDashboardProps) {
  const nothingToDo =
    certsToReview.length === 0 &&
    overdueInstallments.length === 0 &&
    reviewDocuments.length === 0 &&
    expiringAssociations.length === 0 &&
    expiringCertificates.length === 0 &&
    lowActivitySubscribers.length === 0;

  return (
    <div className="dash-layout">
      <div className="dash-main">
        <CertificateReviewHero items={certsToReview} total={certsToReviewTotal} />

        {overdueInstallments.length > 0 && (
          <OverdueInstallmentsSection installments={overdueInstallments} limit={HOME_PREVIEW} href="/rate" />
        )}

        {reviewDocuments.length > 0 && (
          <DocumentReviewTable documents={reviewDocuments} limit={HOME_PREVIEW} href="/documenti" />
        )}

        {expiringAssociations.length > 0 && (
          <AssociationExpiringSection items={expiringAssociations} limit={HOME_PREVIEW} href="/associazioni" />
        )}

        {expiringCertificates.length > 0 && (
          <CertificateExpiringSection items={expiringCertificates} limit={HOME_PREVIEW} href="/certificati" />
        )}

        {lowActivitySubscribers.length > 0 && (
          <LowActivitySection items={lowActivitySubscribers} days={15} />
        )}

        {nothingToDo ? (
          <EmptyState title="Tutto in ordine">Nessuna scadenza, rata o documento in sospeso.</EmptyState>
        ) : null}
      </div>

      <aside className="dash-aside">
        <MaskedAccessCode code={currentUser.accessCode} title="Il tuo codice" />

        <BirthdayBanner />

        <Section
          title="Ultimi ingressi"
          actions={
            <>
              <RefreshAccessLogsButton />
              <ArrowLink href="/accessi">Tutti</ArrowLink>
            </>
          }
        >
          {accessLogs.length === 0 ? (
            <EmptyState layout="inline">Nessun ingresso registrato.</EmptyState>
          ) : (
            <AccessLogList logs={accessLogs} profilePhotoUrls={profilePhotoUrls} limit={ACCESS_PREVIEW} compact />
          )}
        </Section>
      </aside>
    </div>
  );
}
