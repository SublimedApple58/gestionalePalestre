# Gestionale Palestre Monorepo

Gestionale palestra role-based con:
- `admin`
- `istruttore`
- `iscritto`

Stack:
- Next.js App Router (`apps/web`)
- Prisma ORM (`packages/db`)
- Postgres (Neon compatibile)
- Auth.js (credentials)
- Test: Vitest + Playwright

## Funzionalita MVP

### Admin
- login dedicato
- codice ingresso personale (nascosto con asterischi + blur + toggle occhio)
- CTA mock `Apri porta palestra`
- lista utenti completa
- creazione utente (email/password/ruolo)
- modifica ruolo utente
- rimozione utente con protezione ultimo admin
- assegnazione piano abbonamento (Mensile/Trimestrale/Annuale)
- assegnazione istruttore a un iscritto (1:1 lato iscritto)
- storico ingressi mock
- stato documenti in lista utenti (codice fiscale, documento identita', certificato medico)
- revisione documenti in coda con approvazione/rifiuto/richiesta nuovo upload
- preview documento via URL firmata temporanea (se storage configurato)

### Istruttore
- codice ingresso personale con toggle occhio
- lista allievi assegnati
- piano allenamento settimanale semplice (lun-dom)
- simulazione ingresso mock
- panoramica informazioni personali (nome, email, cellulare, ruolo, documenti, abbonamento)
- upload documenti reali dal proprio account (CF/ID fronte-retro, certificato medico, foto profilo)

### Iscritto
- stato abbonamento (attivo/non attivo)
- tipo piano e data scadenza
- piano allenamento settimanale semplice (lun-dom)
- codice ingresso visibile solo se abbonamento attivo e documenti obbligatori approvati
- simulazione ingresso mock solo se attivo e documenti obbligatori approvati
- panoramica informazioni personali (nome, email, cellulare, ruolo, documenti, abbonamento)
- upload documenti reali dal proprio account:
  - codice fiscale fronte/retro
  - documento identita' fronte/retro
  - certificato medico (con scadenza manuale, sempre revisione admin)
  - foto profilo facoltativa
- estrazione AI automatica di codice fiscale e numero documento di identita'

## Struttura
- `apps/web`: frontend + server actions + auth
- `packages/db`: schema Prisma, migrazioni e seed

## Prerequisiti
- Node.js >= 20
- pnpm >= 9
- Database Postgres disponibile

## Configurazione ambiente

1. Copia variabili ambiente:

```bash
cp apps/web/.env.example apps/web/.env.local
cp packages/db/.env.example packages/db/.env
```

2. Compila entrambe con gli stessi valori DB:
- `DATABASE_URL`
- `DIRECT_URL`

3. Imposta anche:
- `AUTH_SECRET`
- `AUTH_URL` (es. `http://localhost:3000`)
- `OPENAI_API_KEY`
- `OPENAI_DOCS_MODEL` (default `gpt-4.1-mini`)
- `DOC_AI_MIN_CONFIDENCE` (default `0.85`)
- `DOC_AI_MAX_RETRIES` (default `3`)
- `R2_ACCOUNT_ID`
- `R2_ACCESS_KEY_ID`
- `R2_SECRET_ACCESS_KEY`
- `R2_BUCKET`
- `R2_ENDPOINT`
- `CRON_SECRET`
- opzionale seed admin:
  - `SEED_ADMIN_EMAIL` (default `umberto.giancola00@gmail.com`)
  - `SEED_ADMIN_PASSWORD` (default `Castiglione1!`)

4. Per test backend/frontend e2e usa DB separato:
- `DATABASE_URL_TEST`
- `DIRECT_URL_TEST`

## Avvio locale

```bash
pnpm install
pnpm db:generate
pnpm db:push
pnpm db:seed
pnpm dev
```

App disponibile su `http://localhost:3000`.

## Credenziali seed

- Admin:
  - email: `umberto.giancola00@gmail.com`
  - password: `Castiglione1!`
- Utenti demo:
  - `istruttore@example.com` / `Password123!`
  - `abbonato.attivo@example.com` / `Password123!`
  - `abbonato.nonattivo@example.com` / `Password123!`
  - `iscritto.docsmancanti@example.com` / `Password123!`

## Comandi utili

```bash
pnpm dev
pnpm build
pnpm start
pnpm lint
pnpm db:migrate
pnpm db:seed
pnpm db:studio
pnpm test:unit
pnpm test:e2e:be
pnpm test:e2e:fe
pnpm test:ci
```

## Note test

- `test:unit` gira sempre localmente.
- `test:e2e:be` e `test:e2e:fe` usano `DATABASE_URL_TEST`/`DIRECT_URL_TEST`.
- Se le variabili test DB non sono configurate, gli e2e vengono saltati.

## Serratura Tuya

### Codice che va di giorno e non la sera / a tratti

Segnalazioni tipiche: «di giorno apre, la sera no», «ogni tanto non funziona»,
«non va verso le 21:30». È un problema **noto da luglio 2026 e ricorrente**.

- **Causa.** I member creati via API nascono sulla serratura con una validità
  **limitata** (finestra oraria di default). Il codice è abilitato sempre solo dopo
  la chiamata che rende il member permanente (`setUserPermanent`), fatta **dopo**
  aver scritto il PIN. Nel nostro codice non esistono fasce orarie, orari di
  chiusura o cron serali: se un codice non va la sera, la causa è questa.
- **La lettura non è affidabile.** `tuya-diag?mode=schedule` può dare
  `permanent: true` e `delivery_status: SUCCESS` anche quando la serratura applica
  ancora la finestra limitata (già il 22/6/2026 un member che apriva e uno che non
  apriva risultavano identici in lettura). Quindi: **`SUCCESS` non prova che il
  codice sia a posto** e non chiude la segnalazione. Vale solo il contrario:
  `FAILED`, o `ONGOING` da ore, dice che il permanente non è arrivato di sicuro.
- **Cura.** Riapplicare il permanente a quel solo iscritto, senza leggere prima.
- **Conferma.** Solo dal campo: un ingresso serale dell'iscritto nel registro
  (`AccessEvent` `KEYPAD_UNLOCK` dopo le 19, ora di Roma). Non rileggere lo schedule.

Procedura (un iscritto, 2 chiamate Tuya, token compreso):

1. Dal DB, zero chiamate: codice e `tuyaUserId` dell'iscritto, abbonamento attivo,
   codice non usato da altri utenti.
2. Deploy di produzione `READY` con alias `app.houseofmuscle.it`.
3. Dry-run (non chiama Tuya): `tuya-pin-resync/run?mode=permanent&code=<codice>`.
   Controllare nome, `tuyaUserId`, `membersTouched: 1`.
4. Scrittura, **una sola volta, nessun retry**: stessa query con `&apply=1`.
   Risposta attesa: `{"result": true, "tuyaCalls": 2}`.
5. Chiedere all'iscritto di riprovare la sera e guardare il registro.

Se la sera continua a non aprire, in quest'ordine:

1. `mode=pin` (~5 chiamate): riscrive PIN + permanente sul member attuale. Non
   cancella nulla: se fallisce, l'iscritto resta com'era.
2. `mode=recreate` (~6 chiamate): **solo** se `mode=schedule` dà `FAILED`. Cancella e
   ricrea il member: se fallisce dopo la delete, l'iscritto resta senza codice.

Più iscritti in serie: almeno 60 s tra una scrittura e l'altra, stop al primo errore.

#### Storia breve

| Data | Cosa | Riferimento |
|------|------|-------------|
| 22/6/2026 | Member che apre e member che non apre identici in lettura (`permanent: true`). | — |
| 1/7 | Causa trovata: validità limitata di default; `setUserPermanent` alla creazione. | `d2402cd` |
| 9/7 | Ricompare sui nuovi iscritti: il permanente era inviato una volta sola, errore ingoiato. Aggiunti retry e ri-invio a ogni attivazione. | `a01ebaf` |
| 15/7 | Ricompare ancora: il permanente partiva **prima** del PIN. Ora parte dopo. | `4ac306e` |
| 30/9 | Ezio Di Antonio (721935), codice KO di notte con tutto «attivo». Aggiunto il ri-invio **settimanale** del permanente a tutti gli idonei, come rete di sicurezza. | `4687b53` |
| 23/11 | Caso «consegna `FAILED`» (5 iscritti, riparati con recreate). Il job notturno ora legge lo stato e ricrea i `FAILED`; **il ri-invio periodico è stato tolto**, fidandosi della lettura. | `383fea3`, piano 004 |
| 1/12 | Cristian Calvarese (163912): non va verso le 21:30, lettura `SUCCESS`. Permanente riapplicato a mano. In attesa del primo ingresso serale. | piano 004 |
| 1/12 | Decisione di Tiziano: niente ri-invio settimanale per ora, casi curati uno per uno alla segnalazione. | — |
| 4/12 | Gabriel Rossi (662130, member `5drp0e`, pacchetto ingressi): «problemi col codice». Permanente riapplicato a mano senza lettura preventiva (2 chiamate). In attesa del primo ingresso serale. | — |
| 4/12 | Una tantum: permanente riapplicato ai 193 member rifatti il 24/11 e ancora attivi (esclusi Cristian e Gabriel, già fatti). Una scrittura al minuto dalla route singola, nessun retry: 193 riusciti su 193, 199 chiamate Tuya. Un solo stop a metà (rete del Mac, nessuna scrittura persa), ripreso a mano. | piano 004 |
| 4/12 | Fix strutturale: stato del permanente nel DB, attesa di 20 s dopo il PIN, niente errori ignorati, secondo invio notturno, ritentativi solo sui pendenti, lock sulle attivazioni. In produzione dal 4/12 pomeriggio. | `e549711`, piano 004 |

**Decisione (Tiziano, 1/12/2026):** il ri-invio settimanale del permanente a tutti
**non** viene rimesso. Al suo posto, dal 4/12, c'è il fix strutturale qui sotto: si
riprova solo su chi il DB segna come non a posto.

#### Come funziona ora (fix strutturale del 4/12/2026)

Perché il permanente a volte non aveva effetto (analisi del codice, 4/12):

1. partiva **subito dopo il PIN**, mentre la serratura lo stava ancora registrando
   (lo applica in modo asincrono) → poteva arrivare prima che il codice esistesse;
2. se falliva (es. `2328 operation in progress`) l'errore veniva **ignorato** in
   quattro punti e il PIN risultava comunque attivo;
3. nel DB non restava traccia, quindi nessuno ci riprovava;
4. più conferme dello stesso pagamento scrivevano sulla serratura **in parallelo**.

Cosa fa il codice adesso:

- **Stato nel DB** (`User`): `tuyaPermanentStatus`, `tuyaPinWrittenAt`,
  `tuyaPermanentSentAt`, `tuyaPermanentAttempts`, `tuyaPermanentLastError`.

  | Stato | Significato |
  |-------|-------------|
  | `null` | Member precedente al 4/12: stato sconosciuto, nessuna azione automatica. |
  | `PENDING` | PIN scritto, permanente non ancora riuscito. Lo riprende il job. |
  | `SENT` | Permanente inviato ~20 s dopo il PIN. Manca il secondo invio di conferma. |
  | `CONFIRMED` | Inviato quando il PIN era sulla serratura da almeno 10 minuti. |
  | `FAILED` | 3 tentativi falliti di fila: **non viene più ritentato**, va guardato a mano. |

- **Attivazione** (pagamento, reception, app): scrive il PIN → segna `PENDING` →
  aspetta **20 s** → invia il permanente **una volta** → `SENT`, oppure resta
  `PENDING` con l'errore salvato. Nessun errore ignorato, nessun retry immediato.
- **Lock sulle attivazioni**: passano dallo stesso lock dei cron e delle route
  manuali. Se la serratura è occupata aspettano fino a 45 s; due conferme dello
  stesso pagamento vanno in fila e la seconda trova il PIN già attivo.
- **Cron `tuya-permanent`** (ogni 6 minuti dalle 05:00 alle 05:54 UTC, dopo pin-sync
  e health): prima i `PENDING`, poi il **secondo invio** ai `SENT` (PIN delle ultime
  24 ore). Al massimo 3 scritture per esecuzione, 60 s tra una e l'altra → **tetto di
  30 a notte**. Stop al primo errore Tuya. Elenca nel log i `FAILED`.
- I cron notturni (pin-sync, health) scrivono il PIN e lasciano `PENDING`: il
  permanente lo invia `tuya-permanent` un'ora dopo.

Costo: ~1 chiamata in più per attivazione (il secondo invio), 150–200 al mese con i
volumi attuali, più i ritentativi (tetto 30 a notte). In cambio non parte più il
permanente prima del PIN sui member già esistenti (1 chiamata in meno a riattivazione).

Controlli **senza chiamate Tuya**:

```sql
-- quanti member per stato
select "tuyaPermanentStatus", count(*) from "User" where "tuyaUserId" is not null group by 1;
-- chi va guardato a mano
select "firstName", "lastName", "accessCode", "tuyaPermanentAttempts", "tuyaPermanentLastError"
from "User" where "tuyaPermanentStatus" in ('FAILED', 'PENDING') order by "tuyaPinWrittenAt";
```

Un `FAILED` si sblocca con la procedura manuale sopra (`mode=permanent`): se riesce
torna `CONFIRMED`. Se fallisce ancora, leggere `tuyaPermanentLastError` prima di
riprovare: `2328` = serratura occupata (aspettare), `1109`/`2331` = member sparito
(lo ricrea pin-sync la notte, oppure `mode=recreate`).

**Cosa il fix non fa:** non può sapere se un codice apre davvero la sera (la lettura
Tuya non lo dice, e molti iscritti non entrano mai la sera). `CONFIRMED` significa
«inviato nel modo giusto e accettato», non «provato sul campo». Per i member `null`
(precedenti al 4/12) vale sempre la procedura manuale alla segnalazione.

### Regola: operazioni manuali sulla serratura

Ogni chiamata Tuya, **lettura compresa**, consuma la quota del piano gratuito
(26.000/mese). Dopo l'incidente del 24/11/2026 (risync completa partita per errore:
~1.000 chiamate, 207 PIN riscritti, iscritti chiusi fuori) valgono queste regole,
imposte dal codice:

