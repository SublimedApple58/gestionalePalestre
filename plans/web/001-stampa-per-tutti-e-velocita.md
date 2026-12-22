# Stampa della scheda per tutti (web + app) e velocità del gestionale web

**Stato:** piano approvato da Tiziano il 2026-12-22, in lavorazione sul ramo `feat/stampa-per-tutti`. Niente rilascio in produzione né OTA prima del suo ok sulle anteprime (`/tmp/hiro-anteprime/stampa-mobile/`).
Seguito di `plans/workouts/002-stampa-scheda.md` (stampa A4 dal web, già in produzione).

## Obiettivo

- **Blocco A — Stampa.** La scheda si stampa anche da telefono, da tutti i ruoli (iscritto, istruttore, admin), dal web e dall'app. Lo staff stampa dalla scheda stessa, senza passare da Utenti. Il PDF è sempre lo stesso foglio curato del web, leggero.
- **Blocco B — Velocità del web.** Al clic sulla sidebar la pagina nuova compare subito con uno skeleton, i dati entrano con una transizione morbida, Utenti è paginata dal server, le altre sezioni sono alleggerite dove serve.

## Cosa ho trovato (ricognizione del 2026-12-22)

### Stampa
- App: `expo-print` ed `expo-sharing` non ci sono. Ci sono già `expo-file-system`, `expo-web-browser`, `react-native-webview`. Il dettaglio scheda è una sola schermata per i tre ruoli (`src/screens/workouts/WorkoutDetailScreen.tsx`).
- App: `runtimeVersion` segue la versione (1.0.0). Un modulo nativo nuovo richiede una build degli store; un OTA che lo importa senza protezione farebbe chiudere le app già installate.
- Web: la pagina di stampa accetta solo admin e iscritto. Sul web **non esiste** una sezione schede per lo staff: `/schede` è solo dell'iscritto.
- Le schede sul server le creano solo admin e istruttori (181). Le «schede personali» create dall'iscritto nell'app vivono solo sul telefono: il server non le conosce.
- L'app usa token propri, il web i cookie: per aprire il foglio dall'app serve un link temporaneo firmato.

### Velocità (misure in produzione, sola lettura, utente admin)
| Sezione | Clic → pagina nuova | Risposta server | Peso pagina |
|---|---|---|---|
| Utenti | 3,1–3,2 s | 2,1 s al primo byte | 18,9 MB, 27.000 nodi |
| Statistiche | 0,68 s | 0,23 s | 58 KB |
| Dashboard | 0,40 s | 0,30 s | 101 KB |
| Accessi | — | 0,26 s | 304 KB |
| Rate, Certificati, Documenti, Associazioni, Trainer, Profilo | — | 0,18–0,23 s | 28–61 KB |

- Nessuna sezione ha uno stato di caricamento: dopo il clic non succede niente finché il server non ha risposto. Dopo una pausa la prima risposta arriva in circa 1 s.
- La shell (sidebar) è dentro ogni pagina, non in un layout comune: a ogni clic viene ricostruita.
- Utenti carica 1.222 utenti con abbonamento, pacchetto, documenti, ultimi 20 pagamenti, piani rate con tutte le rate e schede assegnate (6.210, aggiunte con la stampa del 22/12), più una foto profilo firmata per ognuno. Ricerca, filtri e pagine sono fatti nel browser.
- Server e database sono entrambi negli Stati Uniti (Vercel `iad1`, Neon `us-east-1`): ogni richiesta dall'Italia paga circa 0,1 s di viaggio. Spostarli in Europa è un lavoro a parte, fuori da questo piano.

## Fasi

### Blocco A — Stampa
1. **Web: tutti i ruoli e telefono.** La pagina di stampa accetta anche l'istruttore (le sue schede e quelle dei suoi allievi). Lo staff può stampare dalla scheda una copia senza nome. La vista a 390 px viene sistemata e provata.
2. **Web: sezione «Schede» per lo staff.** Elenco delle schede con ricerca e «Stampa» su ognuna. Resta la stampa dal drawer utente.
3. **PDF dal server.** Il server produce il PDF dal foglio già esistente (stesso aspetto ovunque, circa 4 MB) e rilascia un link temporaneo per l'app. Sul web da telefono compare «Scarica PDF».
4. **App, via OTA.** Tasto «Stampa» nel dettaglio scheda (tutti i ruoli) e sulle righe scheda di utente e allievo. Scarica il PDF e apre il foglio di sistema.
5. ~~App, build degli store.~~ **Annullata:** l'app Android non è ancora sugli store, niente build. L'app va in OTA (iOS e Android, canale production).

### Blocco B — Velocità
6. **Impalcatura.** Shell fissa, skeleton con la stessa forma dei dati veri per ogni sezione, ingresso dei dati in 150–250 ms senza salti.
7. **Utenti.** Pagine, ricerca e filtri dal server; lista con i soli campi della tabella; dettaglio caricato all'apertura del drawer.
8. **Altre sezioni.** Accessi, Dashboard, Statistiche e ritocchi alle altre; misure prima/dopo con gli stessi script.

