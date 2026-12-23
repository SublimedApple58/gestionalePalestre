"use client";

import { ExternalLink, Trash2, Upload } from "lucide-react";
import { useActionState, useEffect, useRef, useState } from "react";
import {
  DocumentSide,
  DocumentStatus,
  DocumentType,
  type UserDocument
} from "@gestionale/db";

import { updateMedicalCertificateExpiryActionState } from "@/app/actions/dashboard-actions";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm";
import { DatePicker, todayYmd } from "@/components/ui/date-picker";
import { IconButton } from "@/components/ui/icon-button";
import { Section } from "@/components/ui/page";
import { Status } from "@/components/ui/status";
import { useToast } from "@/components/ui/toast-provider";
import { daysUntil } from "@/lib/association";
import { MEDICAL_CERT_EXPIRY_THRESHOLD_DAYS } from "@/lib/medical-certificate";

function toYmd(date: Date): string {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0")
  ].join("-");
}

function MedicalCertExpiryBadge({ expiresAt }: { expiresAt: Date | null }) {
  if (!expiresAt) return <Status>Scadenza da impostare</Status>;
  const days = daysUntil(new Date(expiresAt));
  if (days < 0) {
    return (
      <Status tone="bad" strong>
        Certificato scaduto
      </Status>
    );
  }
  if (days <= MEDICAL_CERT_EXPIRY_THRESHOLD_DAYS) return <Status tone="warn">{`Scade tra ${days} gg`}</Status>;
  return <Status tone="ok">Valido</Status>;
}

/**
 * Editor della scadenza del certificato medico, mostrato sotto la voce del
 * certificato nel tab Documenti. Scrive sul documento tramite la server action
 * e aggiorna il badge in modo ottimistico dopo il salvataggio.
 */
function MedicalCertExpiryEditor({ userId, doc }: { userId: string; doc: UserDocument }) {
  const { addToast } = useToast();
  const [result, action, pending] = useActionState(updateMedicalCertificateExpiryActionState, null);
  const [expiry, setExpiry] = useState<Date | null>(
    doc.medicalCertificateExpiresAt ? new Date(doc.medicalCertificateExpiresAt) : null
  );

  useEffect(() => {
    if (result) addToast(result.message, result.ok ? "success" : "error");
  }, [result, addToast]);

  return (
    <form
      action={action}
      onSubmit={(e) => {
        // Aggiorna il badge in modo ottimistico dalla data appena scelta:
        // la scrittura va quasi sempre a buon fine (il certificato esiste e la
        // data è validata dal calendario). In caso di errore il toast avvisa.
        const value = new FormData(e.currentTarget).get("medicalCertificateExpiresAt");
        if (typeof value === "string" && value.trim()) setExpiry(new Date(value));
      }}
      className="udrawer-expiry"
    >
      <input type="hidden" name="targetUserId" value={userId} />
      <span className="udrawer-expiry-label">Scadenza</span>
      <DatePicker
        name="medicalCertificateExpiresAt"
        aria-label="Scadenza certificato"
        size="sm"
        className="udrawer-expiry-date"
        defaultValue={expiry ? toYmd(new Date(expiry)) : todayYmd()}
      />
      <Button type="submit" size="sm" loading={pending}>
        Salva scadenza
      </Button>
      <MedicalCertExpiryBadge expiresAt={expiry} />
    </form>
  );
}

const SLOTS: { type: DocumentType; side: DocumentSide; label: string }[] = [
  { type: DocumentType.TAX_CODE, side: DocumentSide.FRONT, label: "Tessera sanitaria · Fronte" },
  { type: DocumentType.TAX_CODE, side: DocumentSide.BACK, label: "Tessera sanitaria · Retro" },
  { type: DocumentType.IDENTITY_DOCUMENT, side: DocumentSide.FRONT, label: "Documento d'identità · Fronte" },
  { type: DocumentType.IDENTITY_DOCUMENT, side: DocumentSide.BACK, label: "Documento d'identità · Retro" },
  { type: DocumentType.MEDICAL_CERTIFICATE, side: DocumentSide.SINGLE, label: "Certificato medico" }
];

function DocumentStatusLabel({ status }: { status: DocumentStatus | undefined }) {
  if (!status) return <Status>Non caricato</Status>;
  switch (status) {
    case DocumentStatus.APPROVED:
      return <Status tone="ok">Approvato</Status>;
    case DocumentStatus.PENDING_ADMIN_REVIEW:
      return <Status tone="warn">In revisione</Status>;
    case DocumentStatus.AI_PROCESSING:
      return <Status tone="warn">In elaborazione</Status>;
    case DocumentStatus.UPLOADED:
      return <Status tone="info">Caricato</Status>;
    case DocumentStatus.REJECTED:
      return (
        <Status tone="bad" strong>
          Rifiutato
        </Status>
      );
    case DocumentStatus.NEEDS_REUPLOAD:
      return <Status tone="warn">Da ricaricare</Status>;
    default:
      return <Status>{status}</Status>;
  }
}

async function sha256Hex(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();
  const digest = await crypto.subtle.digest("SHA-256", buffer);
  return Array.from(new Uint8Array(digest))
    .map((value) => value.toString(16).padStart(2, "0"))
    .join("");
}

