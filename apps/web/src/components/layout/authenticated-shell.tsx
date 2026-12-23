"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  useTransition
} from "react";
import {
  BadgeCheck,
  BarChart3,
  ChevronsUpDown,
  ClipboardList,
  CreditCard,
  DoorOpen,
  Dumbbell,
  FileText,
  Home,
  Keyboard,
  LogOut,
  Receipt,
  Search,
  Stethoscope,
  User,
  Users
} from "lucide-react";
import { UserRole } from "@gestionale/db";

import { logoutAction } from "@/app/actions/auth-actions";
import { CommandPalette, type PaletteCommand } from "@/components/layout/command-palette";
import { type GoShortcut, ShortcutsDialog, useGlobalShortcuts } from "@/components/layout/shortcuts";
import { ShellRoleProvider } from "@/components/layout/shell-user";
import { PolicyGate } from "@/components/policies/policy-gate";
import { SddMandateGate } from "@/components/sdd/sdd-mandate-gate";
import { IconButton } from "@/components/ui/icon-button";
import { Kbd } from "@/components/ui/kbd";
import { Menu, type MenuItem } from "@/components/ui/menu";
import { UserAvatar } from "@/components/ui/user-avatar";
import { type AppNavHref, getAppNavigationItems, navHrefForPathname } from "@/lib/navigation";
import { roleLabel } from "@/lib/roles";

type AuthenticatedShellProps = {
  children: React.ReactNode;
  /**
   * Voce attiva. Di norma si ricava dall'indirizzo (la shell vive nel layout e
   * resta montata tra una sezione e l'altra); il prop serve solo a forzarla.
   */
  currentPath?: AppNavHref;
  /** Contatore accanto alla voce Dashboard (es. certificati da controllare). */
  dashboardBadge?: number;
  user: {
    firstName: string;
    lastName?: string;
    role: UserRole;
  };
};

const NAV_ICONS: Record<AppNavHref, typeof Home> = {
  "/dashboard": Home,
  "/utenti": Users,
  "/statistiche": BarChart3,
  "/trainer": Dumbbell,
  "/checkout": CreditCard,
  "/schede": ClipboardList,
  "/profilo": User
};

/** Lettera dopo «G» per saltare a una sezione. */
const GO_KEYS: Record<AppNavHref, string> = {
  "/dashboard": "d",
  "/utenti": "u",
  "/schede": "s",
  "/statistiche": "t",
  "/trainer": "p",
  "/checkout": "a",
  "/profilo": "i"
};

/** Pagine dell'admin senza voce propria: si raggiungono dalla ricerca rapida. */
const ADMIN_EXTRA_PAGES: Array<{ href: string; label: string; icon: typeof Home; keywords: string }> = [
  { href: "/accessi", label: "Accessi", icon: DoorOpen, keywords: "ingressi storico porta tastierino" },
  { href: "/rate", label: "Rate in sofferenza", icon: Receipt, keywords: "pagamenti insoluti addebiti" },
  { href: "/certificati", label: "Certificati medici", icon: Stethoscope, keywords: "scadenza certificato" },
  { href: "/documenti", label: "Documenti da approvare", icon: FileText, keywords: "approvazioni revisione" },
  { href: "/associazioni", label: "Associazioni in scadenza", icon: BadgeCheck, keywords: "tessera associazione" }
];

/**
 * Al cambio di sezione la pagina nuova parte dall'alto. Con la cornice in un
 * layout comune Next non lo fa sempre: se la pagina di prima era scorsa in
 * basso, quella nuova restava alla stessa altezza. Con indietro/avanti del
 * browser invece si lascia la posizione che il browser ripristina.
 */