## Decisioni prese (Tiziano, 2026-12-22)
1. Niente build degli store: l'app Android non è ancora pubblicata, gli iscritti Android usano il web dal browser del telefono. App in OTA appena pronta. Per questo la stampa e le pagine dell'iscritto sul web devono essere comode a 390 px, con «Stampa» ben visibile.
2. Stampa dalla scheda per lo staff: copia senza nome.
3. Voce «Schede» nella sidebar del web per admin e istruttori: sì.
4. Schede personali create dall'iscritto nell'app: fuori per ora.
5. Utenti: pagine numerate.
6. Procedere di fila (stampa, poi fasi 6-8) senza fermarsi tra le fasi. Verifiche minime e veloci.

## Stato
- **Fatto:**
  - Ricognizione e misure «prima».
  - **Fase 1.** Pagina di stampa aperta a tutti i ruoli (`authorizeSchedaPrint` + `loadPrintableScheda` in `workout-template-service.ts`); copia senza nome per lo staff; vista da telefono rifatta (barra in alto, «Stampa» fisso in basso); «Stampa» dell'iscritto pieno e a tutta larghezza sul telefono.
  - **Fase 2.** `/schede` per lo staff: elenco con ricerca e «Stampa» su ogni riga (`staff-schede-list.tsx`), dettaglio `/schede/[id]` aperto allo staff, voce «Schede» in sidebar e barra in basso per admin e istruttori.
  - **Fase 3.** PDF dal server: `GET /api/schede/[id]/pdf` (sessione web, Bearer dell'app o link firmato `?t=`), `lib/services/scheda-pdf-service.ts` (puppeteer-core + `@sparticuz/chromium`), `lib/print-token.ts`, `GET /api/mobile/workouts/templates/[id]/print-link` → `{ pdfUrl, pageUrl }`. Tasto «PDF» nella barra della pagina di stampa. Provato sull'anteprima Vercel: 4,7 MB, 8 pagine, 8 s a freddo e 3 s a caldo.
- **In corso:** fase 4 (app, ramo `feat/stampa-scheda` in `gestionale-mobile`): codice scritto (`src/services/schedaPrint.ts`, `src/hooks/useSchedaPrint.ts`, tasto nel dettaglio scheda e sulle righe scheda di utente/allievo), da provare sul simulatore.
- **Prossimo passo:** `npm ci` in `gestionale-mobile`, typecheck, prova su un simulatore iPhone con il server locale (`extra.apiBaseUrl` temporaneo, non da committare), catture in `/tmp/hiro-anteprime/stampa-mobile/`. Poi fase 6.
- **Decisioni tecniche:**
  - Istruttore: vede le schede create da lui, assegnate a lui o a un suo allievo. La copia personale solo per i suoi allievi o per le schede create da lui.
  - Lo stesso indirizzo `/schede` serve iscritto («Le mie schede») e staff («Schede»).
  - `pnpm add` in questo repo aggiorna Next, React e TypeScript (hanno `latest` nel package.json): le dipendenze nuove si aggiungono a mano nel `package.json` e poi `pnpm install --no-frozen-lockfile`.
  - `outputFileTracingIncludes`: la chiave è un glob (`/api/schede/*/pdf`, non `[id]`) e il percorso è quello dello store pnpm alla radice.
  - Le anteprime Vercel sono protette: Chromium si presenta con `VERCEL_AUTOMATION_BYPASS_SECRET`, solo verso il proprio indirizzo.
  - App senza moduli nativi nuovi: iPhone scarica il PDF e apre il foglio di condivisione (`Share.share`); Android apre la pagina di stampa nel browser interno.
  - Limite noto: nel PDF del server le emoji non compaiono (il Chromium di Vercel non ha un font emoji); nella stampa dal browser sì.
- **File toccati (web):** `app/schede/page.tsx`, `app/schede/[id]/page.tsx`, `app/schede/[id]/stampa/{page.tsx,stampa.css}`, `components/dashboard/{staff-schede-list,scheda-print-frame,scheda-print-sheet}.tsx`, `components/layout/authenticated-shell.tsx`, `lib/navigation.ts`, `lib/services/workout-template-service.ts`, `app/globals.css`, test `scheda-print-access`, `scheda-print-sheet`, `navigation`.

## Appunti tecnici
- Un solo foglio: `SchedaPrintSheet` resta l'unica impaginazione. Niente HTML duplicato nell'app (con `expo-print` in HTML il foglio verrebbe impaginato dal motore del telefono, diverso da quello del web).
- PDF dal server: Chromium senza interfaccia dentro una funzione Vercel che apre `/schede/[id]/stampa` con un token interno a scadenza breve. Da provare su un'anteprima Vercel prima di tutto il resto della fase 3. Se non regge, ripiego: l'app apre la pagina di stampa nel browser interno con il link temporaneo.
- Foglio di sistema senza moduli nuovi: su iPhone `Share.share({ url })` di React Native con il file scaricato (da provare sul simulatore); su Android apertura del PDF dal link temporaneo.
- Moduli nativi (fase 5): caricati in modo protetto, così le app già installate non si chiudono.
- Misure: script in scratchpad `timing.mjs` (tempi server) e `click-timing.mjs` (clic → pagina), sola lettura.
- Regole: niente `prefers-reduced-motion`, niente emoji, niente pillole decorative, niente Tuya. App: `gestionale-mobile/plans/ui/001-ui-standard.md`.
