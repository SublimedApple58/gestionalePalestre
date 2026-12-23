"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";

import { DateRangePicker, todayYmd, type DateRangeShortcut } from "@/components/ui/date-picker";

function ymd(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

const PRESETS: DateRangeShortcut[] = [
  {
    label: "Oggi",
    range: () => {
      const t = ymd(new Date());
      return { from: t, to: t };
    }
  },
  {
    label: "Ieri",
    range: () => {
      const y = ymd(new Date(Date.now() - 86400000));
      return { from: y, to: y };
    }
  },
  {
    label: "Ultimi 7 giorni",
    range: () => ({ from: ymd(new Date(Date.now() - 6 * 86400000)), to: ymd(new Date()) })
  },
  {
    label: "Ultimi 30 giorni",
    range: () => ({ from: ymd(new Date(Date.now() - 29 * 86400000)), to: ymd(new Date()) })
  },
  {
    label: "Questo mese",
    range: () => {
      const now = new Date();
      return { from: ymd(new Date(now.getFullYear(), now.getMonth(), 1)), to: ymd(now) };
    }
  }
];

/** Periodo dello storico ingressi: scrive l'indirizzo, il server filtra. */
export function AccessLogFilter({ from, to }: { from: string | null; to: string | null }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function apply(nextFrom: string | null, nextTo: string | null) {
    const q = new URLSearchParams();
    if (nextFrom) q.set("from", nextFrom);
    if (nextTo) q.set("to", nextTo);
    const tail = q.toString();
    startTransition(() => router.push(tail ? `/accessi?${tail}` : "/accessi", { scroll: false }));
  }

  return (
    <div aria-busy={pending}>
      <DateRangePicker
        from={from}
        to={to}
        onChange={apply}
        placeholder="Tutto il periodo"
        max={todayYmd()}
        shortcuts={PRESETS}
      />
    </div>
  );
}
