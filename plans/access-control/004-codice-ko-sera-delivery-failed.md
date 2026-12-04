# 004 — Codice OK di giorno, KO la sera: validità permanente "FAILED" sulla serratura

> **Leggi prima il README** (sezione «Serratura Tuya → Codice che va di giorno e non
> la sera / a tratti»): lì ci sono causa, cura e storia dal luglio 2026. Questo piano
> racconta solo la variante del 23/11, in cui la lettura dava `FAILED` e serviva
> ricreare il member. **Correzione del 1/12:** una lettura `SUCCESS` non prova che il
> codice apra la sera; le frasi qui sotto che la usano come verifica valgono solo come
> «non è FAILED». L'unica prova è un ingresso serale nel registro.

## Cosa è stato fatto (sintesi, 23 nov 2026)
Segnalazione: **Giandomenico Cretone** (971328, annuale attivo) non entrava la
sera. La staff **Alessia Di Domenico** gli aveva prestato il suo codice.

- **Causa trovata**: per il suo member il cloud riportava `permanent: true` ma
  `time_schedule_info.delivery_status` = `ONGOING` → dopo il ri-invio `FAILED`
  (2 tentativi, deterministico). Il permanente **non è mai arrivato al device**,
  che teneva la finestra limitata di default dei non-home user (la causa nota dal
  1 lug, `d2402cd`). Gli iscritti che entrano la sera hanno `SUCCESS`.
- **Perché i fix precedenti non l'hanno preso**: `setUserPermanent` (creazione,
  retry, reassert, health-check notturno) considera riuscita la PUT quando il
  cloud risponde `true`; nessuno controllava la consegna. Il ri-invio non basta:
  su un member incastrato la consegna fallisce sempre.
- **Sistemico**: scan di tutti i 663 idonei → **5 FAILED** (Giandomenico,
  Alessandra Daniele 527036, Ezio Di Antonio 721935, Andrea Bruni 245094,
  Giuseppe Sciamanna 986316). Tutti riparati con `?recreate` (codici invariati).
  Scan finale: **663/663 SUCCESS**.
- **Alessia**: member ricreato con codice nuovo (`?recreate=135185&newcode=1`)
  → **422527**, `SUCCESS`, password presente; il vecchio member (e quindi il
  vecchio 135185) non è più sul device (`?check=` vuoto). Audit `PROFILE_UPDATED`.
- Nota: "ultimo ingresso 18/10" non era corretto. Nel DB Giandomenico ha
  ingressi da tastierino il 19/11 e il 21/11, tutti di giorno: il codice
  funzionava solo di giorno.

### Codice (route interna `tuya-pin-resync`, solo strumenti operativi)
- `lib/tuya/access-control.ts`: `listDeviceUserSchedules()` (GET a pagine
  `/v1.1/devices/{id}/users`, include `time_schedule_info`),
  `getDeviceUserSchedule()`, `readUserSchedule()` (diag).
- route: `?schedule=`, `?schedulescan=1[&check=<tuyaIds>]`, `?recreate=<code>[&newcode=1]`.
- Endpoint provati e NON validi per leggere lo schedule:
  `/v1.0/smart-lock/devices/{id}/users/{uid}` (+`/schedule`, v1.1) → `1108 uri path invalid`;
  `/v1.0/devices/{id}/door-lock/users/{uid}` → API non sottoscritta.
  Quello giusto è **`GET /v1.1/devices/{id}/users/{uid}`**.

## Come è stato verificato che funziona la sera (senza essere al tastierino)
La validità oraria è uno stato del member sul device. Dopo la riparazione i 6
member hanno la stessa identica configurazione (`permanent: true`,
`delivery_status: SUCCESS`, chiave `password` presente) dei 658 member che
entrano regolarmente fino alle 23 (es. Florentina Manole 22:08, Denise
Procacci 22:19 del 20/11). Conferma sul campo: il primo ingresso serale di
971328 / 422527 nel registro (`AccessEvent` KEYPAD_UNLOCK dopo le 19).

