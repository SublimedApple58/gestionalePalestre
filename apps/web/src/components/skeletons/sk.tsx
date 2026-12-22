import { type CSSProperties, type ReactNode } from "react";

/**
 * Mattoni degli skeleton. Uno skeleton ha la stessa forma della pagina che sta
 * arrivando: usa i contenitori veri (stesse classi, stessi margini) e al posto
 * dei dati mette barre `Sk` alte quanto la riga di testo che sostituiscono.
 */

type SkProps = {
  w?: number | string;
  h?: number | string;
  /** Raggio: di norma 8px, "50%" per gli avatar. */
  r?: number | string;
  className?: string;
  style?: CSSProperties;
};

export function Sk({ w = "100%", h = 14, r, className, style }: SkProps) {
  return (
    <span
      aria-hidden="true"
      className={className ? `sk ${className}` : "sk"}
      style={{ width: w, height: h, borderRadius: r, ...style }}
    />
  );
}

/** Colonna di barre con lo stesso passo. */
export function SkStack({
  gap = 8,
  className,
  style,
  children
}: {
  gap?: number;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}) {
  return (
    <span className={className ? `sk-stack ${className}` : "sk-stack"} style={{ gap, ...style }}>
      {children}
    </span>
  );
}

/** Riquadro vuoto alto quanto la card vera, con kicker e titolo. */
export function SkPanel({
  h,
  className,
  children
}: {
  h?: number;
  className?: string;
  children?: ReactNode;
}) {
  return (
    <div className={className ? `sk-panel ${className}` : "sk-panel"} style={{ minHeight: h }}>
      {children ?? (
        <SkStack gap={9}>
          <Sk w={96} h={10} />
          <Sk w={190} h={18} />
        </SkStack>
      )}
    </div>
  );
}

/** Messaggio per i lettori di schermo: le barre sono solo decorative. */
export function SkStatus() {
  return (
    <span className="sk-status" role="status">
      Caricamento in corso
    </span>
  );
}