export function AdminDocumentsTab({
  userId,
  documents
}: {
  userId: string;
  documents: UserDocument[];
}) {
  const { addToast } = useToast();
  const confirm = useConfirm();
  const [docs, setDocs] = useState<UserDocument[]>(documents);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const fileInputs = useRef<Record<string, HTMLInputElement | null>>({});

  const slotKey = (type: DocumentType, side: DocumentSide) => `${type}-${side}`;
  const findDoc = (type: DocumentType, side: DocumentSide) =>
    docs.find((d) => d.type === type && d.side === side);

  async function openDoc(id: string) {
    try {
      const res = await fetch(`/api/documents/view?documentId=${id}`);
      if (!res.ok) throw new Error();
      const { url } = (await res.json()) as { url: string };
      window.open(url, "_blank", "noreferrer");
    } catch {
      addToast("Impossibile aprire il documento.", "error");
    }
  }

  async function replace(slot: (typeof SLOTS)[number], file: File) {
    const key = slotKey(slot.type, slot.side);
    setBusyKey(key);
    try {
      const presignRes = await fetch("/api/documents/admin/presign", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          targetUserId: userId,
          type: slot.type,
          side: slot.side,
          fileName: file.name,
          contentType: file.type,
          sizeBytes: file.size
        })
      });
      if (!presignRes.ok) throw new Error("presign");
      const { uploadUrl, storageKey } = (await presignRes.json()) as {
        uploadUrl: string;
        storageKey: string;
      };

      const put = await fetch(uploadUrl, {
        method: "PUT",
        body: file,
        headers: { "Content-Type": file.type }
      });
      if (!put.ok) throw new Error("upload");

      const sha256 = await sha256Hex(file);

      const commitRes = await fetch("/api/documents/admin/commit", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          targetUserId: userId,
          type: slot.type,
          side: slot.side,
          storageKey,
          fileName: file.name,
          contentType: file.type,
          sizeBytes: file.size,
          sha256
        })
      });
      if (!commitRes.ok) throw new Error("commit");
      const data = (await commitRes.json()) as { id: string; status: DocumentStatus };

      setDocs((prev) => {
        const others = prev.filter((d) => !(d.type === slot.type && d.side === slot.side));
        const base = findDoc(slot.type, slot.side);
        const updated = {
          ...(base ?? ({} as UserDocument)),
          id: data.id,
          userId,
          type: slot.type,
          side: slot.side,
          status: data.status ?? DocumentStatus.APPROVED,
          storageKey,
          fileName: file.name
        } as UserDocument;
        return [...others, updated];
      });
      addToast("Documento caricato.", "success");
    } catch {
      addToast("Errore durante il caricamento.", "error");
    } finally {
      setBusyKey(null);
    }
  }

  async function remove(doc: UserDocument) {
    const ok = await confirm({
      title: "Rimuovere questo documento?",
      description: "Il file viene eliminato definitivamente.",
      confirmLabel: "Rimuovi",
      tone: "danger"
    });
    if (!ok) return;
    const key = slotKey(doc.type, doc.side);
    setBusyKey(key);
    try {
      const res = await fetch("/api/documents/admin/delete", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ documentId: doc.id })
      });
      if (!res.ok) throw new Error();
      setDocs((prev) => prev.filter((d) => d.id !== doc.id));
      addToast("Documento rimosso.", "success");
    } catch {
      addToast("Errore durante la rimozione.", "error");
    } finally {
      setBusyKey(null);
    }
  }

  return (
    <Section size="sm" title="Documenti">
      <ul className="ui-rows" data-flush="true">
        {SLOTS.map((slot) => {
          const doc = findDoc(slot.type, slot.side);
          const key = slotKey(slot.type, slot.side);
          const busy = busyKey === key;
          return (
            <li key={key} className="udrawer-doc">
              <div className="ui-row udrawer-doc-row">
                <div className="ui-row-main">
                  <div className="ui-row-title">{slot.label}</div>
                  <DocumentStatusLabel status={doc?.status} />
                </div>
                <div className="ui-row-aside">
                  {doc?.storageKey ? (
                    <Button
                      size="sm"
                      variant="ghost"
                      icon={<ExternalLink aria-hidden="true" />}
                      onClick={() => void openDoc(doc.id)}
                      disabled={busy}
                    >
                      Apri
                    </Button>
                  ) : null}
                  <input
                    ref={(el) => {
                      fileInputs.current[key] = el;
                    }}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,application/pdf"
                    hidden
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void replace(slot, f);
                      e.target.value = "";
                    }}
                  />
                  <Button
                    size="sm"
                    icon={<Upload aria-hidden="true" />}
                    onClick={() => fileInputs.current[key]?.click()}
                    loading={busy}
                  >
                    {doc ? "Sostituisci" : "Carica"}
                  </Button>
                  {doc ? (
                    <IconButton size="sm" label="Rimuovi documento" onClick={() => void remove(doc)} disabled={busy}>
                      <Trash2 aria-hidden="true" />
                    </IconButton>
                  ) : null}
                </div>
              </div>
              {slot.type === DocumentType.MEDICAL_CERTIFICATE && doc ? (
                <MedicalCertExpiryEditor key={`exp-${doc.id}`} userId={userId} doc={doc} />
              ) : null}
            </li>
          );
        })}
      </ul>
    </Section>
  );
}
