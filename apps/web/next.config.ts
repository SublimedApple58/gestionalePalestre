import type { NextConfig } from "next";

/**
 * L'ottimizzatore immagini di Next (`/_next/image`) serve solo a rimpicciolire
 * le foto esercizio per la stampa della scheda: accetta soltanto le foto del
 * nostro bucket R2 sotto `exercises/`. La query resta libera perché gli URL
 * sono presigned (la firma cambia).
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
  images: {
    // Nessuna conversione in WebP: le foto restano JPEG, che nel PDF di stampa
    // entra così com'è (un WebP verrebbe ricodificato senza compressione).
    formats: [],
    remotePatterns: exercisePhotoPatterns()
  }
};

export default nextConfig;
