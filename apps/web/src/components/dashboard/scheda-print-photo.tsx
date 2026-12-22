"use client";

import { useEffect, useRef } from "react";

type SchedaPrintPhotoProps = {
  /** Foto rimpicciolita dall'ottimizzatore immagini (stampa leggera). */
  src: string;
  /** Foto originale: si usa se quella rimpicciolita non si carica. */
  fallbackSrc: string;
  alt: string;
};

function showOriginal(img: HTMLImageElement, fallbackSrc: string) {
  if (img.getAttribute("src") !== fallbackSrc) {
    img.src = fallbackSrc;
  }
}

/**
 * Foto di un esercizio sul foglio di stampa. Se la versione rimpicciolita non
 * arriva (ottimizzatore non configurato o non disponibile) ripiega
 * sull'originale: sulla carta non deve mai restare un buco.
 */
export function SchedaPrintPhoto({ src, fallbackSrc, alt }: SchedaPrintPhotoProps) {
  const ref = useRef<HTMLImageElement>(null);

  // L'errore può arrivare prima dell'idratazione: in quel caso onError non scatta.
  useEffect(() => {
    const img = ref.current;
    if (img && img.complete && img.naturalWidth === 0) {
      showOriginal(img, fallbackSrc);
    }
  });

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={ref}
      src={src}
      alt={alt}
      className="stampa-ex-photo"
      onError={(event) => showOriginal(event.currentTarget, fallbackSrc)}
    />
  );
}
