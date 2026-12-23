"use client";

import { useActionState, useEffect, useState } from "react";
import { DocumentType, type UserDocument } from "@gestionale/db";
import { PencilLine } from "lucide-react";

import { type ActionResult, updateUserProfileActionState } from "@/app/actions/dashboard-actions";
import { Button } from "@/components/ui/button";
import { DatePicker, todayYmd } from "@/components/ui/date-picker";
import { Field, Input } from "@/components/ui/field";
import { Section } from "@/components/ui/page";
import { Notice } from "@/components/ui/status";
import { useToast } from "@/components/ui/toast-provider";

export type ProfileUser = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber: string | null;
  address: string | null;
  dateOfBirth: Date | null;
  documents: UserDocument[];
};

type FormState = {
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber: string;
  address: string;
  dateOfBirth: string;
  taxCode: string;
};

/** Date di nascita a mezzanotte UTC → "YYYY-MM-DD" (mai il fuso locale). */
function toYmdUtc(date: Date | null): string {
  return date ? new Date(date).toISOString().slice(0, 10) : "";
}

function formatBirth(ymd: string): string | null {
  if (!ymd) return null;
  const [y, m, d] = ymd.split("-");
  return `${d}/${m}/${y}`;
}

function initialState(user: ProfileUser, taxCode: string | null): FormState {
  return {
    firstName: user.firstName,
    lastName: user.lastName,
    email: user.email,
    phoneNumber: user.phoneNumber ?? "",
    address: user.address ?? "",
    dateOfBirth: toYmdUtc(user.dateOfBirth),
    taxCode: taxCode ?? ""
  };
}

function Value({ children, mono }: { children: string | null; mono?: boolean }) {
  return children ? (
    <dd className={mono ? "t-num" : undefined}>{children}</dd>
  ) : (
    <dd className="t-subtle">Non inserito</dd>
  );
}

/**
 * Anagrafica dell'iscritto nella scheda /utenti: lettura compatta, e con
 * "Modifica" gli stessi campi diventano editabili sul posto. Un solo
 * salvataggio per tutti i campi (audit before/after sui soli campi cambiati).
 */
export function UserProfileSection({ user }: { user: ProfileUser }) {
  const { addToast } = useToast();
  const [result, action, pending] = useActionState<ActionResult, FormData>(
    updateUserProfileActionState,
    null
  );
  const taxDocs = user.documents.filter((d) => d.type === DocumentType.TAX_CODE);
  const taxCode = taxDocs.find((d) => d.extractedTaxCode)?.extractedTaxCode ?? null;
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<FormState>(() => initialState(user, taxCode));

  // Salvataggio riuscito → si torna alla lettura (aggiustamento in render,
  // non in un effect).
  const [handledResult, setHandledResult] = useState<ActionResult>(null);
  if (result !== handledResult) {
    setHandledResult(result);
    if (result?.ok) setEditing(false);
  }

  useEffect(() => {
    if (!result) return;
    addToast(result.message, !result.ok ? "error" : result.warning ? "warning" : "success");
  }, [result, addToast]);

  const startEditing = () => {
    setForm(initialState(user, taxCode));
    setEditing(true);
  };

  const set = (field: keyof FormState) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((prev) => ({ ...prev, [field]: e.target.value }));

  const emailChanged = form.email.trim().toLowerCase() !== user.email.toLowerCase();

  if (!editing) {
    return (
      <Section
        size="sm"
        title="Anagrafica"
        actions={
          <Button variant="ghost" size="sm" icon={<PencilLine aria-hidden="true" />} onClick={startEditing}>
            Modifica
          </Button>
        }
      >
        <dl className="ui-facts" data-flush="true">
          <dt>Nome</dt>
          <Value>{`${user.firstName} ${user.lastName}`}</Value>
          <dt>Email di accesso</dt>
          <Value>{user.email}</Value>
          <dt>Telefono</dt>
          <Value mono>{user.phoneNumber}</Value>
          <dt>Data di nascita</dt>
          <Value mono>{formatBirth(toYmdUtc(user.dateOfBirth))}</Value>
          <dt>Codice fiscale</dt>
          {taxCode ? (
            <dd className="udrawer-mono">{taxCode}</dd>
          ) : (
            <dd className="t-subtle">{taxDocs.length ? "Non letto dalla tessera" : "Tessera non caricata"}</dd>
          )}
          <dt>Indirizzo</dt>
          <Value>{user.address}</Value>
        </dl>
      </Section>
    );
  }

  return (
    <Section size="sm" title="Modifica anagrafica">
      <form action={action} className="ui-stack udrawer-form">
        <input type="hidden" name="targetUserId" value={user.id} />
        <div className="ui-grid udrawer-grid" data-cols="2">
          <Field label="Nome">
            <Input name="firstName" value={form.firstName} onChange={set("firstName")} required autoComplete="off" />
          </Field>
          <Field label="Cognome">
            <Input name="lastName" value={form.lastName} onChange={set("lastName")} required autoComplete="off" />
          </Field>
        </div>
        <Field label="Email di accesso">
          <Input name="email" type="email" value={form.email} onChange={set("email")} required autoComplete="off" />
        </Field>
        {emailChanged ? (
          <Notice tone="warn">
            È l&apos;email di accesso: da ora l&apos;iscritto entra con questa, scritta esattamente così (maiuscole
            comprese). La password non cambia e chi è già collegato resta dentro.
          </Notice>
        ) : null}
        <div className="ui-grid udrawer-grid" data-cols="2">
          <Field label="Telefono">
            <Input
              name="phoneNumber"
              type="tel"
              value={form.phoneNumber}
              onChange={set("phoneNumber")}
              placeholder="+39 333 123 4567"
              autoComplete="off"
            />
          </Field>
          <Field label="Data di nascita" as="div">
            <DatePicker
              name="dateOfBirth"
              aria-label="Data di nascita"
              value={form.dateOfBirth}
              onChange={(value) => setForm((prev) => ({ ...prev, dateOfBirth: value }))}
              max={todayYmd()}
              clearable
            />
          </Field>
        </div>
        <Field
          label="Codice fiscale"
          hint={
            taxDocs.length === 0
              ? "Il codice fiscale si salva sulla tessera: caricala dalla scheda Documenti."
              : undefined
          }
        >
          <Input
            name="taxCode"
            value={form.taxCode}
            onChange={(e) => setForm((prev) => ({ ...prev, taxCode: e.target.value.toUpperCase() }))}
            className="udrawer-mono"
            maxLength={16}
            disabled={taxDocs.length === 0}
            placeholder={taxDocs.length === 0 ? "Carica prima la tessera sanitaria" : "RSSMRA80A01H501U"}
            autoComplete="off"
          />
        </Field>
        <Field label="Indirizzo">
          <Input
            name="address"
            value={form.address}
            onChange={set("address")}
            placeholder="Via Roma 1, 20100 Milano"
            autoComplete="off"
          />
        </Field>
        <div className="ui-form-actions">
          <Button onClick={() => setEditing(false)} disabled={pending}>
            Annulla
          </Button>
          <Button variant="primary" type="submit" loading={pending}>
            Salva anagrafica
          </Button>
        </div>
      </form>
    </Section>
  );
}
