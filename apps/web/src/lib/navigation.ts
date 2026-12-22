import { UserRole } from "@gestionale/db";

export type AppNavHref = "/dashboard" | "/utenti" | "/statistiche" | "/profilo" | "/checkout" | "/schede" | "/trainer";

export type AppNavItem = {
  href: AppNavHref;
  label: string;
  /** Etichetta compatta per la bottom nav mobile (colonne strette). */
  shortLabel: string;
  active: boolean;
};

type NavItemDef = Pick<AppNavItem, "href" | "label" | "shortLabel">;

const DASHBOARD_ITEM: NavItemDef = { href: "/dashboard", label: "Dashboard", shortLabel: "Dashboard" };
const PROFILE_ITEM: NavItemDef = { href: "/profilo", label: "Dati personali", shortLabel: "Profilo" };
const USERS_ITEM: NavItemDef = { href: "/utenti", label: "Utenti", shortLabel: "Utenti" };
const STATS_ITEM: NavItemDef = { href: "/statistiche", label: "Statistiche", shortLabel: "Stats" };
const TRAINERS_ITEM: NavItemDef = { href: "/trainer", label: "Personal trainer", shortLabel: "Trainer" };
const CHECKOUT_ITEM: NavItemDef = { href: "/checkout", label: "Abbonamento", shortLabel: "Abbon." };
const SCHEDE_ITEM: NavItemDef = { href: "/schede", label: "Le mie schede", shortLabel: "Schede" };
/** Per lo staff «Schede» è l'elenco di tutte le schede, da aprire e stampare. */
const STAFF_SCHEDE_ITEM: NavItemDef = { href: "/schede", label: "Schede", shortLabel: "Schede" };

export function getAppNavigationItems(currentPath: string, role?: UserRole): AppNavItem[] {
  let items: NavItemDef[];

  if (role === UserRole.ADMIN) {
    items = [DASHBOARD_ITEM, USERS_ITEM, STAFF_SCHEDE_ITEM, STATS_ITEM, TRAINERS_ITEM, PROFILE_ITEM];
  } else if (role === UserRole.SUBSCRIBER) {
    items = [DASHBOARD_ITEM, SCHEDE_ITEM, CHECKOUT_ITEM, PROFILE_ITEM];
  } else if (role === UserRole.INSTRUCTOR) {
    items = [DASHBOARD_ITEM, STAFF_SCHEDE_ITEM, PROFILE_ITEM];
  } else {
    items = [DASHBOARD_ITEM, PROFILE_ITEM];
  }

  return items.map((item) => ({
    ...item,
    active: item.href === currentPath
  }));
}

const NAV_HREFS: readonly AppNavHref[] = [
  "/dashboard",
  "/utenti",
  "/statistiche",
  "/profilo",
  "/checkout",
  "/schede",
  "/trainer"
];

/**
 * Voce di menu a cui appartiene un indirizzo. Le pagine «Vedi tutti» della home
 * (accessi, rate, certificati, documenti, associazioni) non hanno una voce
 * propria: restano sotto Dashboard.
 */
export function navHrefForPathname(pathname: string | null | undefined): AppNavHref {
  const first = `/${(pathname ?? "").split("/")[1] ?? ""}`;
  return NAV_HREFS.find((href) => href === first) ?? "/dashboard";
}
