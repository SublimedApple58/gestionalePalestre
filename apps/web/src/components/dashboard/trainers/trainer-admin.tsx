"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, ChevronRight, ExternalLink, ImagePlus, Plus, UserRound } from "lucide-react";

import {
  createTrainerPhotoUploadUrlAction,
  deleteTrainerAction,
  moveTrainerAction,
  saveTrainerAction,
  setTrainerVisibilityAction,
  type TrainerActionResult
} from "@/app/actions/trainer-actions";
import { Button, ButtonLink } from "@/components/ui/button";
import { Switch } from "@/components/ui/checkbox";
import { useConfirm } from "@/components/ui/confirm";
import { Drawer } from "@/components/ui/dialog";
import { Field, Input, Textarea } from "@/components/ui/field";
import { IconButton } from "@/components/ui/icon-button";
import { Page, PageHeader } from "@/components/ui/page";
import { EmptyState } from "@/components/ui/status";
import { useToast } from "@/components/ui/toast-provider";
import {
  bioPlainText,
  formatItalianMobile,
  normalizeItalianMobile,
  TRAINER_BIO_MAX_LENGTH,
  TRAINER_PHOTO_MAX_BYTES,
  TRAINER_PHOTO_MIME_TYPES,
  whatsappLink
} from "@/lib/trainers";

import { TrainerBio } from "./trainer-bio";

export type AdminTrainer = {
  id: string;
  firstName: string;
  lastName: string;
  bio: string;
  whatsappNumber: string;
  isVisible: boolean;
  photoUrl: string | null;
};

type Draft = {
  id: string | null;
  firstName: string;
  lastName: string;
  bio: string;
  whatsappNumber: string;
  isVisible: boolean;
  photoUrl: string | null;
  newPhoto: { storageKey: string; mimeType: string } | null;
};

const EMPTY_DRAFT: Draft = {
  id: null,
  firstName: "",
  lastName: "",
  bio: "",
  whatsappNumber: "",
  isVisible: true,
  photoUrl: null,
  newPhoto: null
};

export function TrainerAdmin({ trainers }: { trainers: AdminTrainer[] }) {
  const router = useRouter();
  const { addToast } = useToast();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [pending, startTransition] = useTransition();

  const run = (action: () => Promise<TrainerActionResult>, onOk?: () => void) =>
    startTransition(async () => {
      const result = await action();
      addToast(result.message, result.ok ? "success" : "error");
      if (result.ok) {
        onOk?.();
        router.refresh();
      }
    });

  const openEdit = (t: AdminTrainer) => setDraft({ ...t, whatsappNumber: formatItalianMobile(t.whatsappNumber), newPhoto: null });

  return (
    <Page>
      <PageHeader
        title="Personal trainer"
        aside={trainers.length > 0 ? String(trainers.length) : undefined}
        lede="Ordine e visibilità valgono per l'app degli iscritti e per houseofmuscle.it. Il sito si aggiorna entro 5 minuti."
        actions={
          <Button
            variant="primary"
            icon={<Plus aria-hidden="true" />}
            data-shortcut-new
            onClick={() => setDraft({ ...EMPTY_DRAFT })}
          >
            Nuovo trainer
          </Button>
        }
      />

      {trainers.length === 0 ? (
        <EmptyState title="Nessun trainer">
          Aggiungine uno: comparirà nell&apos;app degli iscritti e sul sito.
        </EmptyState>
      ) : (
        <ol className="ui-rows pt-list">
          {trainers.map((t, index) => (
            <li key={t.id} className="ui-row pt-row" data-hidden={t.isVisible ? undefined : "true"}>
              <div className="pt-order">
                <IconButton
                  size="sm"
                  label={`Sposta ${t.firstName} su`}
                  disabled={pending || index === 0}
                  onClick={() => run(() => moveTrainerAction(t.id, -1))}
                >
                  <ArrowUp aria-hidden="true" />
                </IconButton>
                <span className="pt-order-n">{index + 1}</span>
                <IconButton
                  size="sm"
                  label={`Sposta ${t.firstName} giù`}
                  disabled={pending || index === trainers.length - 1}
                  onClick={() => run(() => moveTrainerAction(t.id, 1))}
                >
                  <ArrowDown aria-hidden="true" />
                </IconButton>
              </div>

              <button type="button" className="pt-open" onClick={() => openEdit(t)}>
                {t.photoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img className="pt-thumb" src={t.photoUrl} alt="" />
                ) : (
                  <span className="pt-thumb" data-empty="true">
                    <UserRound aria-hidden="true" />
                  </span>
                )}
                <span className="ui-row-main">
                  <span className="ui-row-title">
                    {t.firstName} {t.lastName}
                  </span>
                  <span className="ui-row-sub">{bioPlainText(t.bio)}</span>
                </span>
                <span className="pt-phone">{formatItalianMobile(t.whatsappNumber)}</span>
                <ChevronRight className="ui-row-chevron" aria-hidden="true" />
              </button>

              <Switch
                className="pt-visible"
                checked={t.isVisible}
                disabled={pending}
                onCheckedChange={(checked) => run(() => setTrainerVisibilityAction(t.id, checked))}
              >
                {t.isVisible ? "Visibile" : "Nascosto"}
              </Switch>
            </li>
          ))}
        </ol>
      )}

      <TrainerDrawer
        draft={draft}
        pending={pending}
        onChange={setDraft}
        onClose={() => setDraft(null)}
        onSave={(d) =>
          run(
            () =>
              saveTrainerAction({
                id: d.id,
                firstName: d.firstName,
                lastName: d.lastName,
                bio: d.bio,
                whatsappNumber: d.whatsappNumber,
                isVisible: d.isVisible,
                newPhoto: d.newPhoto
              }),
            () => setDraft(null)
          )
        }
        onDelete={(id) => run(() => deleteTrainerAction(id), () => setDraft(null))}
      />
    </Page>
  );
}

