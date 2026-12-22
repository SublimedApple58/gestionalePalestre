import { db, UserRole } from "@gestionale/db";

import { MemberSchedeList } from "@/components/dashboard/member-schede-list";
import { StaffSchedeList } from "@/components/dashboard/staff-schede-list";
import { AuthenticatedShell } from "@/components/layout/authenticated-shell";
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
  const shellUser = { firstName: user.name.split(" ")[0] ?? user.name, role: user.role };

  if (user.role === UserRole.SUBSCRIBER) {
    const schede = (await listTemplatesForUser(db, user.id)).filter((s) => s.isAssignedToMe);

    return (
      <AuthenticatedShell currentPath="/schede" user={shellUser}>
        <main className="profile-shell">
          <header className="profile-header">
            <div>
              <p className="eyebrow">Allenamento</p>
              <h1 className="page-title">Le mie schede</h1>
              <p className="subtitle">Le schede di allenamento assegnate dal tuo istruttore.</p>
            </div>
          </header>

          <MemberSchedeList schede={schede} />
        </main>
      </AuthenticatedShell>
    );
  }

  const schede = await listTemplatesForStaff(db, { id: user.id, role: user.role });

  return (
    <AuthenticatedShell currentPath="/schede" user={shellUser}>
      <main className="profile-shell">
        <header className="profile-header">
          <div>
            <p className="eyebrow">Allenamento</p>
            <h1 className="page-title">Schede</h1>
            <p className="subtitle">
              {user.role === UserRole.ADMIN
                ? "Tutte le schede della palestra. Aprile o stampale da qui."
                : "Le tue schede e quelle dei tuoi allievi. Aprile o stampale da qui."}
            </p>
          </div>
        </header>

        <StaffSchedeList schede={schede} />
      </main>
    </AuthenticatedShell>
  );
}
