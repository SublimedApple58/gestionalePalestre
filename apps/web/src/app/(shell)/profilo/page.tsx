import { db, UserRole } from "@gestionale/db";
import { redirect } from "next/navigation";

import { PersonalOverview } from "@/components/dashboard/personal-overview";
import { SubscriberDocumentOnboarding } from "@/components/dashboard/subscriber-document-onboarding";
import { getProfilePhotoUrl } from "@/lib/profile-photo";
import { requireSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const sessionUser = await requireSessionUser();

  // Utente e foto insieme: la foto dipende solo dall'id della sessione.
  const [currentUser, profilePhotoUrl] = await Promise.all([
    db.user.findUnique({
      where: { id: sessionUser.id },
      include: {
        subscription: true,
        documents: true
      }
    }),
    getProfilePhotoUrl(sessionUser.id)
  ]);

  if (!currentUser) {
    redirect("/login");
  }

  return (
    <main className="profile-shell page-enter">
        <PersonalOverview
          user={{
            firstName: currentUser.firstName,
            lastName: currentUser.lastName,
            email: currentUser.email,
            phoneNumber: currentUser.phoneNumber,
            address: currentUser.address,
            role: currentUser.role,
            documents: currentUser.documents,
            subscription: currentUser.subscription
          }}
          profilePhotoUrl={profilePhotoUrl}
        />

        {currentUser.role === UserRole.SUBSCRIBER ? (
          <SubscriberDocumentOnboarding documents={currentUser.documents} />
        ) : null}
    </main>
  );
}
