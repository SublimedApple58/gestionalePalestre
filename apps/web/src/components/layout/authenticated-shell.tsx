"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { BarChart3, ClipboardList, CreditCard, Dumbbell, LayoutDashboard, LogOut, User, Users } from "lucide-react";
import { Layout, Menu, Button, Drawer, Typography } from "antd";
import { MenuOutlined } from "@ant-design/icons";
import { type UserRole } from "@gestionale/db";

import { logoutAction } from "@/app/actions/auth-actions";
import { PolicyGate } from "@/components/policies/policy-gate";
import { SddMandateGate } from "@/components/sdd/sdd-mandate-gate";
import { ShellRoleProvider } from "@/components/layout/shell-user";
import { type AppNavHref, getAppNavigationItems, navHrefForPathname } from "@/lib/navigation";

const { Sider, Header, Content, Footer } = Layout;
const { Text } = Typography;

type AuthenticatedShellProps = {
  children: React.ReactNode;
  /**
   * Voce attiva. Di norma si ricava dall'indirizzo (la shell vive nel layout e
   * resta montata tra una sezione e l'altra); il prop serve solo a forzarla.
   */
  currentPath?: AppNavHref;
  /** Contatore mostrato come badge sulla voce Dashboard (es. certificati da controllare). */
  dashboardBadge?: number;
  user: {
    firstName: string;
    role: UserRole;
  };
};

const NAV_ICONS: Record<string, React.ReactNode> = {
  "/dashboard": <LayoutDashboard size={18} />,
  "/utenti": <Users size={18} />,
  "/statistiche": <BarChart3 size={18} />,
  "/trainer": <Dumbbell size={18} />,
  "/checkout": <CreditCard size={18} />,
  "/schede": <ClipboardList size={18} />,
  "/profilo": <User size={18} />
};

const BOTTOM_NAV_ICONS: Record<string, React.ReactNode> = {
  "/dashboard": <LayoutDashboard size={22} />,
  "/utenti": <Users size={22} />,
  "/statistiche": <BarChart3 size={22} />,
  "/trainer": <Dumbbell size={22} />,
  "/checkout": <CreditCard size={22} />,
  "/schede": <ClipboardList size={22} />,
  "/profilo": <User size={22} />
};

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

