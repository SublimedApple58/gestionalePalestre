"use client";

import { Check, Copy, Eye, EyeOff } from "lucide-react";
import { useMemo, useState } from "react";

import { IconButton } from "./icon-button";

type MaskedAccessCodeProps = {
  code: string;
  title?: string;
};

/** Codice del tastierino: nascosto finché non lo si mostra, si copia con un clic. */
export function MaskedAccessCode({ code, title = "Il tuo codice d'ingresso" }: MaskedAccessCodeProps) {
  const [isVisible, setIsVisible] = useState(false);
  const [copied, setCopied] = useState(false);

  const hiddenCode = useMemo(() => "•".repeat(code.length), [code]);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // clipboard not available
    }
  }

  return (
    <section className="ui-code">
      <h2 className="ui-section-title">{title}</h2>

      <div className="ui-code-row">
        <span className="ui-code-value" aria-label="Codice di accesso, poi premi cancelletto">
          <code className={isVisible ? "visible" : "hidden"}>{isVisible ? code : hiddenCode}</code>
          <span className="ui-code-hash" aria-hidden="true">
            #
          </span>
        </span>

        <IconButton label={isVisible ? "Nascondi codice" : "Mostra codice"} onClick={() => setIsVisible((v) => !v)}>
          {isVisible ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
        </IconButton>
        <IconButton label={copied ? "Codice copiato" : "Copia codice"} onClick={handleCopy}>
          {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
        </IconButton>
      </div>

      <p className="ui-code-hint" aria-live="polite">
        {copied ? "Codice copiato." : "Sul tastierino digita il codice e premi # per aprire."}
      </p>
    </section>
  );
}
