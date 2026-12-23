import React from "react";
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  )
}));
vi.mock("next/navigation", () => ({
  usePathname: () => "/utenti",
  useRouter: () => ({ push: vi.fn() })
}));

// Tagliamo la catena di import server-only (next-auth) non pertinente alla cornice.
vi.mock("@/app/actions/auth-actions", () => ({ logoutAction: vi.fn() }));
vi.mock("@/components/policies/policy-gate", () => ({ PolicyGate: () => null }));
vi.mock("@/components/sdd/sdd-mandate-gate", () => ({ SddMandateGate: () => null }));

import { AuthenticatedShell } from "@/components/layout/authenticated-shell";

function renderShell(role: "ADMIN" | "INSTRUCTOR" | "SUBSCRIBER" = "ADMIN") {
  return render(
    <AuthenticatedShell user={{ firstName: "Mario", lastName: "Rossi", role }}>
      <div>Contenuto pagina</div>
    </AuthenticatedShell>
  );
}

describe("AuthenticatedShell", () => {
  it("mostra il contenuto, il marchio e l'account con nome e ruolo", () => {
    renderShell();

    expect(screen.getByText("Contenuto pagina")).toBeVisible();
    expect(screen.getAllByLabelText("House of Muscle, vai alla dashboard").length).toBeGreaterThan(0);
    expect(screen.getAllByLabelText("Account di Mario Rossi").length).toBeGreaterThan(0);
    expect(screen.getByText("Admin")).toBeInTheDocument();
  });

  it("segna come attiva la voce dell'indirizzo corrente, nella colonna e nella barra da telefono", () => {
    renderShell();

    const navs = screen.getAllByRole("navigation", { name: "Sezioni" });
    expect(navs).toHaveLength(2);
    for (const nav of navs) {
      const current = within(nav).getByRole("link", { current: "page" });
      expect(current).toHaveAttribute("href", "/utenti");
    }
  });

  it("mostra a ogni ruolo solo le sue sezioni", () => {
    const { unmount } = renderShell("SUBSCRIBER");
    const [side] = screen.getAllByRole("navigation", { name: "Sezioni" });
    const hrefs = within(side!)
      .getAllByRole("link")
      .map((link) => link.getAttribute("href"));
    expect(hrefs).toEqual(["/dashboard", "/schede", "/checkout", "/profilo"]);
    unmount();

    renderShell("INSTRUCTOR");
    const [instructorSide] = screen.getAllByRole("navigation", { name: "Sezioni" });
    expect(
      within(instructorSide!)
        .getAllByRole("link")
        .map((link) => link.getAttribute("href"))
    ).toEqual(["/dashboard", "/schede", "/profilo"]);
  });

  it("ha il tasto della ricerca rapida", () => {
    renderShell();
    expect(screen.getAllByRole("button", { name: /Cerca/ }).length).toBeGreaterThan(0);
  });
});