export function AuthenticatedShell({
  children,
  currentPath: forcedPath,
  dashboardBadge = 0,
  user
}: AuthenticatedShellProps) {
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const pathname = usePathname();
  useScrollTopOnSectionChange(pathname);
  const currentPath = forcedPath ?? navHrefForPathname(pathname);
  const navItems = getAppNavigationItems(currentPath, user.role);

  const badgeFor = (href: string): number => (href === "/dashboard" ? dashboardBadge : 0);

  const menuItems = navItems.map((item) => {
    const count = badgeFor(item.href);
    return {
      key: item.href,
      icon: NAV_ICONS[item.href],
      label: (
        <Link href={item.href} onClick={() => setMobileDrawerOpen(false)} className="nav-link-with-badge">
          <span>{item.label}</span>
          {count > 0 && (
            <span className="nav-badge" aria-label={`${count} da controllare`}>
              {count > 99 ? "99+" : count}
            </span>
          )}
        </Link>
      )
    };
  });

  const sidebarContent = (
    <>
      {/* Brand */}
      <div className="sidebar-brand">
        <span className="sidebar-brand-mark" aria-hidden="true">
          <img src="/logo.jpeg" alt="" className="sidebar-brand-mark-logo" />
        </span>
        <div>
          <Text className="sidebar-brand-kicker">Gestionale Palestre</Text>
          <Text className="sidebar-brand-title">HOUSE OF MUSCLE</Text>
        </div>
      </div>

      {/* Navigation */}
      <Menu
        mode="inline"
        theme="dark"
        selectedKeys={[currentPath]}
        items={menuItems}
        className="sidebar-menu"
        style={{ background: "transparent", border: "none", flex: 1 }}
      />

      {/* Footer */}
      <div className="sidebar-footer">
        <Text className="sidebar-session-text">
          Sessione attiva · {user.firstName}
        </Text>
        <form action={logoutAction} style={{ width: "100%" }}>
          <button
            type="submit"
            className="button button-ghost"
            style={{ width: "100%", justifyContent: "center" }}
          >
            Esci
          </button>
        </form>
      </div>
    </>
  );

  return (
    <Layout style={{ minHeight: "100vh" }}>
      {/* Gate bloccante mandato SEPA SDD (abbonati a rate esistenti) */}
      <SddMandateGate />

      {/* Gate bloccante generico multi-step: policy/regolamenti obbligatori (tutti i ruoli) */}
      <PolicyGate />

      {/* ── Desktop sidebar ──────────────────────────────── */}
      <Sider
        width={288}
        className="app-sider"
        trigger={null}
        style={{
          position: "fixed",
          left: 0,
          top: 0,
          bottom: 0,
          zIndex: 100,
          display: "flex",
          flexDirection: "column",
          borderRight: "1px solid rgba(223,37,49,0.28)",
          background:
            "radial-gradient(circle at 10% -4%, rgba(223,37,49,0.28), transparent 35%), linear-gradient(180deg, rgba(15,15,22,0.98), rgba(8,8,12,0.98))",
          backdropFilter: "blur(6px)",
          boxShadow: "inset -1px 0 0 rgba(255,255,255,0.05)",
          overflow: "auto"
        }}
      >
        {sidebarContent}
      </Sider>

      {/* ── Mobile header ────────────────────────────────── */}
      <Header className="app-mobile-header">
        <div className="mobile-header-left">
          <Button
            type="text"
            icon={<MenuOutlined style={{ color: "white", fontSize: 18 }} />}
            onClick={() => setMobileDrawerOpen(true)}
            aria-label="Toggle navigazione"
            className="mobile-burger"
          />
          <div className="mobile-header-brand">
            <span className="sidebar-brand-mark sidebar-brand-mark-small" aria-hidden="true">
              <img src="/logo.jpeg" alt="" className="sidebar-brand-mark-logo" />
            </span>
            <Text strong style={{ color: "white", fontSize: 13, letterSpacing: "0.06em" }}>
              HOUSE OF MUSCLE
            </Text>
          </div>
        </div>
        <form action={logoutAction}>
          <button
            type="submit"
            className="mobile-logout-btn"
            aria-label="Esci"
          >
            <LogOut size={20} />
          </button>
        </form>
      </Header>

      {/* ── Mobile drawer ────────────────────────────────── */}
      <Drawer
        placement="left"
        open={mobileDrawerOpen}
        onClose={() => setMobileDrawerOpen(false)}
        width={288}
        closable={false}
        className="mobile-sidebar-drawer"
        styles={{
          body: {
            padding: 0,
            display: "flex",
            flexDirection: "column",
            background:
              "radial-gradient(circle at 10% -4%, rgba(223,37,49,0.28), transparent 35%), linear-gradient(180deg, rgba(15,15,22,0.98), rgba(8,8,12,0.98))"
          },
          wrapper: {
            boxShadow: "4px 0 24px rgba(0,0,0,0.5)"
          }
        }}
      >
        {sidebarContent}
      </Drawer>

      {/* ── Main content ─────────────────────────────────── */}
      <Layout className="app-content-layout">
        <Content style={{ minHeight: "100vh" }}>
          <ShellRoleProvider value={user.role}>{children}</ShellRoleProvider>
        </Content>
      </Layout>

      {/* ── Mobile bottom nav ────────────────────────────── */}
      <Footer className={navItems.length >= 6 ? "app-bottom-nav app-bottom-nav--dense" : "app-bottom-nav"}>
        <nav
          style={{
            display: "flex",
            alignItems: "stretch",
            height: "100%",
            padding: "0 8px"
          }}
          aria-label="Navigazione principale"
        >
          {navItems.map((item) => {
            const count = badgeFor(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`bottom-nav-link ${item.active ? "active" : ""}`}
                aria-current={item.active ? "page" : undefined}
              >
                <span className="bottom-nav-icon-wrap">
                  {BOTTOM_NAV_ICONS[item.href]}
                  {count > 0 && (
                    <span className="nav-badge nav-badge-dot" aria-label={`${count} da controllare`}>
                      {count > 9 ? "9+" : count}
                    </span>
                  )}
                </span>
                <span>{item.shortLabel}</span>
              </Link>
            );
          })}
        </nav>
      </Footer>
    </Layout>
  );
}
