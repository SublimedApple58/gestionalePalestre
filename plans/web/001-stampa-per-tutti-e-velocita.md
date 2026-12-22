# Stampa della scheda per tutti (web + app) e velocità del gestionale web

**Stato:** in produzione dal 2026-12-22, con l'ok di Tiziano. Web: `feat/stampa-per-tutti` unito a `master` (`2d15392`), deploy verificato su app.houseofmuscle.it. App: `feat/stampa-scheda` unito a `master` di `gestionale-mobile` (`e3c6a7e`) e pubblicato via OTA sul canale `production`, iOS e Android (runtime 1.0.0).

**Cosa è stato fatto, in breve.** La scheda si stampa da tutti i ruoli, dal web (anche da telefono) e dall'app, con un PDF fatto dal server. Lo staff ha la sezione «Schede». Il web ha una cornice fissa: al clic compare subito lo skeleton della sezione e i dati entrano con una transizione di 200 ms. Utenti e Accessi sono a pagine da 50 con ricerca e filtri sul server (Utenti: da 18,9 MB a 135 KB). La fase 5 (build nativa) è stata tolta: l'app si aggiorna via OTA.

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

### Velocità dopo le fasi 6-8 (build di produzione in locale, 22/12/2026, stessi script)
| Sezione | Clic → primo segno | Peso pagina | Nodi in pagina |
|---|---|---|---|
| Utenti | skeleton dopo 11–19 ms (prima: niente per 3,1 s) | 135 KB (prima 18,9 MB) | 1.480 (prima 27.000) |
| Dashboard | skeleton dopo 7–9 ms | 129 KB | 806 |
| Statistiche | skeleton dopo 9–46 ms | 63 KB | 703 |
| Accessi | skeleton subito | 112 KB (prima 304 KB) | 50 righe per pagina (prima 200) |
| Schede, Trainer, Profilo | skeleton dopo 5–11 ms | 380 / — / 54 KB | — |

- In locale il tempo di arrivo dei dati non è confrontabile (dal Mac ogni domanda al database costa circa 0,2 s): vale la tabella qui sotto, misurata in produzione.

### Velocità in produzione dopo il rilascio (app.houseofmuscle.it, 22/12/2026, stessi script, utente admin)
| Sezione | Clic → primo segno | Clic → dati | Risposta server completa | Peso pagina |
|---|---|---|---|---|
| Utenti | 10–16 ms (prima: niente per 3,1 s) | 0,37–0,88 s (prima 3,1–3,2 s) | 0,51 s (prima 2,1 s al primo byte) | 140 KB, 1.470 nodi (prima 18,9 MB, 27.000) |
| Statistiche | 7–9 ms | 0,31–0,58 s (prima 0,68 s) | 0,22 s | 68 KB |
| Dashboard | 6–7 ms | 0,31–0,35 s (prima 0,40 s) | 0,24 s (prima 0,30 s) | 115 KB |
| Accessi | — | — | 0,21 s (prima 0,26 s) | 116 KB (prima 304 KB) |
| Schede | 10 ms | 0,44 s | 0,24 s | 384 KB |

- PDF della scheda dal server in produzione: 4,5 MB, 8 s a freddo e 4 s a caldo; link firmato per l'app in 0,9 s.
- Drawer utente in produzione: aperto dopo 56 ms, dettaglio dopo 0,35–0,86 s.
- Drawer utente: aperto dopo 60–100 ms dal clic con intestazione e skeleton; prima il dettaglio di tutti i 1.200 utenti viaggiava con la pagina.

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
  - **Fase 4.** App, ramo `feat/stampa-scheda` di `gestionale-mobile` (`768d1b5`, `e3c6a7e`; unito a `master`, ramo locale cancellato). Provata a mano sul simulatore (Expo Go, iPhone 17 Pro, server web locale): dal dettaglio scheda dell'iscritto e dalle righe scheda dell'allievo (istruttore) «Stampa» scarica il PDF (2,1 MB) e apre il foglio di condivisione di iPhone, che offre «Print», «Salva su File», «Markup», «Copy»; «Print» apre il pannello di stampa A4 (4 pagine). Il tasto torna «Stampa» appena compare il foglio. Le modifiche di prova (`app.json`, `authStore.tsx`) sono state tolte; simulatore, Metro e server locale spenti.
  - **Fase 6.** Shell fissa: le pagine autenticate stanno nel gruppo `app/(shell)/` con un solo `layout.tsx` che monta `AuthenticatedShell` (utente, voci, badge certificati); la voce attiva si ricava dall'indirizzo (`navHrefForPathname`). La pagina di stampa e `checkout/{success,failure,mobile-return}` restano fuori. Un `loading.tsx` per sezione con skeleton della stessa forma (`components/skeletons/`), dati in ingresso con `.page-enter` (200 ms). Ogni pagina ha una query in meno (l'utente per la shell). Sistemato anche il titolo di «Abbonamento» che da telefono finiva sotto l'header.
  - **Fase 7.** Utenti dal server: ricerca, ordine, filtri e pagina stanno nell'indirizzo (`q`, `ordine`, `assoc`, `abb`, `cert`, `campo`, `dal`, `al`, `pagina`) e si applicano sul server (`lib/user-list.ts`, regole identiche a prima, con test). 50 righe per pagina con i soli campi della tabella, pagine numerate. Il dettaglio (pagamenti, rate, schede, documenti) si carica solo all'apertura del drawer (`utente=<id>`), che compare subito con l'intestazione e uno skeleton. In locale: HTML da 18,9 MB a 149 KB, nodi da 27.000 a 1.450. Sistemati i filtri che da telefono uscivano dallo schermo (c'era già in produzione).
  - **Fase 8.** Accessi a pagine da 50 (`components/ui/paged-list.tsx`, `pagina=` nell'indirizzo; con un periodo non c'è più il tetto di 1.000 righe). Dashboard: utente, foto, conteggio certificati e dati dei riquadri admin partono insieme, poi anteprime e foto insieme (prima erano sei passaggi in fila); il conteggio certificati è condiviso con il layout (`lib/services/shell-data.ts`). Profilo: utente e foto insieme. Statistiche: da telefono il titolo finiva sotto l'header, sistemato. Statistiche e le altre sezioni erano già una sola tornata di query. Misure «dopo» nella tabella sopra. Trovato nel giro finale e corretto: con la cornice comune, cliccando da una pagina scorsa in basso la sezione nuova restava alla stessa altezza; ora riparte dall'alto (`useScrollTopOnSectionChange` in `authenticated-shell.tsx`) e con indietro/avanti del browser resta la posizione ripristinata.
