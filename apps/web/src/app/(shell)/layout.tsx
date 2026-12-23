import { db, UserRole } from "@gestionale/db";
import { redirect } from "next/navigation";

import { AuthenticatedShell } from "@/components/layout/authenticated-shell";
import { getCertReviewCount } from "@/lib/services/shell-data";
import { requireSessionUser } from "@/lib/session";

/**
 * Cornice comune delle pagine autenticate (sidebar, header mobile, barra in
 * basso, gate bloccanti). Sta in un layout e non dentro ogni pagina: al cambio
 * sezione resta montata e si aggiorna solo il contenuto, che parte dal suo
 * `loading.tsx` (skeleton) senza aspettare il server.
 *
 * I permessi restano nelle pagine (`requireRole`): il layout non viene rifatto
 * a ogni navigazione, quindi non è il posto dove decidere chi può vedere cosa.
 */
export default async function ShellLayout({ children }: { children: React.ReactNode }) {
  const sessionUser = await requireSessionUser();

  const [user, certReviewCount] = await Promise.all([
    db.user.findUnique({
      where: { id: sessionUser.id },
      select: { firstName: true, lastName: true, role: true }
    }),
    // Badge sulla voce Dashboard: certificati (ri)caricati e non ancora
    // controllati. Solo admin.
    sessionUser.role === UserRole.ADMIN ? getCertReviewCount() : 0
  ]);

  if (!user) {
    redirect("/login");
  }

  return (
    <AuthenticatedShell
      user={{ firstName: user.firstName, lastName: user.lastName, role: user.role }}
      dashboardBadge={user.role === UserRole.ADMIN ? certReviewCount : 0}
    >
      {children}
    </AuthenticatedShell>
  );
}
