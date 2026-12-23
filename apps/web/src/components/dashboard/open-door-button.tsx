import { DoorOpen } from "lucide-react";

import { openGymDoorAction } from "@/app/actions/dashboard-actions";
import { SubmitButton } from "@/components/ui/submit-button";

/** Apre la porta della palestra (staff). Un clic, come prima. */
export function OpenDoorButton() {
  return (
    <form action={openGymDoorAction}>
      <SubmitButton icon={<DoorOpen aria-hidden="true" />}>Apri porta</SubmitButton>
    </form>
  );
}