- **In corso:** niente. Tutto rilasciato il 2026-12-22.
- **Verifiche del rilascio:**
  - Anteprima Vercel (`gestionale-palestre-egebe9528`): tempi, PDF (sessione web, token dell'app, link firmato) e un salvataggio dal drawer sull'utente di prova «test test 1» (indirizzo cambiato e rimesso com'era: il drawer resta aperto, ricerca e filtri restano, riga e dettaglio si aggiornano). Restano due righe di cronologia su quell'utente.
  - Produzione: stesse prove in sola lettura, nessun errore in console né risposte 5xx.
- **Non provato:** «Aggiungi utente» (creerebbe un utente vero); l'app su un telefono Android vero e la riga scheda nel dettaglio utente dell'admin nell'app (stesso codice della riga dell'istruttore); l'OTA su un telefono vero (su EAS risultano pubblicati i gruppi `c4013b56…` iOS e `d40e9964…` Android).
- **Prossimo passo:** nessuno. Idea a parte, fuori da questo piano: portare server e database in Europa (oggi ogni richiesta dall'Italia paga circa 0,1–0,2 s di viaggio).
- **Decisioni tecniche:**
  - Istruttore: vede le schede create da lui, assegnate a lui o a un suo allievo. La copia personale solo per i suoi allievi o per le schede create da lui.
  - Lo stesso indirizzo `/schede` serve iscritto («Le mie schede») e staff («Schede»).
  - `pnpm add` in questo repo aggiorna Next, React e TypeScript (hanno `latest` nel package.json): le dipendenze nuove si aggiungono a mano nel `package.json` e poi `pnpm install --no-frozen-lockfile`.
  - `outputFileTracingIncludes`: la chiave è un glob (`/api/schede/*/pdf`, non `[id]`) e il percorso è quello dello store pnpm alla radice.
  - Le anteprime Vercel sono protette: Chromium si presenta con `VERCEL_AUTOMATION_BYPASS_SECRET`, solo verso il proprio indirizzo.
  - Utenti: i filtri girano in memoria sul server su un elenco leggero di tutti gli utenti (stesse funzioni di prima, quindi stessi risultati), poi si caricano le righe complete della sola pagina. Con 1.200 utenti costa pochi millisecondi; oltre i 10.000 conviene portarli in SQL.
  - Utenti: l'indirizzo è la verità (si può ricaricare, tornare indietro, mandare il link). Un redirect delle azioni verso `/utenti?error=…` riporta l'elenco ai valori di default e chiude il drawer.
  - App senza moduli nativi nuovi: iPhone scarica il PDF e apre il foglio di condivisione (`Share.share`); Android apre la pagina di stampa nel browser interno.
  - Limite noto: nel PDF del server le emoji non compaiono (il Chromium di Vercel non ha un font emoji); nella stampa dal browser sì.
- **File toccati (web):** `app/schede/page.tsx`, `app/schede/[id]/page.tsx`, `app/schede/[id]/stampa/{page.tsx,stampa.css}`, `components/dashboard/{staff-schede-list,scheda-print-frame,scheda-print-sheet}.tsx`, `components/layout/authenticated-shell.tsx`, `lib/navigation.ts`, `lib/services/workout-template-service.ts`, `app/globals.css`, test `scheda-print-access`, `scheda-print-sheet`, `navigation`.
- **File toccati (web, fase 3):** `app/api/schede/[id]/pdf/route.ts`, `app/api/mobile/workouts/templates/[id]/print-link/route.ts`, `lib/print-token.ts`, `lib/services/scheda-pdf-service.ts`, `next.config.ts`, `package.json`, `pnpm-lock.yaml`.
- **File toccati (web, fase 6):** `app/(shell)/layout.tsx`, `app/(shell)/*/loading.tsx`, pagine spostate in `app/(shell)/`, `components/skeletons/{sk,page-skeletons}.tsx`, `components/layout/{authenticated-shell,shell-user}.tsx`, `components/dashboard/full-list-shell.tsx`, `lib/navigation.ts`, `app/globals.css` (blocco «Skeleton e ingresso dei dati»), test `navigation`.
- **File toccati (web, fase 7):** `app/(shell)/utenti/page.tsx`, `lib/user-list.ts`, `lib/services/user-list-service.ts`, `components/dashboard/{user-management,user-edit-drawer}.tsx`, `app/globals.css` (pagine numerate, filtri da telefono, skeleton del drawer), test `user-list`.
- **File toccati (web, fase 8):** `app/(shell)/{accessi,dashboard,profilo}/page.tsx`, `app/(shell)/layout.tsx`, `components/ui/paged-list.tsx`, `lib/services/shell-data.ts`, `app/globals.css` (Statistiche da telefono, elenco a pagine).
- **File toccati (app, `gestionale-mobile`):** `src/services/schedaPrint.ts`, `src/hooks/useSchedaPrint.ts`, `src/screens/workouts/WorkoutDetailScreen.tsx`, `app/(admin)/users/[id].tsx`, `app/(instructor)/students/[id].tsx`.
- **Rami e commit:** `gestionale` → `feat/stampa-per-tutti` (da `master`@`bdaa02c`; `7461830`, `f0637e5`, `3959b85`, `f5aeefa`, `1c48182`, `d897944`, `704ad5f` (fase 6), `4b9a670` (fase 7), `6b167bc` (fase 8) `ac1a345` (scorrimento); unito a `master` con `2d15392`, ramo locale cancellato). `gestionale-mobile` → `feat/stampa-scheda` (da `master`@`ec96d11`; `768d1b5`, `e3c6a7e`; unito a `master`, ramo locale cancellato).

## Appunti per le fasi 6-8 (ricognizione, niente codice)
- La shell (`AuthenticatedShell`) oggi è dentro ogni pagina (12 file la usano) e non c'è nessun `loading.tsx`: per avere sidebar fissa e skeleton subito serve un layout condiviso (gruppo di route) che carichi utente e voci di menu una volta sola. `dashboardBadge` lo passa solo `app/dashboard/page.tsx`: nel layout va calcolato a parte.
- Le azioni server fanno `revalidatePath`/`redirect` verso `/utenti` (20 volte), `/dashboard`, `/profilo`: gli indirizzi non devono cambiare.
- `components/dashboard/user-management.tsx`: tutti i filtri sono nel browser (ricerca a token su nome, email, ruolo; ordine alfabetico o per iscrizione; associazione; abbonamento attivi/scaduti/senza, con «programmato» che non è scaduto; certificato valido/in scadenza/scaduto/senza, solo iscritti; periodo su iscrizione, fine abbonamento o scadenza certificato). Vanno portati sul server uguali. Il drawer prende la riga dalla lista (`users.find`) e l'elenco istruttori è ricavato dalla stessa lista: con le pagine servono una query a parte per gli istruttori e il dettaglio caricato all'apertura del drawer. In fondo c'è già il segnaposto `utenti-pagination`.
- In `globals.css` ci sono già 7 blocchi `prefers-reduced-motion` (non miei): non aggiungerne, e le animazioni nuove non vanno spente lì.

## Appunti tecnici
- Un solo foglio: `SchedaPrintSheet` resta l'unica impaginazione. Niente HTML duplicato nell'app (con `expo-print` in HTML il foglio verrebbe impaginato dal motore del telefono, diverso da quello del web).
- PDF dal server: Chromium senza interfaccia dentro una funzione Vercel che apre `/schede/[id]/stampa` con un token interno a scadenza breve. Da provare su un'anteprima Vercel prima di tutto il resto della fase 3. Se non regge, ripiego: l'app apre la pagina di stampa nel browser interno con il link temporaneo.
- Foglio di sistema senza moduli nuovi: su iPhone `Share.share({ url })` di React Native con il file scaricato (da provare sul simulatore); su Android apertura del PDF dal link temporaneo.
- Moduli nativi (fase 5): caricati in modo protetto, così le app già installate non si chiudono.
- I 3 test unitari che falliscono (`authenticated-shell`, `documents` certificato scaduto, `masked-access-code`) fallivano già su `master`: non dipendono da questo lavoro.
- Misure: script in scratchpad `timing.mjs` (tempi server) e `click-timing.mjs` (clic → pagina), sola lettura.
- Regole: niente `prefers-reduced-motion`, niente emoji, niente pillole decorative, niente Tuya. App: `gestionale-mobile/plans/ui/001-ui-standard.md`.
