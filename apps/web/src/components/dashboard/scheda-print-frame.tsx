"use client";

import { useState, type ReactNode } from "react";
import { Printer, X } from "lucide-react";

/** Impaginazione degli esercizi: due colonne (meno fogli) o una colonna. */
type SheetLayout = "due" | "una";

const LAYOUT_OPTIONS: { value: SheetLayout; label: string }[] = [
  { value: "due", label: "2 colonne · meno fogli" },
  { value: "una", label: "1 colonna" }
];

/** Aspetta che le foto del foglio siano caricate, così non si stampano spazi vuoti. */
async function waitForSheetImages(timeoutMs: number): Promise<void> {
  const images = Array.from(document.querySelectorAll<HTMLImageElement>(".stampa-sheet img"));
  const pending = images
    .filter((img) => !img.complete)
    .map(
      (img) =>
        new Promise<void>((resolve) => {
          img.addEventListener("load", () => resolve(), { once: true });
          img.addEventListener("error", () => resolve(), { once: true });
        })
    );

  if (pending.length === 0) {
    return;
  }

  await Promise.race([
    Promise.all(pending),
    new Promise<void>((resolve) => window.setTimeout(resolve, timeoutMs))
  ]);
}

/**
 * Cornice a schermo della vista di stampa: barra «Stampa» (che su carta
 * sparisce, vedi stampa.css) + scelta dell'impaginazione. Il foglio vero è
 * `children` (componente server `SchedaPrintSheet`).
 */
export function SchedaPrintFrame({ children }: { children: ReactNode }) {
  const [layout, setLayout] = useState<SheetLayout>("due");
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
            </button>
          ))}
        </div>
        <div className="stampa-toolbar-actions">
          <button type="button" className="stampa-btn stampa-btn--ghost" onClick={handleClose}>
            <X size={18} aria-hidden="true" />
            Chiudi
          </button>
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
