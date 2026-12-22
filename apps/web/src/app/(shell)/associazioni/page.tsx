import { db, UserRole } from "@gestionale/db";

import { AssociationExpiringSection } from "@/components/dashboard/association-expiring-section";
import { FullListShell } from "@/components/dashboard/full-list-shell";
import { requireRole } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function AssociazioniPage() {
  await requireRole([UserRole.ADMIN]);

  const threshold = new Date();
  threshold.setDate(threshold.getDate() + 14);

  const users = await db.user.findMany({
    where: {
      associationMember: true,
      associationExpiresAt: { not: null, lte: threshold }
    },
    select: { id: true, firstName: true, lastName: true, associationExpiresAt: true },
    orderBy: { associationExpiresAt: "asc" },
    take: 500
  });

  const items = users.map((u) => ({
    id: u.id,
    firstName: u.firstName,
    lastName: u.lastName,
    associationExpiresAt: u.associationExpiresAt as Date
  }));

  return (
    <FullListShell>
      <AssociationExpiringSection items={items} />
    </FullListShell>
  );
}
