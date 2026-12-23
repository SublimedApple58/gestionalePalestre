import { type ReactNode } from "react";

import { PageHeader } from "@/components/ui/page";

type DashboardHeroProps = {
  firstName: string;
  /** Azione principale a destra (per lo staff: aprire la porta). */
  actions?: ReactNode;
};

/** Testa della dashboard: il saluto e, a destra, l'azione che serve più spesso. */
export function DashboardHero({ firstName, actions }: DashboardHeroProps) {
  return <PageHeader title={`${getGreeting()}, ${firstName}`} actions={actions} />;
}

/** L'ora è quella della palestra, non quella del server. */
function getGreeting(): string {
  const hour = Number(
    new Intl.DateTimeFormat("it-IT", { hour: "numeric", hour12: false, timeZone: "Europe/Rome" }).format(new Date())
  );
  if (hour < 6) return "Buonanotte";
  if (hour < 12) return "Buongiorno";
  if (hour < 18) return "Buon pomeriggio";
  return "Buonasera";
}
