import { type ReactNode } from "react";

import { Page } from "@/components/ui/page";

/**
 * Cornice delle pagine «Vedi tutti» della dashboard admin. Titolo e link
 * «Dashboard» li mette l'elenco stesso (`DashList` senza limite).
 */
export function FullListShell({ children }: { children: ReactNode }) {
  return <Page>{children}</Page>;
}
