"use client";

import { useState, type ReactNode } from "react";
import { FileDown, Printer, X } from "lucide-react";

import { Button, ButtonLink } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";
import { Segmented } from "@/components/ui/segmented";

/** Impaginazione degli esercizi: due colonne (meno fogli) o una colonna. */
type SheetLayout = "due" | "una";

const LAYOUT_OPTIONS: { value: SheetLayout; label: string }[] = [
  { value: "due", label: "2 colonne" },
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
        <IconButton label="Chiudi" onClick={handleClose}>
          <X aria-hidden="true" />
        </IconButton>
        <Segmented
          label="Impaginazione del foglio A4"
          value={layout}
          onValueChange={setLayout}
          options={LAYOUT_OPTIONS}
          className="stampa-layout"
          block
        />
        <span className="stampa-toolbar-space" />
        {pdfUrl ? (
          <ButtonLink href={pdfUrl} external target="_blank" rel="noopener" icon={<FileDown aria-hidden="true" />}>
            PDF
          </ButtonLink>
        ) : null}
        <Button
          variant="primary"
          className="stampa-print"
          icon={<Printer aria-hidden="true" />}
          loading={preparing}
          onClick={handlePrint}
        >
          {preparing ? "Carico le foto…" : "Stampa"}
        </Button>
      </div>
      {children}
    </div>
  );
}
