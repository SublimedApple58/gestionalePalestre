import type { WorkoutPlan } from "@gestionale/db";

import { saveWorkoutPlanAction } from "@/app/actions/dashboard-actions";
import { Section } from "@/components/ui/page";
import { EmptyState } from "@/components/ui/status";

import { MaskedAccessCode } from "../ui/masked-access-code";
import { UserAvatar } from "../ui/user-avatar";
import { WeeklyPlanForm } from "../ui/weekly-plan-form";

type InstructorDashboardProps = {
  accessCode: string;
  workoutPlan: WorkoutPlan | null;
  assignedSubscribers: Array<{
    id: string;
    firstName: string;
    lastName: string;
    email: string;
  }>;
  subscriberPhotoUrls?: Record<string, string>;
};

export function InstructorDashboard({
  accessCode,
  workoutPlan,
  assignedSubscribers,
  subscriberPhotoUrls = {}
}: InstructorDashboardProps) {
  return (
    <div className="dash-layout" data-aside="first">
      <div className="dash-main">
        <Section title="Iscritti assegnati" count={assignedSubscribers.length}>
          {assignedSubscribers.length === 0 ? (
            <EmptyState layout="inline">Ancora nessun allievo assegnato.</EmptyState>
          ) : (
            <ul className="ui-rows dash-people">
              {assignedSubscribers.map((subscriber) => (
                <li key={subscriber.id} className="ui-row">
                  <UserAvatar
                    firstName={subscriber.firstName}
                    lastName={subscriber.lastName}
                    profilePhotoUrl={subscriberPhotoUrls[subscriber.id]}
                    size="sm"
                  />
                  <div className="ui-row-main">
                    <div className="ui-row-title">
                      {subscriber.firstName} {subscriber.lastName}
                    </div>
                    <div className="ui-row-sub">{subscriber.email}</div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Section>

        <WeeklyPlanForm action={saveWorkoutPlanAction} plan={workoutPlan} title="Il tuo piano settimanale" />
      </div>

      <aside className="dash-aside">
        <MaskedAccessCode code={accessCode} title="Il tuo codice" />
      </aside>
    </div>
  );
}
