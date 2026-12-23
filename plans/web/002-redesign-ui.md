# Redesign totale della UI del gestionale web

Ordine di Tiziano del 2026-12-23 (brief in `/tmp/hiro-anteprime/hom-redesign/brief.md`): rifare da capo tutta la UI di `apps/web`, tenendo i colori di brand e senza cambiare le funzionalità (ammesse scorciatoie e meno clic). Decisioni di design a me, nessuna approvazione intermedia, rilascio diretto in produzione a lavoro finito e verificato.

## Obiettivo

Tutte le pagine del web (login, registrazione, dashboard dei tre ruoli, utenti e drawer, accessi, rate, certificati, documenti, associazioni, trainer, schede e cornice di stampa, statistiche, profilo, abbonamento, checkout ed esiti, gate bloccanti, ogni dialog, menu, filtro, tabella e form) riprogettate su un solo sistema di token e componenti, comode a 1440 px e a 390 px. L'app mobile non si tocca. Il foglio A4 della scheda resta quello di oggi: cambia solo la cornice intorno.

## Cosa ho trovato (ricognizione del 2026-12-23)

- `app/globals.css` è un unico file di 7.803 righe, con colori e misure scritti a mano dappertutto, gradienti rossi di sfondo, pillole, eyebrow in maiuscoletto, card dentro card.
- antd è usato in 12 file (Layout, Menu, Drawer, Modal, Tabs, Button, Input, Tag, Switch, Popconfirm, Typography, message) con un tema di 190 righe e sovrascritture `!important` nel CSS.
- Controlli nativi ancora visibili: `window.confirm` (2), `input type="date"` (2), checkbox (5), `select` nel calendario (2), `type="number"` (1), `title=` come tooltip.
- Brand: rosso `#df2531`, nero, bianco (logo, landing `hom2`, app mobile usano gli stessi). Font attuale Open Sans.
- Test: i test e2e (`test:e2e:fe`, `test:e2e:be`) scrivono nel database e, senza `DATABASE_URL_TEST`, userebbero quello di produzione: **non si lanciano**. Si usano typecheck, lint, test unitari, build e Playwright in sola lettura con sessioni coniate in locale.
- In locale `.env.local` punta al database di produzione: server di sviluppo acceso con Tuya, SumUp, Resend e OpenAI spenti, solo letture.

## Direzione di design

- **Tono:** asciutto e sportivo, da prodotto fatto a mano. Superfici piatte quasi nere, righe sottili, tanto spazio, nessun gradiente né bagliore. Il rosso di brand è un accento raro: azione principale, voce attiva, stato che chiede attenzione.
- **Tipografia:** una sola famiglia variabile, Archivo. Titoli di pagina e numeri grandi in versione larga e pesante (riprende le lettere del logo); testo e tabelle in larghezza normale con cifre tabellari. Niente maiuscoletto come titolo, niente eyebrow.
- **Gerarchia:** un protagonista per pagina, il resto in righe e sezioni tipografiche. Le card restano solo dove contengono davvero qualcosa (dialog, drawer, foglio).
- **Stati:** punto colorato più testo, mai pillole.
- **Componenti unici** in `components/ui/`, con altezze, raggi e padding presi dai token: Button, IconButton, Field (input, textarea, numero), Select, DatePicker, Checkbox, Switch, Segmented, Tabs, Dialog, ConfirmDialog, Drawer, Menu, Tooltip, Toast, Table, Pagination, Avatar, Status, EmptyState, PageHeader, Section, Skeleton. Base accessibile: Radix (senza stile) al posto di antd, che esce dal progetto.
- **Movimento:** 200–300 ms, easing morbido, niente rimbalzi; skeleton immediato al clic e ingresso morbido dei dati restano. Nessun `prefers-reduced-motion`.
- **Scorciatoie:** ⌘K / Ctrl+K apre la ricerca (utenti e sezioni), `/` mette il fuoco sulla ricerca della pagina, `G` poi lettera per cambiare sezione, `Esc` chiude, `N` per «nuovo» dove esiste.

## Fasi

