import { type PrismaClient } from "@gestionale/db";

/**
 * Email di login: si cerca senza distinguere maiuscole/minuscole e le email
 * nuove o modificate si salvano in minuscolo.
 *
 * Le email gia' in DB NON sono state riscritte: alcune hanno maiuscole e
 * (dicembre 2026) 8 coppie di account collidono ignorando le maiuscole
 * (es. "Mario@x.it" e "mario@x.it", due persone/account distinti). Per non
 * scambiarli:
 *  1. match esatto (com'era prima: chi scrive l'email identica entra sempre);
 *  2. altrimenti match case-insensitive, ma SOLO se c'e' un unico candidato.
 *     Se ce ne sono due, nessun risultato (come prima del fix).
 */

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export async function findUserIdByLoginEmail(
  prisma: PrismaClient,
  rawEmail: string
): Promise<string | null> {
  const email = rawEmail.trim();
  if (!email) return null;

  const exact = await prisma.user.findUnique({ where: { email }, select: { id: true } });
  if (exact) return exact.id;

  const candidates = await prisma.user.findMany({
    where: { email: { equals: email, mode: "insensitive" } },
    select: { id: true },
    take: 2
  });
  const [only] = candidates;
  return candidates.length === 1 && only ? only.id : null;
}

/** true se un ALTRO utente usa gia' questa email (ignorando le maiuscole). */
export async function isEmailTaken(
  prisma: PrismaClient,
  email: string,
  excludeUserId?: string
): Promise<boolean> {
  const clash = await prisma.user.findFirst({
    where: {
      ...(excludeUserId ? { id: { not: excludeUserId } } : {}),
      email: { equals: email.trim(), mode: "insensitive" }
    },
    select: { id: true }
  });
  return clash !== null;
}
