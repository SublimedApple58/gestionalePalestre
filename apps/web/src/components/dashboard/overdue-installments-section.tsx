"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Check, RefreshCw } from "lucide-react";
import { InstallmentStatus } from "@gestionale/db";

import {
  retryInstallmentChargeActionState,
  markInstallmentPaidActionState
} from "@/app/actions/dashboard-actions";
import { Button } from "@/components/ui/button";
import { Status } from "@/components/ui/status";
import { formatEuroCents } from "@/lib/subscription";

import type { OverdueInstallmentRow } from "./admin-dashboard";
import { DashList } from "./dash-list";

type Props = {
  installments: OverdueInstallmentRow[];
  limit?: number;
  href?: string;
};

function InstallmentActionRow({ installment }: { installment: OverdueInstallmentRow }) {
  const [retryResult, retryAction, retryPending] = useActionState(
    retryInstallmentChargeActionState,
    null
  );
  const [markPaidResult, markPaidAction, markPaidPending] = useActionState(
    markInstallmentPaidActionState,
    null
  );

  const result = retryResult ?? markPaidResult;
  const isFailed = installment.status === InstallmentStatus.FAILED;
  const { user } = installment.plan;

  return (
    <li className="ui-row dash-action-row" data-align="start">
      <div className="ui-row-main">
        <Link href={`/utenti?utente=${user.id}`} className="ui-row-title dash-row-link">
          {user.firstName} {user.lastName}
        </Link>
        <div className="ui-row-sub" data-wrap="true">
          Rata {installment.sequenceNumber} di {installment.plan.installmentsCount} ·{" "}
          {formatEuroCents(installment.amountCents)} · scadenza{" "}
          {new Date(installment.dueAt).toLocaleDateString("it-IT")}
        </div>
        {installment.failureReason ? (
          <div className="ui-row-sub" data-wrap="true">
            {installment.failureReason}
          </div>
        ) : null}
        {result ? (
          <Status tone={result.ok ? "ok" : "bad"} strong wrap className="dash-row-result">
            {result.message}
          </Status>
        ) : null}
      </div>
      <div className="dash-row-actions">
        <Status tone="bad" strong>
          {isFailed ? "Fallita" : "Scaduta"}
        </Status>
        <form action={retryAction}>
          <input type="hidden" name="installmentId" value={installment.id} />
          <Button type="submit" size="sm" icon={<RefreshCw aria-hidden="true" />} loading={retryPending}>
            Ritenta
          </Button>
        </form>
        <form action={markPaidAction}>
          <input type="hidden" name="installmentId" value={installment.id} />
          <Button
            type="submit"
            size="sm"
            variant="inverse"
            icon={<Check aria-hidden="true" />}
            loading={markPaidPending}
          >
            Pagata
          </Button>
        </form>
      </div>
    </li>
  );
}

export function OverdueInstallmentsSection({ installments, limit, href }: Props) {
  const visible = typeof limit === "number" ? installments.slice(0, limit) : installments;

  return (
    <DashList title="Rate in sofferenza" count={installments.length} tone="bad" limit={limit} href={href}>
      <ul className="ui-rows">
        {visible.map((inst) => (
          <InstallmentActionRow key={inst.id} installment={inst} />
        ))}
      </ul>
    </DashList>
  );
}