- **Letture** solo da `/api/internal/tuya-diag/run`: il client Tuya lì è in sola
  lettura (rifiuta ogni metodo ≠ GET) e un test fa fallire la build se la route
  importa una funzione che scrive.
- **Scritture** solo da `/api/internal/tuya-pin-resync/run`. `?mode=` obbligatorio
  da una lista chiusa: mode o parametri sconosciuti → **400, nessuna azione**.
  Di default è un **dry-run** (chi tocca, quante chiamate); scrive solo con `&apply=1`.
- Ogni invocazione ha un **budget di chiamate** imposto dal client (si ferma da solo)
  e passa da un **lock** condiviso con i cron notturni (409 se occupato).
- Prima di ogni operazione dire quante chiamate costa. Mai cicli di tentativi su una
  route, mai chiamare una route nuova prima che il deploy sia attivo.
- Raffiche di scritture saturano la serratura (`2328 operation in progress`): una
  `recreate` che fallisce dopo la delete lascia l'iscritto senza codice. Per scritture
  in serie: **almeno 60 s tra una e l'altra**, stop al primo errore, e per riparare un
  PIN preferire `mode=pin` (non cancella nulla) a `mode=recreate`. Il 24/11 con 30 s
  la serratura si è saturata dopo ~50 scritture.

