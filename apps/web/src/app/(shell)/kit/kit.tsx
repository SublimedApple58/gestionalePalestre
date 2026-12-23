"use client";

import { Download, MoreHorizontal, Pencil, Plus, Trash2, UserPlus } from "lucide-react";
import { useState } from "react";

import { Button, ButtonLink } from "@/components/ui/button";
import { Checkbox, Switch } from "@/components/ui/checkbox";
import { useConfirm } from "@/components/ui/confirm";
import { DatePicker, DateRangePicker } from "@/components/ui/date-picker";
import { Dialog, Drawer } from "@/components/ui/dialog";
import { Field, Input, Textarea } from "@/components/ui/field";
import { IconButton } from "@/components/ui/icon-button";
import { PasswordInput, SearchInput } from "@/components/ui/inputs";
import { Menu } from "@/components/ui/menu";
import { ArrowLink, Page, PageHeader, Section } from "@/components/ui/page";
import { Segmented } from "@/components/ui/segmented";
import { Combobox, Select } from "@/components/ui/select";
import { EmptyState, Notice, Status } from "@/components/ui/status";
import { Tabs } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/toast-provider";
import { UserAvatar } from "@/components/ui/user-avatar";

const ROLES = [
  { value: "ADMIN", label: "Admin" },
  { value: "INSTRUCTOR", label: "Istruttore" },
  { value: "SUBSCRIBER", label: "Iscritto" }
];
const PEOPLE = Array.from({ length: 30 }, (_, i) => ({ value: String(i), label: `Persona numero ${i + 1}`, details: `persona${i + 1}@example.com` }));