Cambio di programma di Tiziano (2026-12-23, dopo la fase 1): vuole vedere il nuovo online al più presto. Niente rilascio unico: si rilascia a blocchi, ognuno in produzione appena pronto. Verifiche essenziali (typecheck, build, giro veloce sull'anteprima in sola lettura), poche catture.

1. **Fondamenta e cornice.** Token, base, font, componenti unici, cornice (sidebar, header e barra da telefono), ricerca ⌘K e scorciatoie. Il vecchio CSS resta in `legacy.css` finché le pagine non sono rifatte.
2. **Utenti.** Elenco, ricerca e filtri, «Aggiungi utente», drawer con tutte le sue schede.
3. **Dashboard e rilascio 1.** Dashboard dei tre ruoli. Poi **in produzione** il primo blocco: cornice + Utenti + Dashboard. Le pagine non ancora rifatte restano usabili dentro la cornice nuova.
4. **Sezioni dello staff e rilascio 2.** Accessi, Rate, Certificati, Documenti, Associazioni; Statistiche, Personal trainer, Schede (elenco, dettaglio, cornice di stampa). In produzione.
5. **Area iscritto, accesso e rilascio 3.** Profilo, documenti personali e onboarding, Abbonamento e checkout con gli esiti, gate (regolamenti, mandato SEPA), compleanno; login, registrazione, password dimenticata, pagine legali, «non autorizzato». In produzione.
6. **Pulizia e rilascio finale.** Via antd e il CSS legacy, giro a 390 px e a 1440 px, tastiera e fuoco, test unitari, pulizia (catture, rami, server). In produzione.

## Regole di lavoro

- Ramo `feat/redesign-ui` da `master`. Commit a fine fase. Rilascio a blocchi (fasi 3, 4, 5, 6): typecheck, build, giro veloce sull'anteprima Vercel, merge su `master`, push, deploy controllato su app.houseofmuscle.it. Dopo ogni rilascio il ramo riparte da `master`.
- Solo letture su database, anteprima e produzione: nessun salvataggio, creazione o pagamento di prova; niente Tuya; niente API a pagamento.
- `uptime` prima di build e Playwright, un solo server per volta, tutto spento a fine lavoro. Disco: circa 8 GB liberi.
- Mai `pnpm add`: dipendenze a mano nel `package.json`, poi `pnpm install --no-frozen-lockfile` e controllo del diff del lock.
- A fine fase: 2–3 catture a 1440 px in `/tmp/hiro-anteprime/hom-redesign/`.

## Stato

- **Fatto:**
  - Ricognizione, catture dello stato di partenza, ramo creato, piano scritto.
  - **Fase 1.** Token (`styles/tokens.css`), base, CSS dei componenti (`ui.css`, `overlays.css`, `layout.css`, `shell.css`), carattere Archivo. Componenti unici in `components/ui/`: `button` (Button, ButtonLink), `icon-button`, `tooltip`, `kbd`, `field` (Field, Input, Textarea), `inputs` (PasswordInput, SearchInput), `select` (Select, Combobox), `date-picker` (Calendar, DatePicker, DateRangePicker), `checkbox` (Checkbox, Switch), `segmented`, `tabs`, `dialog` (Dialog, Drawer), `confirm` (useConfirm), `menu` (Menu, Popover), `toast-provider` (stessa API di prima, senza antd), `user-avatar`, `status` (Status, Notice, EmptyState), `page` (Page, PageHeader, Section, ArrowLink), `paged-list`. Cornice nuova (`authenticated-shell.tsx`): colonna a sinistra con marchio, «Cerca ⌘K», voci con segno rosso che scorre, account con menu; da telefono barra in alto e barra in basso (tolto il menu laterale, era un doppione). Ricerca rapida ⌘K (`command-palette.tsx` + `GET /api/utenti/cerca`, sola lettura, solo admin) e scorciatoie (`shortcuts.tsx`: `/`, `G` + lettera, `N`, `?`). Il vecchio foglio è `styles/legacy.css`; le pagine vecchie girano dentro la cornice nuova finché non vengono rifatte. Typecheck pulito, test unitari della cornice riscritti.
  - **Fase 2 (Utenti).** `user-management.tsx`: titolo con il conteggio, ricerca (`/`), ordine e filtri come select senza bordo su una riga (prima erano cinque righe di segmenti), periodo con scorciatoie pronte (ultimi/prossimi 7 e 30 giorni, questo mese), «Azzera filtri», tabella con nome+email, stato dell'abbonamento e dei documenti come punto e testo; tutta la riga apre la scheda (prima serviva il tasto «Modifica»); da telefono la tabella diventa un elenco. «Aggiungi utente» (`N`) in un dialog nostro che si chiude da solo a utente creato. `user-edit-drawer.tsx` e schede (`user-profile-section`, `admin-documents-tab`, `user-access-log-list`, `user-audit-log-list`, `drawer-list-skeleton`) sui componenti nuovi: schede che restano montate dopo la prima visita, dati come coppie etichetta/valore, telefono cliccabile, conferma nostra al posto di `confirm()`, «Elimina utente» in fondo a Dettagli con conferma. CSS in `styles/pages/utenti.css`. Nuovi: `SubmitButton`, `Tabs keepMounted`, `Section size="sm"`, `Select active`.
  - **Fase 3 (Dashboard e rilascio 1).** Dashboard admin su due colonne: a sinistra ciò che chiede un'azione, in ordine d'urgenza (certificati da controllare, rate in sofferenza, documenti da validare, associazioni e certificati in scadenza, iscritti poco attivi), a destra codice personale, compleanni, ultimi ingressi; da telefono una colonna sola. «Apri porta» in testa per lo staff. Istruttore: allievi, piano settimanale, codice. Iscritto: codice d'ingresso in cima, «Il tuo accesso» come coppie etichetta/valore, piano settimanale; senza accesso, un titolo e un solo bottone. Elenchi interi (`/rate`, `/documenti`, `/certificati`, `/associazioni`, `/accessi`) con la stessa testata (`DashList` senza limite, link «Dashboard») e le stesse righe; ogni riga di scadenze/ingressi apre la scheda utente. Rifiuto e «Da rifare» di un documento in una finestra con il motivo (`document-review-actions.tsx`); periodo degli ingressi con `DateRangePicker` e scorciatoie. Skeleton di dashboard ed elenchi rifatti. CSS in `styles/pages/dashboard.css`. Tolti `/kit`, `dash-see-all.tsx`, `access-date-range.tsx`. **Rilascio 1 in produzione il 23/12** (commit `bdc488a` su `master`): typecheck, build, giro in sola lettura sulla build di produzione in locale (tre ruoli, 1440 e 390, pagine rifatte e non), anteprima Vercel «Ready».
- **In corso:** fase 4 (sezioni dello staff, poi rilascio 2).
- **Prossimo passo:** fase 4 — rifare, in quest'ordine, `/statistiche`, `/trainer` (Personal trainer), `/schede` (elenco, dettaglio, editor, foglio di stampa). Per ognuna: pagina in `app/(shell)/<sezione>/`, componenti che usa, skeleton in `page-skeletons.tsx`, CSS in `styles/pages/<sezione>.css`. Poi rilascio 2 come il primo: typecheck, test, build, giro in sola lettura sulla build locale, push del ramo (anteprima Vercel), merge `--ff-only` su `master`, push, controllo del deploy.
- **Decisioni (e perché):**
  - Tema scuro unico: è l'identità del marchio (logo, sito, app).
  - Archivo al posto di Open Sans nel gestionale: la versione larga riprende il logo; Open Sans resta solo sul foglio di stampa A4.
  - Radix (`radix-ui` 1.9.1) al posto di antd: fuoco, tastiera e posizionamento solidi, stile tutto nostro, bundle più leggero. Il lock ha solo aggiunte.
  - CSS semplice diviso per area in `src/styles/`, classi con prefisso `ui-` per i componenti e `shell-` per la cornice; nessun valore di colore o misura fuori dai token.
  - Stati con punto colorato e testo (`Status`), mai pillole. Il contatore nella sidebar è un numero rosso (la classe resta `nav-badge` per il test).
  - Conferme positive («Approva», «Pagata») con il bottone chiaro `inverse`; il rosso resta all'azione principale e a ciò che elimina.
  - Le date si possono scrivere a mano (`gg/mm/aaaa`) oltre che scegliere dal calendario: più comodo per le date di nascita.
  - Nel drawer la «Scadenza» di «Gestione abbonamento» parte vuota (prima il vecchio calendario la preimpostava a oggi anche se facoltativa: bastava un clic su «Aggiorna date» per scrivere una scadenza a oggi). Le altre date partono da oggi come prima.
  - Nel drawer i salvataggi di sezione sono bottoni neutri: il rosso resta a «Salva anagrafica» e a ciò che elimina o disattiva.
  - Rilascio a blocchi (deciso da Tiziano il 23/12 dopo la fase 1): prima cornice + Utenti + Dashboard, poi il resto.
- **Da ricordare:**
  - L'anteprima Vercel è dietro l'accesso Vercel (SSO): non si apre con Playwright. Il controllo delle pagine si fa sulla build di produzione in locale (`next build` + `next start -p 3100` con le integrazioni spente), che usa lo stesso database; dell'anteprima si controlla che sia «Ready». Niente link di condivisione né sessioni coniate per i domini pubblici.
  - La pagina 404 è quella bianca di Next: da rifare con il resto dell'accesso (fase 5).
  - `AntdProvider` resta nel layout finché l'ultima pagina con antd non è rifatta (fase 6); per ora il suo tema usa Archivo.
  - Test unitari a fine fase 3: 151 passati, 1 fallito: `documents.test.ts` («certificato medico scaduto come mancante»), che fallisce anche su `master` prima del redesign: è logica, non UI; da segnalare a fine lavoro senza cambiare il comportamento. Lint: restano errori solo in file non ancora rifatti (`custom-calendar`, `birthday-celebration`, `subscriber-document-onboarding`, `policy-gate`, `register-form`, pagine legali).
  - Niente Prettier nel repo: il codice si formatta a mano come il resto.
- **File toccati:** (fasi 1-3) `plans/web/002-redesign-ui.md`; `apps/web/package.json`, `pnpm-lock.yaml`; `apps/web/src/styles/*` (nuovi; `legacy.css` è l'ex `app/globals.css`); `apps/web/src/app/{layout.tsx,fonts.ts}`, `app/(shell)/layout.tsx`, `app/api/utenti/cerca/route.ts`; `components/ui/*` (nuovi e `toast-provider`, `user-avatar`, `paged-list` riscritti), `components/layout/{authenticated-shell,command-palette,shortcuts}.tsx`, `components/providers/ui-providers.tsx`; `lib/{cx.ts,antd-theme.ts}`; test `authenticated-shell`, `nav-badge`, `masked-access-code`, `certificate-review-hero`; `components/dashboard/*` (Utenti, scheda utente, dashboard e sue sezioni), `components/skeletons/page-skeletons.tsx`, `components/ui/{masked-access-code,weekly-plan-form,submit-button}.tsx`, `app/(shell)/{dashboard,accessi}/page.tsx`.
- **Strumenti di lavoro (fuori dal repo: copia in `/tmp/hiro-anteprime/hom-redesign/tools/`; il file `sessions.json` con i cookie resta solo nello scratchpad della sessione e si rigenera con `node --env-file=.env.local <tools>/mint.mjs <tools>/sessions.json` da `apps/web`):** `tools/mint.mjs` conia i cookie di sessione locali (`authjs.session-token`, JWT firmato con `AUTH_SECRET`, sale `authjs.session-token`) per admin, istruttore e iscritto, in sola lettura; `tools/shot.mjs` fa le catture con Playwright. Server locale: da `apps/web`, `next dev -p 3100` con `TUYA_CLIENT_ID`, `TUYA_CLIENT_SECRET`, `TUYA_DEVICE_ID`, `TUYA_BASE_URL`, `SUMUP_API_KEY`, `RESEND_API_KEY`, `OPENAI_API_KEY`, `CRON_SECRET` vuote e `AUTH_URL=http://localhost:3100`.
