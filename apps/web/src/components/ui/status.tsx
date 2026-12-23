import { AlertTriangle, CheckCircle2, CircleAlert, Info } from "lucide-react";
import { type ReactNode } from "react";

import { cx } from "@/lib/cx";

export type Tone = "neutral" | "ok" | "warn" | "bad" | "info";

type StatusProps = {
  tone?: Tone;
  /** Colora anche il testo: solo per gli stati che chiedono attenzione. */
  strong?: boolean;
  /** Permette al testo di andare a capo. */
  wrap?: boolean;
  className?: string;
  children: ReactNode;
};

/** Stato di una cosa: un punto colorato e il testo. Mai una pillola. */
export function Status({ tone = "neutral", strong, wrap, className, children }: StatusProps) {
  return (
    <span
      className={cx("ui-status", className)}
      data-tone={tone}
      data-strong={strong ? "true" : undefined}
      data-wrap={wrap ? "true" : undefined}
    >
      {children}
    </span>
  );
}

const NOTICE_ICONS = { neutral: Info, info: Info, ok: CheckCircle2, warn: AlertTriangle, bad: CircleAlert } as const;

type NoticeProps = {
  tone?: Tone;
  /** Azione a destra del testo. */
  action?: ReactNode;
  className?: string;
  children: ReactNode;
};

/** Avviso dentro la pagina: errore di un form, blocco, informazione da sapere. */
export function Notice({ tone = "neutral", action, className, children }: NoticeProps) {
  const Icon = NOTICE_ICONS[tone];
  return (
    <div className={cx("ui-notice", className)} data-tone={tone} role={tone === "bad" ? "alert" : undefined}>
      <Icon aria-hidden="true" />
      <div className="ui-notice-body">{children}</div>
      {action}
    </div>
  );
}

type EmptyStateProps = {
  icon?: ReactNode;
  title?: ReactNode;
  children?: ReactNode;
  action?: ReactNode;
  /** `center` per una pagina intera vuota, `inline` dentro a una sezione. */
  layout?: "start" | "center" | "inline";
  className?: string;
};

/** Cosa mostrare quando non c'è niente da mostrare. */
export function EmptyState({ icon, title, children, action, layout = "start", className }: EmptyStateProps) {
  return (
    <div
      className={cx("ui-empty", className)}
      data-align={layout === "center" ? "center" : undefined}
      data-inline={layout === "inline" ? "true" : undefined}
    >
      {icon}
      {title ? <p className="ui-empty-title">{title}</p> : null}
      {children ? <p>{children}</p> : null}
      {action ? <div className="ui-empty-action">{action}</div> : null}
    </div>
  );
}
