"use client";

import { useEffect, useRef } from "react";

type SchedaPrintPhotoProps = {
  /** Foto rimpicciolita dall'ottimizzatore immagini (stampa leggera). */
  src: string;
  /** Foto originale: si usa se quella rimpicciolita non si carica. */
  fallbackSrc: string;
  alt: string;
};

/** Finché c'è questo attributo la foto non è pronta: «Stampa» aspetta. */
const PENDING_ATTRIBUTE = "data-pending";

function showOriginal(img: HTMLImageElement, fallbackSrc: string) {
  if (img.getAttribute("src") === fallbackSrc) {
    // Nemmeno l'originale si carica: non c'è altro da aspettare.
    img.removeAttribute(PENDING_ATTRIBUTE);
    return;
  }
  img.src = fallbackSrc;
}

/**
 * Foto di un esercizio sul foglio di stampa.
 *
 * La versione rimpicciolita va chiesta con `Accept: image/jpeg`: un `<img>`
 * normale riceverebbe un WebP, che nel PDF viene ricodificato senza
 * compressione (una scheda da 5 MB ne peserebbe 39). Per questo la foto è
 * scaricata con `fetch` e mostrata da un blob. Se qualcosa va storto si ripiega
 * sull'originale: sulla carta non deve mai restare un buco.
 */
export function SchedaPrintPhoto({ src, fallbackSrc, alt }: SchedaPrintPhotoProps) {
  const ref = useRef<HTMLImageElement>(null);

  useEffect(() => {
    const img = ref.current;
    if (!img) {
      return;
    }

    let cancelled = false;
    let objectUrl: string | null = null;

    img.setAttribute(PENDING_ATTRIBUTE, "");
    fetch(src, { headers: { Accept: "image/jpeg" } })
      .then((response) => {
        if (!response.ok) {
          throw new Error(`Foto ridotta non disponibile (${response.status})`);
        }
        return response.blob();
      })
      .then((blob) => {
        if (cancelled) {
          return;
        }
        objectUrl = URL.createObjectURL(blob);
        img.src = objectUrl;
      })
      .catch(() => {
        if (!cancelled) {
          showOriginal(img, fallbackSrc);
        }
      });

    return () => {
      cancelled = true;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [src, fallbackSrc]);

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={ref}
      alt={alt}
      className="stampa-ex-photo"
      data-pending=""
      onLoad={(event) => event.currentTarget.removeAttribute(PENDING_ATTRIBUTE)}
      onError={(event) => showOriginal(event.currentTarget, fallbackSrc)}
    />
  );
}