## Fix strutturale APPLICATO (23 nov 2026, ok di Tiziano)
Vincolo: chiamate Tuya al minimo (piano free ~26k/mese, vedi 001).

### Scoperte che hanno cambiato il progetto
- `GET /v1.1/devices/{id}/users` accetta `page_size=2000` → **tutti i ~1.100
  member (con validità e delivery_status) in UNA chiamata**. Lista ordinata dal
  più recente. La scansione completa notturna costa quindi meno di qualsiasi
  schema "solo recenti + completa settimanale" → si fa ogni notte.
- `unlock_detail` nella lista è sempre vuoto → la presenza della password resta
  una lettura per-utente (`getAssignedKeys`), come prima.
- **Orfani = duplicati da attivazioni parallele.** Webhook + pagina di successo +
  conferma mobile lanciano `syncPinToKeypad` in parallelo, ognuno crea il SUO
  member con lo stesso PIN e il DB ne tiene uno. Alla scadenza il pin-sync
  cancella quello collegato e il duplicato **resta aperto**: es. Dario
  Gianfelice (DAILY scaduto 22/11) e Gianmarco Di Marco hanno ancora un member con
  password permanente. Gli ingressi fatti col duplicato finiscono in
  `unmatchedUserIds` del registro (es. `5t09gu` la notte del 23/11).
  Campione 8 orfani: 7 con password + permanente SUCCESS. Classificazione dei 435
  orfani: **435 permanenti, 0 scaduti** → tutti da cancellare.
- Pin-sync: 14 ex iscritti con `tuyaUserId` in DB ma già assenti dal device →
  ogni notte ~4 chiamate a testa fallite (`1106 permission deny`) ≈ 56/notte.

### Cosa fa ora il codice
- `tuya-pin-health-job.ts` (cron 04:30 UTC), a fasi con tetto duro `maxCalls=400`:
  - A. scan validità (1 chiamata);
  - B. idonei con `delivery_status` FAILED, o ONGOING con utente non toccato
    da più di 2 h → `recreateTuyaMember` (delete → create → PIN → permanente),
    **max 10/notte**, procede solo se la delete riesce; codici riparati nel log.
    Non permanente ma consegnato → 1 `setUserPermanent`;
  - C. rotazione chiavi come prima, ma **senza** il ri-invio cieco del
    permanente sui sani (era ~85 chiamate/notte e creava consegne nuove che
    potevano fallire);
  - D. orfani `user_type 20` non collegati e ancora validi → `deleteTuyaUser`,
    **max 40/notte**, prima gli ex iscritti e poi i gemelli di iscritti attivi.
    Un gemello si cancella solo se il member collegato ha la password, altrimenti
    è lui che fa entrare l'iscritto. Scaduti lasciati. I member più nuovi
    dell'ultimo collegato non si toccano (potrebbero essere in creazione).
    Scan fallito → B e D saltate.
- `tuya-pin-service.ts`: `recreateTuyaMember` condivisa (job + route);
  `ensureTuyaUser` collega il member con `updateMany where tuyaUserId=null`: se
  ha vinto un'altra esecuzione, cancella il member appena creato → niente più
  duplicati.
- `tuya-pin-sync-job.ts`: non idoneo e già assente dal device → solo pulizia DB.
- Test: `tests/unit/tuya-pin-health-job.test.ts` (9 casi, inclusi recreate con
  tetto, ONGOING fresco, orfani, scan fallito).

### Costo in chiamate (misurato vs stimato)
| | Prima (log 23/11) | Dopo |
|---|---|---|
| tuya-pin-health | 173/notte | ~87/notte (1 scan + ~86 letture chiavi) |
| pin-sync delete a vuoto | ~56/notte | 0 |
| **Totale/mese** | **~6.900** | **~2.600** (−4.300) |

Una tantum: pulizia orfani ≤435 delete (+ ≤1 lettura per gemello), ~11 notti,
picco ≤~170/notte, sotto le 173 di prima. Recreate: ~6 chiamate ciascuno, attesi
0–1 a notte.

