import { Check, ExternalLink } from "lucide-react";

import { approveDocumentAction } from "@/app/actions/dashboard-actions";
import { Button, ButtonLink } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { Section } from "@/components/ui/page";
import { SubmitButton } from "@/components/ui/submit-button";
import { UserAvatar } from "@/components/ui/user-avatar";

export type CertReviewRow = {
  documentId: string;
  userId: string;
  firstName: string;
  lastName: string;
  uploadedAt: Date;
  medicalCertificateExpiresAt: Date | null;
  previewUrl: string | null;
  photoUrl: string | null;
};

/** Quanti iscritti mostrare nel riquadro prima del "e altri N". */
const HERO_LIMIT = 4;

/** Scadenze salvate a mezzanotte UTC → "YYYY-MM-DD" per il campo data. */
function toYmd(date: Date | null): string {
  return date ? new Date(date).toISOString().slice(0, 10) : "";
}

/**
 * In CIMA alla dashboard admin quando ci sono certificati medici (ri)caricati
 * dagli iscritti e non ancora controllati. Se non c'è nulla non compare.
 *
 * Per ogni iscritto: foto, nome, data di caricamento, scadenza, «Apri»
 * (anteprima firmata) e «Controllato» (riusa `approveDocumentAction`: stampa
 * reviewedAt mantenendo lo stato APPROVED). Nello stesso gesto si salva la
 * data di scadenza letta sul certificato (precompilata se già nota; vuota =
 * resta quella attuale): è quella che alimenta «Certificati in scadenza».
 */
export function CertificateReviewHero({
  items,
  total
}: {
  items: CertReviewRow[];
  /** Totale reale da controllare (può superare la lista, cap-ata per il render). */
  total?: number;
}) {
  if (items.length === 0) return null;

  const count = typeof total === "number" && total >= items.length ? total : items.length;
  const visible = items.slice(0, HERO_LIMIT);
  const extra = count - visible.length;

  return (
    <Section
      title="Certificati medici da controllare"
      count={count}
      countTone="bad"
      note="Caricati o aggiornati dagli iscritti: apri il file, controlla la scadenza e conferma."
      className="dash-review"
    >
      <ul className="ui-rows">
        {visible.map((c) => (
          <li key={c.documentId} className="ui-row dash-action-row">
            <div className="ui-person ui-row-main">
              <UserAvatar firstName={c.firstName} lastName={c.lastName} profilePhotoUrl={c.photoUrl} size="sm" />
              <div className="ui-person-text">
                <div className="ui-person-name">
                  {c.firstName} {c.lastName}
                </div>
                <div className="ui-person-sub">
                  Caricato il {new Date(c.uploadedAt).toLocaleDateString("it-IT")}
                  {c.medicalCertificateExpiresAt
                    ? ` · scade il ${new Date(c.medicalCertificateExpiresAt).toLocaleDateString("it-IT")}`
                    : " · senza scadenza"}
                </div>
              </div>
            </div>

            <div className="dash-row-actions">
              {c.previewUrl ? (
                <ButtonLink
                  href={c.previewUrl}
                  external
                  target="_blank"
                  rel="noopener noreferrer"
                  variant="ghost"
                  size="sm"
                  icon={<ExternalLink aria-hidden="true" />}
                >
                  Apri
                </ButtonLink>
              ) : (
                <Button variant="ghost" size="sm" icon={<ExternalLink aria-hidden="true" />} disabled>
                  Apri
                </Button>
              )}
              <form action={approveDocumentAction} className="dash-review-form">
                <input type="hidden" name="documentId" value={c.documentId} />
                <DatePicker
                  name="medicalCertificateExpiresAt"
                  size="sm"
                  className="dash-review-date"
                  placeholder="Scadenza"
                  defaultValue={toYmd(c.medicalCertificateExpiresAt)}
                  aria-label={`Scadenza del certificato di ${c.firstName} ${c.lastName}`}
                  clearable
                />
                <SubmitButton variant="inverse" size="sm" icon={<Check aria-hidden="true" />}>
                  Controllato
                </SubmitButton>
              </form>
            </div>
          </li>
        ))}
      </ul>

      {extra > 0 && (
        <p className="ui-section-foot">
          e altri {extra} {extra === 1 ? "iscritto" : "iscritti"} in attesa di controllo
        </p>
      )}
    </Section>
  );
}
