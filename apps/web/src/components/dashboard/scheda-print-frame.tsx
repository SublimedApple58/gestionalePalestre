"use client";

import { useState, type ReactNode } from "react";
import { FileDown, Printer, X } from "lucide-react";

/** Impaginazione degli esercizi: due colonne (meno fogli) o una colonna. */
type SheetLayout = "due" | "una";

/** `hint` si vede solo dove c'è spazio (non sul telefono). */
const LAYOUT_OPTIONS: { value: SheetLayout; label: string; hint?: string }[] = [
  { value: "due", label: "2 colonne", hint: "meno fogli" },
  { value: "una", label: "1 colonna" }
];

/**
 * Aspetta che le foto del foglio siano caricate, così non si stampano spazi
 * vuoti. Controlla a intervalli (e non una volta sola) perché una foto che
 * fallisce riparte dall'originale: vedi SchedaPrintPhoto.
 */
async function waitForSheetImages(timeoutMs: number): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  const allLoaded = () =>
    Array.from(document.querySelectorAll<HTMLImageElement>(".stampa-sheet img")).every(
      (img) => img.complete && !img.hasAttribute("data-pending")
    );

  while (!allLoaded() && Date.now() < deadline) {
    await new Promise<void>((resolve) => window.setTimeout(resolve, 150));
  }
}

/**
 * Cornice a schermo della vista di stampa: barra «Stampa» (che su carta
 * sparisce, vedi stampa.css) + scelta dell'impaginazione. Il foglio vero è
 * `children` (componente server `SchedaPrintSheet`).
 */
type SchedaPrintFrameProps = {
  children: ReactNode;
  initialLayout?: SheetLayout;
  /** Indirizzo del PDF fatto dal server (stesso foglio), senza `layout`. */
  pdfHref?: string;
};

export function SchedaPrintFrame({ children, initialLayout = "due", pdfHref }: SchedaPrintFrameProps) {
  const [layout, setLayout] = useState<SheetLayout>(initialLayout);
  const pdfUrl = pdfHref
    ? `${pdfHref}${pdfHref.includes("?") ? "&" : "?"}layout=${layout}`
    : null;
  const [preparing, setPreparing] = useState(false);

  async function handlePrint() {
    setPreparing(true);
    try {
      await waitForSheetImages(8000);
    } finally {
      setPreparing(false);
    }
    window.print();
  }

  function handleClose() {
    // Aperta in una nuova scheda del browser → si chiude; altrimenti torna indietro.
    if (window.history.length > 1) {
      window.history.back();
      return;
    }
    window.close();
  }

  return (
    <div className="stampa-desk" data-layout={layout}>
      <div className="stampa-toolbar">
        <div className="stampa-toolbar-format" role="group" aria-label="Impaginazione">
          <span className="stampa-toolbar-label">Foglio A4</span>
          {LAYOUT_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              className="stampa-seg"
              aria-pressed={layout === option.value}
              onClick={() => setLayout(option.value)}
            >
              {option.label}
              {option.hint ? <span className="stampa-seg-hint"> · {option.hint}</span> : null}
            </button>
          ))}
        </div>
        <div className="stampa-toolbar-actions">
          <button
            type="button"
            className="stampa-btn stampa-btn--ghost stampa-btn--close"
            onClick={handleClose}
            aria-label="Chiudi"
          >
            <X size={18} aria-hidden="true" />
            <span className="stampa-btn-label">Chiudi</span>
          </button>
          {pdfUrl ? (
            <a
              className="stampa-btn stampa-btn--ghost stampa-btn--pdf"
              href={pdfUrl}
              target="_blank"
              rel="noopener"
              aria-label="Apri il PDF"
            >
              <FileDown size={18} aria-hidden="true" />
              <span className="stampa-btn-label">PDF</span>
            </a>
          ) : null}
          <button
            type="button"
            className="stampa-btn stampa-btn--primary"
            onClick={handlePrint}
            disabled={preparing}
          >
            <Printer size={20} aria-hidden="true" />
            {preparing ? "Carico le foto…" : "Stampa"}
          </button>
        </div>
      </div>
      {children}
    </div>
  );
}