function useScrollTopOnSectionChange(pathname: string) {
  const previous = useRef(pathname);
  const fromHistory = useRef(false);

  useEffect(() => {
    const onPopState = () => {
      fromHistory.current = true;
    };
    // Un clic apre sempre una navigazione nuova, mai una «di cronologia».
    const onClick = () => {
      fromHistory.current = false;
    };
    window.addEventListener("popstate", onPopState);
    window.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("popstate", onPopState);
      window.removeEventListener("click", onClick, true);
    };
  }, []);

  useEffect(() => {
    if (previous.current === pathname) return;
    previous.current = pathname;
    if (fromHistory.current) {
      fromHistory.current = false;
      return;
    }
    window.scrollTo(0, 0);
  }, [pathname]);
}

const subscribeNever = () => () => {};

function Brand() {
  return (
    <Link href="/dashboard" className="shell-brand" aria-label="House of Muscle, vai alla dashboard">
      <img src="/logo.jpeg" alt="" className="shell-brand-mark" width={32} height={32} />
      <span className="shell-brand-name" aria-hidden="true">
        House <b>of</b> Muscle
      </span>
    </Link>
  );
}

export function AuthenticatedShell({
  children,
  currentPath: forcedPath,
  dashboardBadge = 0,
  user
}: AuthenticatedShellProps) {
  const pathname = usePathname();
  useScrollTopOnSectionChange(pathname);
  const currentPath = forcedPath ?? navHrefForPathname(pathname);
  const navItems = useMemo(() => getAppNavigationItems(currentPath, user.role), [currentPath, user.role]);

  const [paletteOpen, setPaletteOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  // Sul server (e al primo disegno) si assume il Mac: il tasto mostrato è ⌘.
  const isMac = useSyncExternalStore(
    subscribeNever,
    () => /Mac|iPhone|iPad/.test(navigator.platform),
    () => true
  );
  const [, startLogout] = useTransition();

  const goShortcuts = useMemo<GoShortcut[]>(
    () => navItems.map((item) => ({ key: GO_KEYS[item.href], label: item.label, href: item.href })),
    [navItems]
  );

  const togglePalette = useCallback(() => setPaletteOpen((open) => !open), []);
  const openHelp = useCallback(() => setHelpOpen(true), []);
  useGlobalShortcuts({ go: goShortcuts, onPalette: togglePalette, onHelp: openHelp });

  const commands = useMemo<PaletteCommand[]>(() => {
    const list: PaletteCommand[] = navItems.map((item) => {
      const Icon = NAV_ICONS[item.href];
      return {
        id: `nav-${item.href}`,
        label: item.label,
        hint: `G ${GO_KEYS[item.href].toUpperCase()}`,
        icon: <Icon aria-hidden="true" />,
        href: item.href
      };
    });
    if (user.role === UserRole.ADMIN) {
      for (const page of ADMIN_EXTRA_PAGES) {
        list.push({
          id: `page-${page.href}`,
          label: page.label,
          keywords: page.keywords,
          icon: <page.icon aria-hidden="true" />,
          href: page.href
        });
      }
    }
    return list;
  }, [navItems, user.role]);

  // Il segno rosso scorre fino alla voce attiva.
  const navRef = useRef<HTMLElement | null>(null);
  const [navReady, setNavReady] = useState(false);
  useLayoutEffect(() => {
    const nav = navRef.current;
    const active = nav?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!nav || !active) return;
    nav.style.setProperty("--nav-y", `${active.offsetTop}px`);
    const frame = requestAnimationFrame(() => setNavReady(true));
    return () => cancelAnimationFrame(frame);
  }, [currentPath, navItems.length]);

  const badgeFor = (href: string): number => (href === "/dashboard" ? dashboardBadge : 0);
  const fullName = user.lastName ? `${user.firstName} ${user.lastName}` : user.firstName;

  const userMenu: MenuItem[] = [
    { type: "label", label: `${fullName} · ${roleLabel(user.role)}` },
    {
      label: "Scorciatoie da tastiera",
      icon: <Keyboard aria-hidden="true" />,
      shortcut: "?",
      onSelect: () => setHelpOpen(true)
    },
    { type: "separator" },
    {
      label: "Esci",
      icon: <LogOut aria-hidden="true" />,
      onSelect: () => startLogout(() => logoutAction())
    }
  ];

  return (
    <div className="shell">
      {/* Gate bloccante mandato SEPA SDD (abbonati a rate esistenti) */}
      <SddMandateGate />

      {/* Gate bloccante generico multi-step: policy/regolamenti obbligatori (tutti i ruoli) */}
      <PolicyGate />

      {/* ── Da computer: colonna fissa a sinistra ───────────────────────── */}
      <aside className="shell-side">
        <Brand />

        <button type="button" className="shell-search" onClick={() => setPaletteOpen(true)}>
          <Search aria-hidden="true" />
          <span>Cerca</span>
          <Kbd keys={isMac ? "⌘ K" : "Ctrl K"} />
        </button>

        <nav
          ref={navRef}
          className="shell-nav"
          aria-label="Sezioni"
          data-ready={navReady ? "true" : undefined}
        >
          <span className="shell-nav-mark" aria-hidden="true" />
          {navItems.map((item) => {
            const Icon = NAV_ICONS[item.href];
            const count = badgeFor(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className="shell-nav-link"
                aria-current={item.active ? "page" : undefined}
              >
                <Icon aria-hidden="true" />
                <span className="shell-nav-label">{item.label}</span>
                {count > 0 ? (
                  <span className="nav-badge" aria-label={`${count} da controllare`}>
                    {count > 99 ? "99+" : count}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </nav>

        <Menu
          side="top"
          align="start"
          items={userMenu}
          trigger={
            <button type="button" className="shell-user" aria-label={`Account di ${fullName}`}>
              <UserAvatar firstName={user.firstName} lastName={user.lastName} size="sm" />
              <span className="shell-user-text">
                <span className="shell-user-name">{fullName}</span>
                <span className="shell-user-role">{roleLabel(user.role)}</span>
              </span>
              <ChevronsUpDown aria-hidden="true" />
            </button>
          }
        />
      </aside>

      {/* ── Da telefono: barra in alto ──────────────────────────────────── */}
      <header className="shell-top">
        <Brand />
        <div className="shell-top-actions">
          <IconButton label="Cerca" tooltip={false} onClick={() => setPaletteOpen(true)}>
            <Search aria-hidden="true" />
          </IconButton>
          <Menu
            items={userMenu.filter((item) => !("shortcut" in item && item.shortcut === "?"))}
            trigger={
              <button type="button" className="shell-top-user" aria-label={`Account di ${fullName}`}>
                <UserAvatar firstName={user.firstName} lastName={user.lastName} size="sm" />
              </button>
            }
          />
        </div>
      </header>

      <div className="shell-main">
        <ShellRoleProvider value={user.role}>{children}</ShellRoleProvider>
      </div>

      {/* ── Da telefono: barra in basso ─────────────────────────────────── */}
      <nav className="shell-tabbar" aria-label="Sezioni" data-dense={navItems.length >= 6 ? "true" : undefined}>
        {navItems.map((item) => {
          const Icon = NAV_ICONS[item.href];
          const count = badgeFor(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className="shell-tab"
              aria-current={item.active ? "page" : undefined}
            >
              <span className="shell-tab-icon">
                <Icon aria-hidden="true" />
                {count > 0 ? (
                  <span className="nav-badge" aria-label={`${count} da controllare`}>
                    {count > 9 ? "9+" : count}
                  </span>
                ) : null}
              </span>
              <span>{item.shortLabel}</span>
            </Link>
          );
        })}
      </nav>

      <CommandPalette
        open={paletteOpen}
        onOpenChange={setPaletteOpen}
        commands={commands}
        canSearchUsers={user.role === UserRole.ADMIN}
      />
      <ShortcutsDialog open={helpOpen} onOpenChange={setHelpOpen} go={goShortcuts} isMac={isMac} />
    </div>
  );
}
