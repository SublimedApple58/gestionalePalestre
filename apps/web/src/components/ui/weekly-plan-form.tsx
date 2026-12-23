import type { WorkoutPlan } from "@gestionale/db";

import { Field, Input } from "./field";
import { Section } from "./page";
import { SubmitButton } from "./submit-button";

type WeeklyPlanFormProps = {
  action: (formData: FormData) => Promise<void>;
  plan: WorkoutPlan | null;
  title?: string;
};

const DAYS: Array<{ key: keyof WorkoutPlan; label: string; field: string }> = [
  { key: "monday", label: "Lunedì", field: "monday" },
  { key: "tuesday", label: "Martedì", field: "tuesday" },
  { key: "wednesday", label: "Mercoledì", field: "wednesday" },
  { key: "thursday", label: "Giovedì", field: "thursday" },
  { key: "friday", label: "Venerdì", field: "friday" },
  { key: "saturday", label: "Sabato", field: "saturday" },
  { key: "sunday", label: "Domenica", field: "sunday" }
];

/** Piano della settimana: un appunto per giorno. */
export function WeeklyPlanForm({ action, plan, title = "Piano allenamento settimanale" }: WeeklyPlanFormProps) {
  return (
    <Section title={title}>
      <form action={action} className="ui-plan">
        {DAYS.map((day) => (
          <Field key={day.field} label={day.label}>
            <Input
              name={day.field}
              placeholder="Gambe, petto…"
              defaultValue={(plan?.[day.key] as string | null | undefined) ?? ""}
              autoComplete="off"
            />
          </Field>
        ))}
        <div className="ui-form-actions ui-plan-actions">
          <SubmitButton variant="secondary">Salva piano</SubmitButton>
        </div>
      </form>
    </Section>
  );
}
