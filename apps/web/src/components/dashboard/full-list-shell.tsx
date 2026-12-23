import { type ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

/**
 * Cornice delle pagine "Vedi tutti" (elenco completo di una card della home
 * admin): link "Torna alla home" + contenuto. La shell autenticata arriva dal
 * layout comune.
 */
export function FullListShell({ children }: { children: ReactNode }) {
  return (
    <main className="dashboard-shell page-enter">
      <Link href="/dashboard" className="dash-back-link">
        <ArrowLeft size={14} />
        Torna alla home
      </Link>
      {children}
    </main>
  );
}