Header: `Authorization: Bearer $CRON_SECRET`. Costi indicativi, token compreso:

| Route + query | Effetto | Chiamate |
|---------------|---------|----------|
| `tuya-diag?mode=schedulescan` | Stato consegna validità di tutti i member + member extra. Serve a trovare i `FAILED`; un `SUCCESS` non prova nulla. | 2 |
| `tuya-diag?mode=schedule&code=<codice>` | `delivery_status` del member. `FAILED` → `recreate`. `SUCCESS` **non** garantisce che il codice apra la sera. | 2 |
| `tuya-diag?mode=keys&code=<codice>` | Chiavi del member (password presente?). | 2 |
| `tuya-diag?mode=member&id=<tuyaUserId>` | Chi è un member del device (es. `unmatchedUserIds` del log ingressi). | 2 |
| `tuya-pin-resync?mode=permanent&code=<codice>[&apply=1]` | Riapplica il permanente: **prima cura** per «va di giorno, non la sera». L'esito viene salvato nel DB. | ~2 |
| `tuya-pin-resync?mode=pin&code=<codice>[&apply=1]` | Riscrive il PIN sul member attuale, aspetta 20 s e invia il permanente; l'esito del permanente è nella risposta (`permanent`). | ~4 |
| `tuya-permanent?dry=1` | Quanti permanenti sono in coda (`pending`, `toConfirm`, `failed`). Solo DB. | 0 |
| `tuya-pin-resync?mode=recreate&code=<codice>[&newcode=1][&apply=1]` | Solo per validità `FAILED`. Cancella e ricrea il member; con `newcode=1` codice nuovo (il vecchio smette di aprire). | ~6 |
| `tuya-pin-resync?mode=full&confirm=<AAAA-MM-GG>&budget=N[&from=<id>][&apply=1]` | Risync completa, **solo recupero** (serratura che ha perso i codici). Richiede la data di oggi, budget esplicito e un dry-run identico negli ultimi 15 min; va a blocchi e restituisce `nextFrom`. | ~5 × iscritto |

Verifica dopo una riparazione: l'unica prova è un ingresso dell'iscritto nel registro
(serale, se il problema era la sera). Dopo una `recreate`, `mode=schedule` non deve
dare `FAILED` e `mode=keys` deve mostrare una chiave `password`; non bastano come prova.

In automatico il cron notturno `tuya-pin-health` (04:30 UTC) copre solo i casi visibili
in lettura, non i member che risultano `SUCCESS` ma la sera non aprono. Con 1 scansione
ricrea i member con validità FAILED/ONGOING vecchia (max 10 a notte) e cancella i member
orfani di **ex iscritti** con PIN ancora valido (max 40 a notte). I duplicati di iscritti
attivi non si toccano (alcuni entrano proprio da lì). Nel log: `tuyaCalls`,
`stuckRecreated`, `orphansDeleted`, `orphansRemaining`. I permanenti in sospeso li
gestisce il cron `tuya-permanent` (vedi «Come funziona ora»); nel suo log: `pending`,
`toConfirm`, `sent`, `confirmed`, `remaining`, `failed`.
