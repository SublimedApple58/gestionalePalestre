import { db, Prisma, UserRole } from "@gestionale/db";

import { AccessLogFilter } from "@/components/dashboard/access-log-filter";
import { AccessLogList } from "@/components/dashboard/access-log-list";
import { FullListShell } from "@/components/dashboard/full-list-shell";
import { PageHeader } from "@/components/ui/page";
import { PagedList } from "@/components/ui/paged-list";
import { EmptyState } from "@/components/ui/status";
import { romeDayEndExclusiveUtc, romeDayStartUtc } from "@/lib/datetime";
import { getProfilePhotoUrls } from "@/lib/profile-photo";
import { requireRole } from "@/lib/session";

export const dynamic = "force-dynamic";

const YMD = /^\d{4}-\d{2}-\d{2}$/;
/** Ingressi per pagina: prima erano 200 (o 1.000 con un periodo) tutti insieme. */
const PAGE_SIZE = 50;

export default async function AccessiPage({
  searchParams
}: {
  searchParams: Promise<{ from?: string; to?: string; pagina?: string }>;
}) {
  await requireRole([UserRole.ADMIN]);
  const { from, to, pagina } = await searchParams;

  const fromValid = typeof from === "string" && YMD.test(from) ? from : null;
  const toValid = typeof to === "string" && YMD.test(to) ? to : null;
  const filtered = Boolean(fromValid || toValid);

  // Confini "giorno italiano" (Europe/Rome) → istanti UTC per la colonna occurredAt.
  const occurredAt: Prisma.DateTimeFilter = {};
  if (fromValid) occurredAt.gte = romeDayStartUtc(fromValid);
  if (toValid) occurredAt.lt = romeDayEndExclusiveUtc(toValid);

  const where = filtered ? { occurredAt } : undefined;
  const requested = Number.parseInt(pagina ?? "", 10);

  const wanted = Number.isFinite(requested) && requested > 0 ? requested : 1;
  const loadPage = (target: number) =>
    db.accessEvent.findMany({
      where,
      include: {
        user: { select: { id: true, firstName: true, lastName: true, role: true } }
      },
      orderBy: [{ occurredAt: "desc" }, { id: "desc" }],
      skip: (target - 1) * PAGE_SIZE,
      take: PAGE_SIZE
    });

  // Conteggio e pagina insieme; solo se l'indirizzo chiede una pagina oltre
  // l'ultima (link vecchio) si ricarica l'ultima.
  const [total, wantedLogs] = await Promise.all([db.accessEvent.count({ where }), loadPage(wanted)]);
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(wanted, pageCount);
  const accessLogs = page === wanted ? wantedLogs : await loadPage(page);

  const photoUrlMap = await getProfilePhotoUrls(
    Array.from(new Set(accessLogs.map((l) => l.user.id)))
  );

  const query: Record<string, string> = {};
  if (fromValid) query.from = fromValid;
  if (toValid) query.to = toValid;

  return (
    <FullListShell>
      <PageHeader
        title="Ingressi"
        aside={new Intl.NumberFormat("it-IT", { useGrouping: "always" }).format(total)}
        back={{ href: "/dashboard", label: "Dashboard" }}
        actions={<AccessLogFilter from={fromValid} to={toValid} />}
      />
      {accessLogs.length === 0 ? (
        <EmptyState title="Nessun ingresso">Nessun ingresso nel periodo selezionato.</EmptyState>
      ) : (
        <PagedList
          page={page}
          pageCount={pageCount}
          total={total}
          pageSize={PAGE_SIZE}
          basePath="/accessi"
          query={query}
          label="Pagine dello storico ingressi"
        >
          <AccessLogList logs={accessLogs} profilePhotoUrls={Object.fromEntries(photoUrlMap)} />
        </PagedList>
      )}
    </FullListShell>
  );
}
