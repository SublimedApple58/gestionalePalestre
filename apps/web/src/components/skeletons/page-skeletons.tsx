"use client";

import { UserRole } from "@gestionale/db";

import { useShellRole } from "@/components/layout/shell-user";
import { Sk, SkPanel, SkStack, SkStatus } from "./sk";

/*
 * Uno skeleton per sezione. Compaiono al clic sulla sidebar, prima che il
 * server abbia risposto, e hanno la forma della pagina vera: stessi
 * contenitori, stesse altezze di riga. I titoli fissi sono già quelli veri.
 */

const rows = (n: number) => Array.from({ length: n }, (_, i) => i);

/* ── Home ──────────────────────────────────────────────────────────────── */

export function DashboardSkeleton() {
  const role = useShellRole();

  return (
    <main className="ui-page sk-page" aria-busy="true">
      <SkStatus />
      <header className="ui-page-header">
        <Sk w={340} h={40} style={{ maxWidth: "70%" }} />
        {role === UserRole.SUBSCRIBER ? null : <Sk w={124} h={36} r={8} />}
      </header>

      {role === UserRole.SUBSCRIBER ? (
        <div className="dash-narrow">
          <SkCode />
          <SkRows count={4} />
          <SkRows count={4} />
        </div>
      ) : (
        <div className="dash-layout">
          <div className="dash-main">
            <SkRows count={3} />
            <SkRows count={3} />
            <SkRows count={3} />
          </div>
          <aside className="dash-aside">
            <SkCode />
            {role === UserRole.INSTRUCTOR ? null : <SkRows count={5} />}
          </aside>
        </div>
      )}
    </main>
  );
}

/** Sezione con titolo e righe (nome sopra, dettaglio sotto). */
function SkRows({ count }: { count: number }) {
  return (
    <section className="ui-section">
      <div className="ui-section-head">
        <Sk w={190} h={18} />
      </div>
      <div className="ui-rows">
        {rows(count).map((i) => (
          <div key={i} className="ui-row">
            <SkStack gap={7}>
              <Sk w={i % 2 === 0 ? 150 : 124} h={13} />
              <Sk w={i % 2 === 0 ? 210 : 240} h={11} />
            </SkStack>
          </div>
        ))}
      </div>
    </section>
  );
}

/** Riquadro del codice d'ingresso. */
function SkCode() {
  return (
    <section className="ui-code">
      <Sk w={120} h={18} />
      <div className="ui-code-row">
        <Sk w={190} h={36} />
      </div>
      <Sk w={230} h={12} />
    </section>
  );
}

/* ── Utenti ────────────────────────────────────────────────────────────── */

export function UtentiSkeleton() {
  return (
    <main className="ui-page sk-page" data-width="wide" aria-busy="true">
      <SkStatus />
      <header className="ui-page-header">
        <div className="ui-page-header-main">
          <h1 className="t-display ui-page-title">Utenti</h1>
        </div>
        <div className="ui-page-actions">
          <Sk w={164} h={36} r={8} />
        </div>
      </header>

      <div className="ui-toolbar users-toolbar">
        <Sk w={420} h={36} r={8} style={{ maxWidth: "100%" }} />
      </div>
      <div className="ui-toolbar">
        <Sk w={150} h={14} />
        <Sk w={130} h={14} />
        <Sk w={140} h={14} />
      </div>

      <UtentiTableSkeleton />
    </main>
  );
}

