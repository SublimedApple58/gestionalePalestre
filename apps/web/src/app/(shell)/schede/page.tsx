import { db, UserRole } from "@gestionale/db";

import { MemberSchedeList } from "@/components/dashboard/member-schede-list";
import { StaffSchedeList } from "@/components/dashboard/staff-schede-list";
import { Page, PageHeader } from "@/components/ui/page";
import { requireSessionUser } from "@/lib/session";
import {
  listTemplatesForStaff,
  listTemplatesForUser
} from "@/lib/services/workout-template-service";

export const dynamic = "force-dynamic";

/**
 * «Schede»: per l'iscritto le schede assegnate a lui; per lo staff (admin e
 * istruttori) l'elenco da cui aprire e stampare ogni scheda.
 */
export default async function SchedePage() {
  const user = await requireSessionUser();

  if (user.role === UserRole.SUBSCRIBER) {
    const schede = (await listTemplatesForUser(db, user.id)).filter((s) => s.isAssignedToMe);

    return (
      <Page width="narrow">
        <PageHeader title="Le mie schede" />
        <MemberSchedeList schede={schede} />
      </Page>
    );
  }

  const schede = await listTemplatesForStaff(db, { id: user.id, role: user.role });

  return (
    <Page>
      <PageHeader
        title="Schede"
        aside={schede.length > 0 ? String(schede.length) : undefined}
        lede={user.role === UserRole.ADMIN ? undefined : "Le tue schede e quelle dei tuoi allievi."}
      />
      <StaffSchedeList schede={schede} />
    </Page>
  );
}