## Update 2026-11-24 — incidente risync + stop cancellazione gemelli
- ~07:56–08:01 una risync completa partita per errore (route `tuya-pin-resync` senza
  parametri riconosciuti, chiamata mentre il deploy con `?member=` non era ancora attivo)
  ha riscritto PIN + permanente a 207 iscritti ed è andata in timeout. Da quel momento
  diversi codici non aprivano (es. Salvatore Fones); 1 member FAILED (Lorenzo Ulissi).
  Riparazione: `?recreate=<codice>` sui 207, codici invariati, ~6 chiamate ciascuno.
- Il log ingressi del 24/11 mostra 7 ingressi da member NON collegati: alcuni iscritti
  entrano dal duplicato. Una password presente sul cloud per il member collegato non
  garantisce che sia arrivata alla serratura → il job health **non cancella più i
  gemelli di iscritti attivi** (`orphansTwinsKept`), solo gli orfani di ex iscritti.
- Regola: prima di chiamare una route nuova, verificare che il deploy sia attivo (mai
  cicli di tentativi sulla route di resync: senza parametri fa una risync completa).

## Update 2026-12-01 — la lettura dice SUCCESS ma il codice non va la sera
- Segnalazione (Alessia): a **Cristian Calvarese** (163912, trimestrale attivo, member
  `5acq06`) il codice «ogni tanto non funziona», verso le 21:30. Era tra i 207 del
  24/11, riparato quel giorno con `mode=pin` (che ingoia l'errore del permanente:
  `setUserPermanent(...).catch(() => {})`). Nel DB solo ingressi di giorno (25/11 e 28/11).
- `tuya-diag?mode=schedule&code=163912` → `permanent: true`, `delivery_status: SUCCESS`.
  **La lettura non è affidabile**: di default il codice non è abilitato sempre e serve
  comunque la chiamata che lo rende permanente, anche se la lettura dice che lo è già.
- Fatto: `tuya-pin-resync?mode=permanent&code=163912` (dry-run, poi `&apply=1` una volta)
  → `result: true`, 2 chiamate. In totale 4 chiamate Tuya (2 lettura + 2 scrittura).
- Regola: «non va la sera / a tratti» → riapplicare il permanente senza fidarsi della
  lettura. Procedura e storia nel README, sezione «Codice che va di giorno e non la
  sera / a tratti» (non ripetute qui).
- Da confermare sul campo: primo ingresso serale di 163912 nel registro.
- Conseguenza del fix del 23/11 (`383fea3`): il ri-invio settimanale del permanente
  (`4687b53`) è stato tolto e il job notturno ripara solo `FAILED`/`ONGOING`. Per i
  member che in lettura risultano `SUCCESS` oggi non c'è una rete automatica.
- **Decisione di Tiziano (1/12):** il ri-invio settimanale per ora NON si rimette; i
  casi si sistemano uno per uno quando vengono segnalati.

## Update 2026-12-04 — fix strutturale del permanente (approvato da Tiziano)
Descrizione completa e stati nel README («Come funziona ora»); qui solo cosa è
cambiato nel codice e perché.

### Cause trovate (dal codice; i log Vercel coprono solo ~1 giorno, nessuna prova storica)
- `syncPinToKeypad`: `enablePin` e subito `assertUserPermanent`, senza attesa. La
  serratura applica il PIN in modo asincrono → permanente prima del PIN (stesso
  difetto del 15/7, solo spostato di pochi millisecondi).
- Errori ignorati: `assertUserPermanent` (3 tentativi in 4,5 s, poi solo log) e tre
  `.catch(() => {})` (`mode=pin`, `mode=full`, riparazione chiavi del job health).
- `tuyaPinActive = true` qualunque fosse l'esito; nessuna traccia nel DB → nessun
  ritentativo (pin-sync salta gli attivi, health si fida della lettura).
- Attivazioni in parallelo senza lock (webhook + pagina di successo + app +
  riconciliazione ogni 15 minuti).
