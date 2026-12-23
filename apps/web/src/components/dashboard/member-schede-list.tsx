import Link from "next/link";
import { ChevronRight } from "lucide-react";

import { EmptyState } from "@/components/ui/status";
import type { WorkoutTemplateSummary } from "@/lib/services/workout-template-service";

type MemberSchedeListProps = {
  schede: WorkoutTemplateSummary[];
};

export function MemberSchedeList({ schede }: MemberSchedeListProps) {
  if (schede.length === 0) {
    return (
      <EmptyState title="Nessuna scheda assegnata">Chiedi al tuo istruttore di assegnartene una.</EmptyState>
    );
  }

  return (
    <ul className="ui-rows">
      {schede.map((scheda) => (
        <li key={scheda.id}>
          <Link href={`/schede/${scheda.id}`} className="ui-row sch-member-row">
            <div className="ui-row-main">
              <div className="ui-row-title sch-member-title">{scheda.name}</div>
              {scheda.description ? (
                <div className="ui-row-sub" data-wrap="true">
                  {scheda.description}
                </div>
              ) : null}
              <div className="ui-row-sub">
                {scheda.daysPerWeek === 1 ? "1 giorno a settimana" : `${scheda.daysPerWeek} giorni a settimana`}
                {" · "}
                {`${scheda.createdBy.firstName} ${scheda.createdBy.lastName}`}
              </div>
            </div>
            <ChevronRight className="ui-row-chevron" aria-hidden="true" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
