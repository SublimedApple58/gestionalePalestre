"use client";

import { useState, useTransition } from "react";
import { RotateCw } from "lucide-react";

import { refreshAccessLogsAction } from "@/app/actions/dashboard-actions";
import { IconButton } from "@/components/ui/icon-button";

/**
 * Pulsante "Aggiorna" del registro ingressi. Chiama la server action che
 * sincronizza gli ingressi dal tastierino (Tuya) on-demand e ricarica la
 * dashboard. Sostituisce il vecchio cron: le chiamate a Tuya partono solo qui.
 */
export function RefreshAccessLogsButton() {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState(false);

  return (
    <IconButton
      size="sm"
      label={error ? "Non riuscito: riprova" : "Sincronizza gli ingressi dal tastierino"}
      loading={pending}
      onClick={() => {
        setError(false);
        startTransition(async () => {
          try {
            await refreshAccessLogsAction();
          } catch {
            setError(true);
          }
        });
      }}
    >
      <RotateCw aria-hidden="true" />
    </IconButton>
  );
}
