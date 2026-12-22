import { SignJWT, jwtVerify } from "jose";

import type { SchedaPrintTarget } from "@/lib/services/workout-template-service";

/**
 * Link di stampa firmati: aprono UNA scheda (ed eventualmente la copia di UN
 * iscritto) senza sessione, per pochi minuti. Servono a due cose:
 * - al server, per aprire la pagina di stampa con Chromium e farne il PDF;
 * - all'app, che usa token propri e non i cookie del web.
 * Chi firma ha già controllato i permessi (authorizeSchedaPrint).
 * Audience dedicata: non sono scambiabili con sessioni web o token dell'app.
 */
const PRINT_AUDIENCE = "scheda-print";
const PRINT_ISSUER = "gestionale-palestre";

/** Durata del link dato all'app: il tempo di scaricare o aprire il PDF. */
export const PRINT_LINK_TTL_SECONDS = 10 * 60;
/** Durata del token usato dal server per aprire la pagina: una sola stampa. */
export const PRINT_INTERNAL_TTL_SECONDS = 2 * 60;

function getSecretBytes(): Uint8Array {
  const raw = process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET;
  if (!raw) {
    throw new Error("AUTH_SECRET (o NEXTAUTH_SECRET) non configurato.");
  }
  return new TextEncoder().encode(raw);
}

export async function signPrintToken(
  target: SchedaPrintTarget,
  ttlSeconds: number
): Promise<string> {
  return new SignJWT({ tid: target.templateId, mid: target.memberId })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuer(PRINT_ISSUER)
    .setAudience(PRINT_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(`${ttlSeconds}s`)
    .sign(getSecretBytes());
}

/** Restituisce cosa stampare, o `null` se il token è scaduto, falso o di un'altra scheda. */
export async function verifyPrintToken(
  token: string,
  templateId: string
): Promise<SchedaPrintTarget | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretBytes(), {
      issuer: PRINT_ISSUER,
      audience: PRINT_AUDIENCE
    });
    if (payload.tid !== templateId) {
      return null;
    }
    const memberId = typeof payload.mid === "string" && payload.mid.length > 0 ? payload.mid : null;
    return { templateId, memberId };
  } catch {
    return null;
  }
}
