import { db } from "@gestionale/db";

import { Section } from "@/components/ui/page";

/**
 * Server component: compleanni di oggi e di domani per la dashboard admin.
 * Se non ce ne sono non compare.
 *
 * Il filtro mese+giorno è fatto in memoria per semplicità: il numero di iscritti
 * in una palestra non giustifica query su `EXTRACT(MONTH/DAY FROM ...)` con index dedicati.
 */
export async function BirthdayBanner() {
  const users = await db.user.findMany({
    where: { dateOfBirth: { not: null } },
    select: { id: true, firstName: true, lastName: true, dateOfBirth: true }
  });

  const today = new Date();
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  const todaysBirthdays = users.filter((u) => sameMonthDay(u.dateOfBirth!, today));
  const tomorrowsBirthdays = users.filter((u) => sameMonthDay(u.dateOfBirth!, tomorrow));

  if (todaysBirthdays.length === 0 && tomorrowsBirthdays.length === 0) {
    return null;
  }

  const names = (list: typeof users) => list.map((u) => `${u.firstName} ${u.lastName}`).join(", ");

  return (
    <Section title="Compleanni">
      <dl className="ui-facts dash-birthdays" data-flush="true">
        {todaysBirthdays.length > 0 ? (
          <>
            <dt>Oggi</dt>
            <dd>{names(todaysBirthdays)}</dd>
          </>
        ) : null}
        {tomorrowsBirthdays.length > 0 ? (
          <>
            <dt>Domani</dt>
            <dd>{names(tomorrowsBirthdays)}</dd>
          </>
        ) : null}
      </dl>
    </Section>
  );
}

function sameMonthDay(a: Date, b: Date): boolean {
  const da = new Date(a);
  return da.getUTCMonth() === b.getUTCMonth() && da.getUTCDate() === b.getUTCDate();
}
