import { NextResponse, type NextRequest } from "next/server";
import { db, UserRole, type Prisma } from "@gestionale/db";

import { auth } from "@/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_RESULTS = 8;

/**
 * GET /api/utenti/cerca?q=
 * Auth: sessione web, solo admin. Sola lettura.
 * Ricerca veloce per la finestra ⌘K: ogni parola deve comparire in nome,
 * cognome o email (stessa regola della ricerca di «Utenti»). Torna pochi
 * campi e al massimo otto righe.
 */
export async function GET(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "UNAUTHENTICATED" }, { status: 401 });
  }

  const me = await db.user.findUnique({ where: { id: session.user.id }, select: { role: true } });
  if (!me || me.role !== UserRole.ADMIN) {
    return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  }

  const q = (new URL(request.url).searchParams.get("q") ?? "").trim().slice(0, 120);
  const tokens = q.split(/\s+/).filter(Boolean).slice(0, 5);
  if (tokens.length === 0) {
    return NextResponse.json({ users: [] });
  }

  const where: Prisma.UserWhereInput = {
    AND: tokens.map((token) => ({
      OR: [
        { firstName: { contains: token, mode: "insensitive" } },
        { lastName: { contains: token, mode: "insensitive" } },
        { email: { contains: token, mode: "insensitive" } }
      ]
    }))
  };

  const users = await db.user.findMany({
    where,
    select: { id: true, firstName: true, lastName: true, email: true, role: true },
    orderBy: [{ firstName: "asc" }, { lastName: "asc" }],
    take: MAX_RESULTS
  });

  return NextResponse.json({ users });
}