/** Solo la tabella: resta sotto ai filtri mentre il server cerca. */
export function UtentiTableSkeleton({ count = 12 }: { count?: number }) {
  return (
    <div className="ui-table-wrap" aria-hidden="true">
      <table className="ui-table users-table">
        <thead>
          <tr>
            <th>Nome</th>
            <th>Abbonamento</th>
            <th data-col="extra">Documenti</th>
            <th data-col="extra">Istruttore</th>
            <th data-col="extra">Ruolo</th>
            <th data-col="extra">Indirizzo</th>
          </tr>
        </thead>
        <tbody>
          {rows(count).map((i) => (
            <tr key={i}>
              <td data-col="nome">
                <div className="ui-person">
                  <Sk w={32} h={32} r="50%" />
                  <SkStack gap={7}>
                    <Sk w={i % 3 === 0 ? 96 : 128} h={13} />
                    <Sk w={i % 2 === 0 ? 180 : 150} h={11} />
                  </SkStack>
                </div>
              </td>
              <td data-col="abbonamento">
                <Sk w={i % 2 === 0 ? 170 : 140} h={13} />
              </td>
              <td data-col="extra">
                <Sk w={72} h={13} />
              </td>
              <td data-col="extra">
                <Sk w={90} h={13} />
              </td>
              <td data-col="extra">
                <Sk w={56} h={13} />
              </td>
              <td data-col="extra" className="users-address">
                <Sk w={120} h={13} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ── Schede ────────────────────────────────────────────────────────────── */

export function SchedeSkeleton() {
  const role = useShellRole();
  const isMember = role === UserRole.SUBSCRIBER;

  return (
    <main className="ui-page sk-page" data-width={isMember ? "narrow" : undefined} aria-busy="true">
      <SkStatus />
      <header className="ui-page-header">
        <h1 className="ui-page-title">{isMember ? "Le mie schede" : "Schede"}</h1>
      </header>

      {isMember ? null : (
        <div className="ui-toolbar">
          <Sk w="min(420px, 100%)" h={36} r={8} />
        </div>
      )}
      <div className="ui-rows">
        {rows(isMember ? 4 : 10).map((i) => (
          <div key={i} className="ui-row">
            <SkStack gap={8}>
              <Sk w={i % 3 === 1 ? 120 : 210} h={14} />
              <Sk w={300} h={12} style={{ maxWidth: "80%" }} />
            </SkStack>
          </div>
        ))}
      </div>
    </main>
  );
}

export function SchedaDetailSkeleton() {
  return (
    <main className="ui-page sk-page" aria-busy="true">
      <SkStatus />
      <header className="ui-page-header">
        <div className="ui-page-header-main">
          <Sk w={84} h={13} style={{ marginBottom: 14 }} />
          <Sk w="min(420px, 80%)" h={40} />
          <Sk w="min(360px, 70%)" h={13} style={{ marginTop: 14 }} />
        </div>
        <Sk w={104} h={36} r={8} />
      </header>
      <section className="ui-section">
        <div className="ui-section-head">
          <Sk w={190} h={18} />
        </div>
        <div className="sch-exercises">
          {rows(4).map((i) => (
            <div key={i} className="sch-exercise">
              <div className="sch-exercise-head">
                <Sk w={56} h={56} r={8} />
                <Sk w={160} h={14} style={{ marginTop: 6 }} />
              </div>
              <SkStack gap={10}>
                <Sk w={240} h={13} />
                <Sk w={220} h={13} />
                <Sk w={240} h={13} />
              </SkStack>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}

/* ── Statistiche ───────────────────────────────────────────────────────── */

export function StatsSkeleton() {
  return (
    <main className="ui-page sk-page" aria-busy="true">
      <SkStatus />
      <header className="ui-page-header">
        <h1 className="ui-page-title">Statistiche</h1>
        <Sk w={260} h={36} r={8} />
      </header>

      <div className="st-kpis">
        {rows(4).map((i) => (
          <div key={i} className="ui-stat st-kpi">
            <Sk w={110} h={13} />
            <Sk w={120} h={46} />
            <Sk w={140} h={13} />
          </div>
        ))}
      </div>

      <div className="st-two">
        {rows(2).map((i) => (
          <section key={i} className="ui-section">
            <div className="ui-section-head">
              <Sk w={170} h={18} />
            </div>
            <Sk h={250} r={8} />
          </section>
        ))}
      </div>
    </main>
  );
}

/* ── Personal trainer ──────────────────────────────────────────────────── */

export function TrainerSkeleton() {
  return (
    <main className="ui-page sk-page" aria-busy="true">
      <SkStatus />
      <header className="ui-page-header">
        <div className="ui-page-header-main">
          <h1 className="ui-page-title">Personal trainer</h1>
          <Sk w="min(560px, 90%)" h={13} style={{ marginTop: 14 }} />
        </div>
        <Sk w={148} h={36} r={8} />
      </header>

      <div className="ui-rows">
        {rows(4).map((i) => (
          <div key={i} className="ui-row pt-row">
            <Sk w={28} h={60} r={6} />
            <Sk w={48} h={60} r={6} />
            <SkStack gap={8}>
              <Sk w={180} h={14} />
              <Sk w="min(440px, 90%)" h={12} />
            </SkStack>
          </div>
        ))}
      </div>
    </main>
  );
}

/* ── Dati personali ────────────────────────────────────────────────────── */

export function ProfiloSkeleton() {
  return (
    <main className="profile-shell sk-page" aria-busy="true">
      <SkStatus />
      <div className="profilo-header-card sk-profilo-head">
        <div className="profilo-header-top">
          <Sk w={76} h={76} r="50%" />
          <SkStack gap={10}>
            <Sk w={210} h={22} />
            <Sk w={230} h={13} />
            <Sk w={62} h={18} r={6} />
          </SkStack>
        </div>
      </div>

      <div className="profilo-info-card">
        <SkStack gap={9} style={{ marginBottom: 22 }}>
          <Sk w={110} h={10} />
          <Sk w={250} h={18} />
        </SkStack>
        <SkStack gap={0}>
          {rows(6).map((i) => (
            <span key={i} className="sk-info-row">
              <Sk w={104} h={11} />
              <Sk w={i % 2 === 0 ? 180 : 130} h={14} />
            </span>
          ))}
        </SkStack>
      </div>

      <SkPanel h={258} />
    </main>
  );
}

/* ── Abbonamento (iscritto) ────────────────────────────────────────────── */

export function CheckoutSkeleton() {
  return (
    <main className="checkout-page sk-page" aria-busy="true">
      <SkStatus />
      <div className="ck">
        <SkStack gap={10} style={{ marginBottom: 28 }}>
          <Sk w={130} h={11} />
          <Sk w="min(320px, 80%)" h={30} />
        </SkStack>
        <SkPanel h={246} />
        <div className="sk-gap" />
        <SkStack gap={12}>
          <SkPanel h={92} />
          <SkPanel h={92} />
          <SkPanel h={92} />
        </SkStack>
      </div>
    </main>
  );
}

/* ── Pagine «Vedi tutti» della home ────────────────────────────────────── */

export function FullListSkeleton({ filters = false }: { filters?: boolean }) {
  return (
    <main className="ui-page sk-page" aria-busy="true">
      <SkStatus />
      <header className="ui-page-header">
        <div className="ui-page-header-main">
          <Sk w={84} h={13} style={{ marginBottom: 14 }} />
          <Sk w={300} h={40} style={{ maxWidth: "70%" }} />
        </div>
        {filters ? <Sk w={164} h={36} r={8} /> : null}
      </header>
      <div className="ui-rows">
        {rows(8).map((i) => (
          <div key={i} className="ui-row">
            <SkStack gap={7}>
              <Sk w={i % 2 === 0 ? 150 : 124} h={13} />
              <Sk w={i % 2 === 0 ? 210 : 240} h={11} />
            </SkStack>
          </div>
        ))}
      </div>
    </main>
  );
}
