"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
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
    <main className="dashboard-shell sk-page" aria-busy="true">
      <SkStatus />
      <div className="dash-hero sk-hero">
        <div className="dash-hero-top">
          <Sk w={76} h={76} r="50%" />
          <SkStack gap={10}>
            <Sk w={120} h={11} />
            <Sk w={250} h={28} />
            <Sk w={62} h={18} r={6} />
          </SkStack>
        </div>
        <div className="dash-hero-stats">
          <SkStack gap={8}>
            <Sk w={46} h={10} />
            <Sk w={92} h={15} />
          </SkStack>
        </div>
      </div>

      <div className="dash-content">
        {role === UserRole.SUBSCRIBER ? (
          <>
            <div className="dash-grid-2col">
              <SkPanel h={166} />
              <SkPanel h={166} />
            </div>
            <SkPanel h={218} />
            <SkPanel h={320} />
          </>
        ) : role === UserRole.INSTRUCTOR ? (
          <>
            <div className="dash-grid-2col">
              <SkPanel h={211} className="sk-span-2" />
              <SkPanel h={144} />
            </div>
            <SkPanel h={175} />
            <SkListPanel count={4} />
          </>
        ) : (
          <>
            <div className="dash-grid-2col">
              <SkPanel h={211} className="sk-span-2" />
              <SkPanel h={144} />
            </div>
            <SkListPanel count={4} />
            <SkListPanel count={3} />
          </>
        )}
      </div>
    </main>
  );
}

/** Card della home con intestazione e un elenco di righe. */
function SkListPanel({ count }: { count: number }) {
  return (
    <SkPanel>
      <SkStack gap={9} style={{ marginBottom: 18 }}>
        <Sk w={110} h={10} />
        <Sk w={200} h={18} />
      </SkStack>
      <ul className="dash-event-list">
        {rows(count).map((i) => (
          <SkEventRow key={i} />
        ))}
      </ul>
    </SkPanel>
  );
}

function SkEventRow() {
  return (
    <li className="dash-event-item sk-event-row">
      <Sk w={40} h={40} r="50%" />
      <SkStack gap={9}>
        <Sk w={170} h={15} />
        <Sk w={260} h={12} />
        <Sk w={130} h={10} />
      </SkStack>
    </li>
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
    <main className="profile-shell sk-page" aria-busy="true">
      <SkStatus />
      <header className="profile-header">
        <div>
          <p className="eyebrow">Allenamento</p>
          <h1 className="page-title">{isMember ? "Le mie schede" : "Schede"}</h1>
          <p className="subtitle">
            <Sk w="min(340px, 80vw)" h={13} style={{ display: "inline-block", verticalAlign: "middle" }} />
          </p>
        </div>
      </header>

      {isMember ? (
        <ul className="schede-list">
          {rows(4).map((i) => (
            <li key={i} className="sk-no-rise">
              <SkPanel h={103}>
                <SkStack gap={10}>
                  <Sk w="62%" h={17} />
                  <Sk w="44%" h={12} />
                </SkStack>
              </SkPanel>
            </li>
          ))}
        </ul>
      ) : (
        <div className="staff-schede">
          <Sk h={48} r={12} style={{ marginBottom: 16 }} />
          <ul className="staff-schede-list">
            {rows(10).map((i) => (
              <li key={i} className="staff-scheda-row sk-scheda-row">
                <SkStack gap={9}>
                  <Sk w={i % 3 === 1 ? 120 : 210} h={15} />
                  <Sk w={300} h={11} />
                </SkStack>
                <Sk w={84} h={30} r={9} />
              </li>
            ))}
          </ul>
        </div>
      )}
    </main>
  );
}

export function SchedaDetailSkeleton() {
  return (
    <main className="profile-shell sk-page" aria-busy="true">
      <SkStatus />
      <Sk w={110} h={16} style={{ marginBottom: 20 }} />
      <SkStack gap={12} style={{ marginBottom: 24 }}>
        <Sk w={120} h={11} />
        <Sk w="min(420px, 80%)" h={34} />
        <Sk w="min(560px, 100%)" h={13} />
        <Sk w="min(480px, 90%)" h={13} />
      </SkStack>
      <SkPanel h={72} />
      <div className="sk-gap" />
      <SkPanel h={420} />
    </main>
  );
}

/* ── Statistiche ───────────────────────────────────────────────────────── */

export function StatsSkeleton() {
  return (
    <main className="stats-shell sk-page" aria-busy="true">
      <SkStatus />
      <header className="stats-top">
        <div>
          <span className="stats-kick">Dashboard titolare · House of Muscle</span>
          <h1 className="stats-title">Statistiche</h1>
        </div>
        <Sk w={233} h={46} r={12} />
      </header>

      <div className="stats-kpis">
        {rows(4).map((i) => (
          <div key={i} className={i === 0 ? "stats-kpi accent" : "stats-kpi"}>
            <SkStack gap={12}>
              <Sk w={96} h={12} />
              <Sk w={110} h={40} />
              <Sk w={130} h={12} />
            </SkStack>
          </div>
        ))}
      </div>

      <section className="stats-band">
        <div className="stats-sec-h">
          <Sk w={90} h={22} />
        </div>
        <div className="stats-row-two">
          <SkPanel h={261} className="sk-stats-panel" />
          <SkPanel h={261} className="sk-stats-panel" />
        </div>
        <SkPanel h={285} className="sk-stats-panel stats-mt" />
      </section>
    </main>
  );
}

/* ── Personal trainer ──────────────────────────────────────────────────── */

export function TrainerSkeleton() {
  return (
    <main className="dashboard-shell sk-page" aria-busy="true">
      <SkStatus />
      <section className="trainers-admin">
        <header className="trainers-admin-head">
          <div>
            <span className="trainers-admin-eyebrow">Vetrina · app iscritti e sito</span>
            <h1 className="trainers-admin-title">Personal trainer</h1>
            <p className="trainers-admin-lead">
              <Sk w="min(520px, 90%)" h={13} style={{ display: "inline-block" }} />
            </p>
          </div>
          <Sk w={156} h={44} r={12} />
        </header>

        <ol className="trainers-admin-list">
          {rows(4).map((i) => (
            <li key={i} className="trainers-admin-row sk-trainer-row">
              <Sk w={18} h={46} r={6} />
              <Sk w={64} h={80} r={12} />
              <SkStack gap={10}>
                <Sk w={180} h={15} />
                <Sk w="min(440px, 90%)" h={12} />
              </SkStack>
            </li>
          ))}
        </ol>
      </section>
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
    <main className="dashboard-shell sk-page" aria-busy="true">
      <SkStatus />
      <Link href="/dashboard" className="dash-back-link">
        <ArrowLeft size={14} />
        Torna alla home
      </Link>
      {filters ? (
        <div className="access-filter">
          <div className="access-filter-presets">
            {[60, 50, 77, 84, 112].map((w) => (
              <Sk key={w} w={w} h={31} r={10} />
            ))}
          </div>
          <Sk w={164} h={38} r={12} />
        </div>
      ) : null}
      <ul className="dash-event-list">
        {rows(8).map((i) => (
          <SkEventRow key={i} />
        ))}
      </ul>
    </main>
  );
}
