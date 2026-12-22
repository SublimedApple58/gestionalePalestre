import { db, InstallmentStatus, UserRole } from "@gestionale/db";

import { FullListShell } from "@/components/dashboard/full-list-shell";
import { OverdueInstallmentsSection } from "@/components/dashboard/overdue-installments-section";
import { requireRole } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function RatePage() {
  await requireRole([UserRole.ADMIN]);

  const installments = await db.installment.findMany({
    where: {
      status: { in: [InstallmentStatus.FAILED, InstallmentStatus.SCHEDULED] },
      dueAt: { lte: new Date() },
      plan: { status: "ACTIVE" }
    },
    include: {
      plan: {
        include: {
          user: { select: { id: true, firstName: true, lastName: true, email: true } }
        }
      }
    },
    orderBy: { dueAt: "asc" },
    take: 500
  });

  return (
    <FullListShell>
      <OverdueInstallmentsSection installments={installments} />
    </FullListShell>
  );
}