export function Kit() {
  const [seg, setSeg] = useState("tutti");
  const [q, setQ] = useState("");
  const [dialog, setDialog] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [range, setRange] = useState<{ from: string | null; to: string | null }>({ from: null, to: null });
  const [date, setDate] = useState("2026-12-23");
  const { addToast } = useToast();
  const confirm = useConfirm();

  return (
    <Page>
      <PageHeader
        title="Componenti"
        aside="24"
        actions={
          <>
            <Button icon={<Download />}>Esporta</Button>
            <Button variant="primary" icon={<UserPlus />}>
              Aggiungi utente
            </Button>
          </>
        }
      />

      <Section title="Bottoni">
        <div className="ui-cluster">
          <Button variant="primary">Principale</Button>
          <Button>Secondario</Button>
          <Button variant="ghost">Fantasma</Button>
          <Button variant="danger" icon={<Trash2 />}>Elimina</Button>
          <Button variant="inverse">Approva</Button>
          <Button variant="primary" loading>Salvo</Button>
          <Button disabled>Spento</Button>
          <IconButton label="Modifica"><Pencil /></IconButton>
          <IconButton label="Altro" variant="secondary"><MoreHorizontal /></IconButton>
          <ButtonLink href="/kit" variant="secondary">Link</ButtonLink>
        </div>
        <div className="ui-cluster" style={{ marginTop: 12 }}>
          <Button size="sm" variant="primary">Piccolo</Button>
          <Button size="sm">Piccolo</Button>
          <Button size="sm" variant="ghost" icon={<Plus />}>Aggiungi</Button>
          <IconButton size="sm" label="Modifica"><Pencil /></IconButton>
          <Button size="lg" variant="primary">Grande</Button>
          <ArrowLink href="/kit">Vedi tutti</ArrowLink>
        </div>
      </Section>

      <Section title="Campi" count={7}>
        <div className="ui-grid" data-cols="3">
          <Field label="Nome"><Input placeholder="Mario" /></Field>
          <Field label="Email" hint="La usa per entrare"><Input type="email" defaultValue="mario@example.com" /></Field>
          <Field label="Password"><PasswordInput defaultValue="segreta" /></Field>
          <Field label="Ruolo"><Select name="role" options={ROLES} defaultValue="SUBSCRIBER" /></Field>
          <Field label="Istruttore" aside="facoltativo"><Combobox options={PEOPLE} placeholder="Nessuno" /></Field>
          <Field label="Data di nascita"><DatePicker value={date} onChange={setDate} /></Field>
          <Field label="Importo" error="Importo non valido"><Input invalid suffix="€" defaultValue="47,9x" /></Field>
          <Field label="Cerca" as="div"><SearchInput value={q} onValueChange={setQ} placeholder="Nome, email o ruolo" shortcut="/" /></Field>
          <Field label="Note"><Textarea placeholder="Scrivi qui" /></Field>
        </div>
        <div className="ui-cluster" style={{ marginTop: 20, gap: 24 }}>
          <Checkbox defaultChecked>Iscritto ad associazione</Checkbox>
          <Checkbox hint="Obbligatorio per registrarsi">Accetto i termini</Checkbox>
          <Switch defaultChecked>Visibile</Switch>
          <Switch aria-label="Spento" />
        </div>
      </Section>

      <Section title="Filtri e stati">
        <div className="ui-toolbar">
          <div className="ui-toolbar-grow"><SearchInput value={q} onValueChange={setQ} placeholder="Cerca" shortcut="/" /></div>
          <Segmented label="Abbonamento" value={seg} onValueChange={setSeg} options={[{ value: "tutti", label: "Tutti" }, { value: "attivi", label: "Attivi" }, { value: "scaduti", label: "Scaduti" }, { value: "senza", label: "Senza" }]} />
          <Select variant="quiet" prefix="Ordina:" options={[{ value: "a", label: "Alfabetico" }, { value: "d", label: "Data iscrizione" }]} defaultValue="a" />
          <DateRangePicker from={range.from} to={range.to} onChange={(from, to) => setRange({ from, to })} />
          <DatePicker variant="button" value={date} onChange={setDate} />
        </div>
        <div className="ui-cluster" style={{ gap: 20 }}>
          <Status tone="ok">Attivo fino al 20/07/2027</Status>
          <Status tone="warn">In scadenza</Status>
          <Status tone="bad" strong>Scaduto il 19/10/2026</Status>
          <Status>Nessun abbonamento</Status>
          <UserAvatar firstName="Mario" lastName="Rossi" size="xs" />
          <UserAvatar firstName="Mario" lastName="Rossi" />
          <UserAvatar firstName="Mario" lastName="Rossi" size="md" />
          <UserAvatar firstName="Mario" lastName="Rossi" size="lg" />
        </div>
        <div className="ui-stack" style={{ marginTop: 16, maxWidth: 520 }}>
          <Notice tone="bad"><strong>Accesso sospeso.</strong> Una rata non è stata pagata.</Notice>
          <Notice tone="warn" action={<Button size="sm">Rinnova</Button>}>Il certificato scade fra 6 giorni.</Notice>
          <Notice>Per il tuo ruolo questi documenti non sono obbligatori.</Notice>
        </div>
      </Section>

      <Section title="Finestre" actions={<ArrowLink href="/kit">Vedi tutti</ArrowLink>}>
        <div className="ui-cluster">
          <Button onClick={() => setDialog(true)}>Dialog</Button>
          <Button onClick={() => setDrawer(true)}>Drawer</Button>
          <Button onClick={async () => addToast((await confirm({ title: "Eliminare il trainer?", description: "Sparisce dall'app e dal sito. Non si può annullare.", confirmLabel: "Elimina", tone: "danger" })) ? "Eliminato" : "Annullato", "success")}>Conferma</Button>
          <Button onClick={() => addToast("Dati salvati.", "success")}>Toast ok</Button>
          <Button onClick={() => addToast("Non è stato possibile salvare. Riprova.", "error")}>Toast errore</Button>
          <Button onClick={() => addToast("Salvato, ma il tastierino non ha risposto.", "warning")}>Toast avviso</Button>
          <Menu trigger={<Button iconRight={<MoreHorizontal />}>Menu</Button>} items={[{ label: "Modifica", icon: <Pencil />, shortcut: "E" }, { label: "Esporta", icon: <Download /> }, { type: "separator" }, { label: "Elimina", icon: <Trash2 />, tone: "bad" }]} />
        </div>
        <div style={{ marginTop: 24 }}>
          <Tabs label="Esempio" items={[{ value: "a", label: "Anagrafica", content: <p style={{ padding: "16px 0" }}>Contenuto anagrafica</p> }, { value: "b", label: "Abbonamento", content: <p style={{ padding: "16px 0" }}>Contenuto abbonamento</p> }, { value: "c", label: "Documenti", count: 3, content: <p style={{ padding: "16px 0" }}>Contenuto documenti</p> }]} />
        </div>
        <EmptyState layout="inline">Nessun ingresso oggi.</EmptyState>
      </Section>

      <Section title="Tabella" count={3}>
        <div className="ui-table-wrap">
          <table className="ui-table">
            <thead><tr><th>Nome</th><th>Abbonamento</th><th>Documenti</th><th data-align="right">Iscritto il</th></tr></thead>
            <tbody>
              {["Dante Pacini", "Alessia Acciaio", "Danil Aceto"].map((name, i) => (
                <tr key={name} data-interactive="true">
                  <td><div className="ui-person"><UserAvatar firstName={name} lastName={name.split(" ")[1]} /><div className="ui-person-text"><div className="ui-person-name">{name}</div><div className="ui-person-sub">{name.toLowerCase().replace(" ", ".")}@gmail.com</div></div></div></td>
                  <td><Status tone={i === 2 ? "bad" : "ok"} strong={i === 2}>{i === 2 ? "Scaduto il 19/10/2026" : "Annuale · 20/07/2027"}</Status></td>
                  <td><Status tone={i === 1 ? "warn" : "ok"}>{i === 1 ? "Da completare" : "Completi"}</Status></td>
                  <td data-align="right" data-muted="true">12/03/2026</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      <Dialog open={dialog} onOpenChange={setDialog} title="Aggiungi utente" description="Riceverà un'email per impostare la password." footer={<><Button variant="ghost" onClick={() => setDialog(false)}>Annulla</Button><Button variant="primary">Crea utente</Button></>}>
        <div className="ui-stack">
          <div className="ui-grid" data-cols="2"><Field label="Nome"><Input /></Field><Field label="Cognome"><Input /></Field></div>
          <Field label="Email"><Input type="email" /></Field>
          <Field label="Ruolo"><Select options={ROLES} defaultValue="SUBSCRIBER" /></Field>
        </div>
      </Dialog>
      <Drawer open={drawer} onOpenChange={setDrawer} label="Scheda utente" header={<div className="ui-person"><UserAvatar firstName="Mario" lastName="Rossi" size="md" /><div className="ui-person-text"><div className="ui-drawer-title">Mario Rossi</div><div className="ui-person-sub">mario@example.com</div></div></div>} footer={<Button variant="primary">Salva</Button>}>
        <Tabs label="Scheda" items={[{ value: "a", label: "Anagrafica", content: <div className="ui-stack" style={{ paddingTop: 20 }}><Field label="Nome"><Input defaultValue="Mario" /></Field><Field label="Data di nascita"><DatePicker defaultValue="1990-05-12" /></Field><Field label="Ruolo"><Select options={ROLES} defaultValue="SUBSCRIBER" /></Field></div> }, { value: "b", label: "Abbonamento", content: <p style={{ paddingTop: 20 }}>…</p> }]} />
      </Drawer>
    </Page>
  );
}
