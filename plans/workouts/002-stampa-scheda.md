# Stampa della scheda di allenamento con le foto — Web

**Stato:** implementato il 2026-12-22 sul ramo `feat/stampa-scheda`. **Non rilasciato**: serve l'ok di Tiziano sulle anteprime.

## Perché

La reception stampa la scheda agli iscritti più anziani che non usano l'app. Sulla carta servono: foto di ogni esercizio, testo grande, alto contrasto, poco inchiostro.

## Cosa è stato fatto

### Vista di stampa — `/schede/[id]/stampa`
- Route fuori dalla shell (`app/schede/[id]/stampa/page.tsx` + `stampa.css`, importato solo lì).
- Solo `window.print()` e CSS: nessuna libreria PDF.
- `SchedaPrintSheet` (server) è il foglio A4; `SchedaPrintFrame` (client) è la barra a schermo con «Stampa», «Chiudi» e la scelta dell'impaginazione. In stampa la barra sparisce.
- Contenuto: logo per carta bianca (`public/logo-print.png`, ricavato da `logo.jpeg` che è bianco su nero), nome iscritto, nome scheda, data di assegnazione, data di aggiornamento, istruttore, descrizione; poi i giorni e, per ogni esercizio, foto + nome + serie / ripetizioni / recupero + note.
- Le serie consecutive identiche sono raggruppate (`groupSetsForPrint` in `lib/workouts.ts`): «3 serie da 10» invece di tre righe uguali.

### Regole di impaginazione
- A4 verticale, margini 13 mm. La regola `@page` è scritta dal componente perché il piè di pagina porta «House of Muscle · iscritto · scheda» e «Pagina X di Y».
- Ogni giorno comincia su un foglio nuovo; un esercizio non si spezza mai tra due pagine.
- Foto tutte nella stessa cornice 3:4 con angoli arrotondati, ritagliate al centro. Quasi tutte le foto del catalogo sono verticali 3:4; le rare orizzontali perdono i lati.
- Esercizio senza foto: nessun riquadro, il testo usa tutta la larghezza.
- Nessuno sfondo pieno: nero per il testo, filetti grigi, rosso del marchio solo per piccoli accenti.
- Due impaginazioni: **2 colonne** (predefinita) e **1 colonna**. Su una scheda vera di 4 giorni e 41 esercizi: 8 pagine contro 12. Con 2 colonne un giorno sta su un foglio fronte/retro.

### Foto rimpicciolite per la stampa
- Le foto originali sono larghe 2000 px: sul foglio passano dall'ottimizzatore immagini di Next (`/_next/image`, larghezza 828 px, lato lungo circa 1100). Il PDF della scheda di prova scende da 31 MB a 4,7 MB, stessa resa sulla carta.
- `next.config.ts`: l'ottimizzatore accetta solo le foto del bucket R2 sotto `exercises/`.
- Le foto devono arrivare **in JPEG**: nel PDF un JPEG entra com'è, un WebP viene ricodificato senza compressione (provato: 39 MB). Per questo `SchedaPrintPhoto` le scarica con `fetch` e `Accept: image/jpeg` e le mostra da un blob, invece di usare un `<img>` diretto (che riceverebbe WebP).
- `formats: []` in `next.config.ts` darebbe lo stesso risultato in locale, ma Vercel rifiuta la build (`invalid_img_formats`): non usarlo.
- Per la stampa le foto sono firmate a inizio giornata UTC e valide 48 ore (`getPrintableScheda`): l'URL resta uguale tutto il giorno e l'ottimizzatore usa la cache invece di rifare le immagini a ogni apertura.
- Se la foto rimpicciolita non si carica, `SchedaPrintPhoto` ripiega sull'originale.

### Chi può stampare
- **Iscritto**: solo le schede assegnate a lui (`?utente` ignorato).
- **Admin / reception**: la scheda dell'iscritto indicato in `?utente=<id>`, e solo se gli è assegnata.
- Istruttore → `/unauthorized`; non autenticato → `/login`; ogni altro caso → 404.
- Servizio: `getPrintableScheda` in `workout-template-service.ts`.

### Da dove si arriva
- Dettaglio scheda dell'iscritto (`member-scheda-detail.tsx`): pulsante «Stampa» nell'intestazione.
- Drawer utente in `/utenti`: nuova scheda «Schede» con l'elenco delle schede assegnate e «Stampa» per ognuna. Prima la reception non aveva nessun punto sul web da cui vedere le schede di un iscritto. `tabBarGutter` ridotto perché sette schede stessero nel drawer.

### Altro
- `app/fonts.ts`: il font Open Sans è ora condiviso tra il layout e la vista di stampa.

## Verifiche
- Test: `tests/unit/workouts-print.test.ts`, `tests/unit/scheda-print-sheet.test.tsx`.
- PDF reale generato in locale con Playwright (sessione autenticata) su una scheda con 35 foto: nessuna foto mancante, interruzioni di pagina corrette.
- Permessi provati per admin, iscritto, altro iscritto, istruttore, non autenticato.

## Limiti noti
- Nessuna scheda reale usa oggi note, RIR o serie speciali: quella parte è coperta solo dai test e da una prova con dati finti.
- Il piè di pagina con numero di pagina usa i margin box di `@page` (Chrome/Edge recenti); negli altri browser semplicemente non compare.
