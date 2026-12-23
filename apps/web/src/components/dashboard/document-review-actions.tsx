"use client";

import { ExternalLink } from "lucide-react";
import { useState } from "react";

import {
  approveDocumentAction,
  rejectDocumentAction,
  requestReuploadAction
} from "@/app/actions/dashboard-actions";
import { Button, ButtonLink } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Textarea } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";

type Props = {
  documentId: string;
  previewUrl: string | null;
  /** «Tessera sanitaria — Fronte di Mario Rossi»: titolo delle finestre. */
  subject: string;
};

/**
 * Azioni su un documento in revisione: aprire il file, approvare con un clic,
 * rifiutare o chiedere di rifarlo scrivendo il motivo in una finestra.
 */
export function DocumentReviewActions({ documentId, previewUrl, subject }: Props) {
  const [dialog, setDialog] = useState<"reject" | "reupload" | null>(null);

  return (
    <div className="dash-row-actions">
      {previewUrl ? (
        <ButtonLink
          href={previewUrl}
          external
          target="_blank"
          rel="noreferrer"
          variant="ghost"
          size="sm"
          icon={<ExternalLink aria-hidden="true" />}
        >
          Apri file
        </ButtonLink>
      ) : null}
      <Button size="sm" onClick={() => setDialog("reupload")}>
        Da rifare
      </Button>
      <Button size="sm" variant="danger" onClick={() => setDialog("reject")}>
        Rifiuta
      </Button>
      <form action={approveDocumentAction}>
        <input type="hidden" name="documentId" value={documentId} />
        <SubmitButton size="sm" variant="inverse">
          Approva
        </SubmitButton>
      </form>

      <Dialog
        open={dialog === "reject"}
        onOpenChange={(open) => setDialog(open ? "reject" : null)}
        title="Rifiuta il documento"
        description={subject}
        size="sm"
      >
        <form action={rejectDocumentAction} className="ui-stack">
          <input type="hidden" name="documentId" value={documentId} />
          <Field label="Motivo del rifiuto" hint="Lo legge l'iscritto.">
            <Textarea name="rejectionReason" required minLength={4} maxLength={400} rows={3} autoFocus />
          </Field>
          <div className="ui-form-actions">
            <Button onClick={() => setDialog(null)}>Annulla</Button>
            <SubmitButton variant="danger">Rifiuta documento</SubmitButton>
          </div>
        </form>
      </Dialog>

      <Dialog
        open={dialog === "reupload"}
        onOpenChange={(open) => setDialog(open ? "reupload" : null)}
        title="Chiedi di rifare il documento"
        description={subject}
        size="sm"
      >
        <form action={requestReuploadAction} className="ui-stack">
          <input type="hidden" name="documentId" value={documentId} />
          <Field label="Cosa non va" aside="facoltativo">
            <Textarea
              name="reason"
              placeholder="Immagine sfocata o incompleta"
              minLength={4}
              maxLength={400}
              rows={3}
              autoFocus
            />
          </Field>
          <div className="ui-form-actions">
            <Button onClick={() => setDialog(null)}>Annulla</Button>
            <SubmitButton>Chiedi di rifarlo</SubmitButton>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
