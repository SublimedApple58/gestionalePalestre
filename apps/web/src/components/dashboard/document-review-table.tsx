import { type UserDocument } from "@gestionale/db";

import { EmptyState } from "@/components/ui/status";
import { documentSideLabel, documentTypeLabel } from "@/lib/documents";

import { DashList } from "./dash-list";
import { DocumentReviewActions } from "./document-review-actions";

type ReviewDocumentRow = UserDocument & {
  user: {
    firstName: string;
    lastName: string;
    email: string;
  };
  previewUrl: string | null;
};

type DocumentReviewTableProps = {
  documents: ReviewDocumentRow[];
  /** Nella dashboard: al massimo N righe e il link «Vedi tutti». */
  limit?: number;
  href?: string;
};

/** Documenti che aspettano la validazione dell'admin. */
export function DocumentReviewTable({ documents, limit, href }: DocumentReviewTableProps) {
  const visible = typeof limit === "number" ? documents.slice(0, limit) : documents;

  return (
    <DashList title="Documenti da validare" count={documents.length} limit={limit} href={href}>
      {documents.length === 0 ? (
        <EmptyState>Nessun documento in revisione.</EmptyState>
      ) : (
        <ul className="ui-rows">
          {visible.map((document) => {
            const name = `${document.user.firstName} ${document.user.lastName}`;
            const kind = `${documentTypeLabel(document.type)} — ${documentSideLabel(document.side)}`;
            const extracted = [
              document.extractedTaxCode ? `CF ${document.extractedTaxCode}` : null,
              document.extractedIdentityNumber ? `Documento n. ${document.extractedIdentityNumber}` : null,
              document.aiConfidence ? `Confidenza ${document.aiConfidence.toFixed(2)}` : null
            ].filter(Boolean);

            return (
              <li key={document.id} className="ui-row dash-action-row" data-align="start">
                <div className="ui-row-main">
                  <div className="ui-row-title" data-wrap="true">
                    {kind}
                  </div>
                  <div className="ui-row-sub" data-wrap="true">
                    {name} · {document.user.email}
                  </div>
                  <div className="ui-row-sub" data-wrap="true">
                    {extracted.length > 0 ? extracted.join(" · ") : document.fileName}
                  </div>
                </div>
                <DocumentReviewActions
                  documentId={document.id}
                  previewUrl={document.previewUrl}
                  subject={`${kind} di ${name}`}
                />
              </li>
            );
          })}
        </ul>
      )}
    </DashList>
  );
}
