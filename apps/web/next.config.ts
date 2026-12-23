import type { NextConfig } from "next";

/**
 * L'ottimizzatore immagini di Next (`/_next/image`) serve solo a rimpicciolire
 * le foto esercizio per la stampa della scheda: accetta soltanto le foto del
 * nostro bucket R2 sotto `exercises/`. La query resta libera perché gli URL
 * sono presigned (la firma cambia).
 *
 * Non impostare `formats: []` per avere JPEG: in locale funziona, ma Vercel
 * rifiuta la build (`invalid_img_formats`). Il JPEG lo chiede la pagina con
 * `Accept: image/jpeg` (vedi scheda-print-photo.tsx).
 */
function exercisePhotoPatterns(): NonNullable<NonNullable<NextConfig["images"]>["remotePatterns"]> {
  const endpoint = process.env.R2_ENDPOINT;
  const bucket = process.env.R2_BUCKET;

  if (!endpoint || !bucket) {
    return [];
  }

  try {
    return [
      {
        protocol: "https",
        hostname: new URL(endpoint).hostname,
        pathname: `/${bucket}/exercises/**`
      }
    ];
  } catch {
    return [];
  }
}

const nextConfig: NextConfig = {
  transpilePackages: ["@gestionale/db"],
  // Chromium per il PDF della scheda: non va impacchettato, e il suo binario
  // compresso deve finire nella funzione che lo usa.
  serverExternalPackages: ["@sparticuz/chromium", "puppeteer-core"],
  // Con pnpm il pacchetto vero sta nello store alla radice del monorepo: il
  // collegamento in apps/web/node_modules da solo non basta al tracciamento.
  outputFileTracingIncludes: {
    // La chiave è un glob: "[id]" verrebbe letto come classe di caratteri.
    "/api/schede/*/pdf": [
      "../../node_modules/.pnpm/@sparticuz+chromium@*/node_modules/@sparticuz/chromium/bin/**"
    ],
    // Export PDF dell'elenco Utenti: stesso Chromium.
    "/api/utenti/pdf": [
      "../../node_modules/.pnpm/@sparticuz+chromium@*/node_modules/@sparticuz/chromium/bin/**"
    ]
  },
  images: {
    remotePatterns: exercisePhotoPatterns()
  }
};

export default nextConfig;