function TrainerDrawer({
  draft,
  pending,
  onChange,
  onClose,
  onSave,
  onDelete
}: {
  draft: Draft | null;
  pending: boolean;
  onChange: (d: Draft) => void;
  onClose: () => void;
  onSave: (d: Draft) => void;
  onDelete: (id: string) => void;
}) {
  const { addToast } = useToast();
  const confirm = useConfirm();
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  // L'ultima bozza resta a schermo mentre il pannello si chiude.
  const [last, setLast] = useState<Draft | null>(draft);
  if (draft && draft !== last) setLast(draft);
  const shown = draft ?? last;

  // Libera l'anteprima locale (object URL) quando cambia o si chiude il drawer.
  const localPreview = draft?.newPhoto ? draft.photoUrl : null;
  useEffect(() => {
    return () => {
      if (localPreview?.startsWith("blob:")) URL.revokeObjectURL(localPreview);
    };
  }, [localPreview]);

  const set = (patch: Partial<Draft>) => {
    if (draft) onChange({ ...draft, ...patch });
  };
  const phone = shown ? normalizeItalianMobile(shown.whatsappNumber) : null;
  const canSave = Boolean(
    draft && draft.firstName.trim() && draft.lastName.trim() && draft.bio.trim() && phone && !uploading && !pending
  );

  async function onPickPhoto(file: File | undefined) {
    if (!file || !draft) return;
    if (!(TRAINER_PHOTO_MIME_TYPES as readonly string[]).includes(file.type)) {
      addToast("Formato non supportato: usa JPG, PNG o WEBP.", "error");
      return;
    }
    if (file.size > TRAINER_PHOTO_MAX_BYTES) {
      addToast("La foto deve pesare al massimo 5 MB.", "error");
      return;
    }
    setUploading(true);
    try {
      const res = await createTrainerPhotoUploadUrlAction({ fileName: file.name, mimeType: file.type, fileSize: file.size });
      if (!res.ok) {
        addToast(res.message, "error");
        return;
      }
      const put = await fetch(res.uploadUrl, { method: "PUT", body: file, headers: { "Content-Type": file.type } });
      if (!put.ok) {
        addToast("Caricamento della foto non riuscito, riprova.", "error");
        return;
      }
      onChange({ ...draft, newPhoto: { storageKey: res.storageKey, mimeType: file.type }, photoUrl: URL.createObjectURL(file) });
    } catch {
      addToast("Caricamento della foto non riuscito, riprova.", "error");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function askDelete(id: string) {
    const ok = await confirm({
      title: "Eliminare il trainer?",
      description: "Sparisce dall'app e dal sito. Per toglierlo solo per un periodo basta spegnere «Visibile».",
      confirmLabel: "Elimina",
      tone: "danger"
    });
    if (ok) onDelete(id);
  }

  const title = shown?.id ? "Modifica trainer" : "Nuovo trainer";

  return (
    <Drawer
      open={draft !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      label={title}
      header={<div className="ui-drawer-title">{title}</div>}
      footer={
        shown ? (
          <>
            {shown.id ? (
              <Button variant="danger" disabled={pending} onClick={() => askDelete(shown.id as string)}>
                Elimina
              </Button>
            ) : null}
            <span className="pt-foot-space" />
            <Button onClick={onClose}>Annulla</Button>
            <Button variant="primary" disabled={!canSave} loading={pending} onClick={() => draft && onSave(draft)}>
              Salva
            </Button>
          </>
        ) : null
      }
    >
      {shown ? (
        <div className="ui-stack pt-form">
          <div className="pt-photo">
            {shown.photoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img className="pt-photo-img" src={shown.photoUrl} alt="" />
            ) : (
              <span className="pt-photo-img" data-empty="true">
                <UserRound aria-hidden="true" />
              </span>
            )}
            <div className="pt-photo-side">
              <Button icon={<ImagePlus aria-hidden="true" />} loading={uploading} onClick={() => fileRef.current?.click()}>
                {shown.photoUrl ? "Cambia foto" : "Carica foto"}
              </Button>
              <p className="pt-hint">JPG, PNG o WEBP, al massimo 5 MB. Si vede in verticale (4:5): meglio a mezzo busto.</p>
              <input
                ref={fileRef}
                type="file"
                accept={TRAINER_PHOTO_MIME_TYPES.join(",")}
                hidden
                onChange={(e) => onPickPhoto(e.target.files?.[0])}
              />
            </div>
          </div>

          <div className="ui-grid" data-cols="2">
            <Field label="Nome">
              <Input value={shown.firstName} maxLength={60} onChange={(e) => set({ firstName: e.target.value })} />
            </Field>
            <Field label="Cognome">
              <Input value={shown.lastName} maxLength={60} onChange={(e) => set({ lastName: e.target.value })} />
            </Field>
          </div>

          <Field
            label="WhatsApp"
            error={shown.whatsappNumber && !phone ? "Serve un cellulare italiano, per esempio 338 123 4567." : undefined}
          >
            <div className="pt-phone-field">
              <Input
                prefix="+39"
                inputMode="tel"
                placeholder="338 123 4567"
                value={shown.whatsappNumber}
                invalid={Boolean(shown.whatsappNumber && !phone)}
                wrapClassName="pt-phone-input"
                onChange={(e) => set({ whatsappNumber: e.target.value })}
              />
              {phone ? (
                <ButtonLink
                  href={whatsappLink(phone)}
                  external
                  target="_blank"
                  rel="noopener noreferrer"
                  icon={<ExternalLink aria-hidden="true" />}
                >
                  Prova link
                </ButtonLink>
              ) : (
                <Button icon={<ExternalLink aria-hidden="true" />} disabled>
                  Prova link
                </Button>
              )}
            </div>
          </Field>

          <Field
            label="Bio"
            aside={`${shown.bio.length} / ${TRAINER_BIO_MAX_LENGTH}`}
            hint="**testo** in grassetto, ==testo== in rosso, una riga che inizia con «• » diventa un elenco."
          >
            <Textarea
              value={shown.bio}
              rows={8}
              maxLength={TRAINER_BIO_MAX_LENGTH}
              onChange={(e) => set({ bio: e.target.value })}
            />
          </Field>

          {shown.bio.trim() ? (
            <Field label="Anteprima" as="div">
              <TrainerBio bio={shown.bio} className="pt-bio pt-bio-preview" />
            </Field>
          ) : null}

          <Switch checked={shown.isVisible} onCheckedChange={(checked) => set({ isVisible: checked })}>
            Visibile nell&apos;app e sul sito
          </Switch>
        </div>
      ) : null}
    </Drawer>
  );
}