- `ensureTuyaUser` inviava un permanente anche sui member esistenti, prima del PIN.

### Cosa è cambiato
- Migrazione additiva `20261204120000_tuya_permanent_status` (enum + 5 colonne su
  `User`, nessun dato esistente modificato).
- `tuya-pin-service.ts`: `markPinWritten` (PIN scritto → `PENDING`), `sendPermanent`
  (1 chiamata, esito sempre nel DB, mai lancia), attesa `PERMANENT_WAIT_MS` = 20 s,
  `syncPinToKeypad` sotto lock (`withTuyaLockWait`, attesa max 45 s) con opzioni
  `lockHeld` e `permanent: "inline" | "defer"`. Tolto il permanente prima del PIN sui
  member esistenti; resta quello alla creazione dei member nuovi (errore loggato).
- `tuya-permanent-job.ts` + route `/api/internal/tuya-permanent/run` + cron
  `*/6 5 * * *`: PENDING e secondo invio ai SENT, 3 scritture per esecuzione a 60 s,
  stop al primo errore, 3 fallimenti → `FAILED`.
- `tuya-pin-health-job.ts`: la riparazione chiavi non invia più il permanente (lo
  lascia `PENDING`); recreate con `permanent: "defer"`; il ri-invio ai «non
  permanenti» passa da `sendPermanent`.
- `tuya-pin-resync`: `mode=permanent` e `mode=pin` salvano e restituiscono l'esito;
  `mode=full` aspetta 20 s prima del permanente (60 s tra iscritti invariati).
- Test: `tests/unit/tuya-permanent.test.ts` (23 casi) + health adeguato.

### Limiti noti
- Le attivazioni girano in `after()`: se la funzione viene chiusa prima dei 20 s il
  member resta `PENDING` e lo prende il cron (per questo il DB viene segnato prima
  dell'attesa).
- Attivazione con serratura occupata per più di 45 s: fallisce in modo esplicito
  (log `TUYA_LOCKED`) e il PIN lo scrive pin-sync la notte.
- I member precedenti al 4/12 hanno stato `null`: nessuna azione automatica.

### Deploy
1. `pnpm --filter @gestionale/db db:deploy` sul DB di produzione (solo aggiunte)
   **prima** del push: il codice nuovo legge le colonne nuove.
2. Push su `master`, verificare deploy `READY` + alias.
3. Verifica senza chiamate Tuya: `tuya-permanent?dry=1` → tutto a 0.

### Esito (4/12/2026)
- **Una tantum** (prima del deploy): permanente riapplicato ai 193 member rifatti il
  24/11 e ancora attivi (`User.updatedAt` 24/11 06:30–11:30 UTC, idonei, PIN attivo;
  esclusi `5acq06` e `5drp0e`, già fatti a mano). Ciclo locale su
  `tuya-pin-resync?mode=permanent&code=…&apply=1`, 62 s tra una scrittura e l'altra,
  nessun retry, stop al primo errore. **193 riusciti su 193, 199 chiamate Tuya**,
  11:25–14:49. Un solo stop alle 12:56 (rete del Mac: `curl (7)`, richiesta mai
  partita), ripreso dallo stesso member con l'ok di Tiziano. Nessun errore Tuya,
  nessun `2328`.
- Questi 193 restano con stato `null`: l'invio è passato dalla route manuale prima
  del deploy, quindi il DB non lo registra.
- **Deploy:** migrazione applicata (era l'unica pendente), `e549711` su `master`,
  deploy `READY` con alias, cron `tuya-permanent` registrato, `tuya-permanent?dry=1`
  → tutto a 0, zero chiamate Tuya.
- Nota pratica per `db:deploy`: lo schema vuole `DIRECT_URL`, che in
  `packages/db/.env` non c'è; va passato a runtime col valore di
  `DATABASE_URL_UNPOOLED`.
- **Da verificare:** prima notte del cron (dal DB: `tuyaPermanentStatus`, e dal log
  della route) e primi ingressi serali di Cristian (163912) e Gabriel (662130).
