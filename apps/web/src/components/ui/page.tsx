import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { type ReactNode } from "react";

import { cx } from "@/lib/cx";

type PageProps = {
  /** `wide` per le tabelle larghe, `narrow` per form e letture. */
  width?: "default" | "wide" | "narrow";
  /** I dati veri entrano con un movimento corto al posto dello skeleton. */
  enter?: boolean;
  className?: string;
  children: ReactNode;
  "aria-busy"?: boolean;
};

/** Contenitore di ogni pagina dentro la cornice. */
export function Page({ width = "default", enter = true, className, children, ...rest }: PageProps) {
  return (
    <main
      className={cx("ui-page", enter && "page-enter", className)}
      data-width={width === "default" ? undefined : width}
      {...rest}
    >
      {children}
    </main>
  );
}

type PageHeaderProps = {
  title: ReactNode;
  /** Dato accanto al titolo (es. «1.227»). */
  aside?: ReactNode;
  /** Una riga sotto il titolo, solo se dice qualcosa che serve. */
  lede?: ReactNode;
  /** Link «indietro» sopra il titolo. */
  back?: { href: string; label: string };
  /** Azioni a destra: al massimo una principale. */
  actions?: ReactNode;
  className?: string;
};

export function PageHeader({ title, aside, lede, back, actions, className }: PageHeaderProps) {
  return (
    <header className={cx("ui-page-header", className)}>
      <div className="ui-page-header-main">
        {back ? (
          <Link href={back.href} className="ui-link ui-page-back">
            <ArrowLeft data-dir="left" aria-hidden="true" />
            {back.label}
          </Link>
        ) : null}
        <h1 className="t-display ui-page-title">
          {title}
          {aside !== undefined && aside !== null ? <span className="ui-page-title-aside">{aside}</span> : null}
        </h1>
        {lede ? <p className="ui-page-lede">{lede}</p> : null}
      </div>
      {actions ? <div className="ui-page-actions">{actions}</div> : null}
    </header>
  );
}

type SectionProps = {
  title: ReactNode;
  /** Quanti elementi; `countTone="bad"` se chiedono attenzione. */
  count?: number;
  countTone?: "default" | "bad";
  /** Nota breve sotto il titolo. */
  note?: ReactNode;
  /** Azioni o link a destra del titolo. */
  actions?: ReactNode;
  /** `sm` dentro drawer e dialog: titolo più piccolo, sezioni divise da una riga. */
  size?: "md" | "sm";
  id?: string;
  className?: string;
  children: ReactNode;
};

/** Sezione di pagina: un titolo in chiaro e il contenuto sotto, senza cornice. */
export function Section({ title, count, countTone = "default", note, actions, size, id, className, children }: SectionProps) {
  return (
    <section className={cx("ui-section", className)} id={id} data-size={size === "sm" ? "sm" : undefined}>
      <div className="ui-section-head">
        <h2 className="ui-section-title">
          {title}
          {count !== undefined ? (
            <span className="ui-section-count" data-tone={countTone === "bad" && count > 0 ? "bad" : undefined}>
              {new Intl.NumberFormat("it-IT", { useGrouping: "always" }).format(count)}
            </span>
          ) : null}
        </h2>
        {actions ? <div className="ui-section-actions">{actions}</div> : null}
      </div>
      {note ? <p className="ui-section-note">{note}</p> : null}
      {children}
    </section>
  );
}

/** Link di testo con la freccia: «Vedi tutti», «Apri». */
export function ArrowLink({
  href,
  children,
  tone,
  className
}: {
  href: string;
  children: ReactNode;
  tone?: "brand";
  className?: string;
}) {
  return (
    <Link href={href} className={cx("ui-link", className)} data-tone={tone}>
      {children}
      <ArrowRight data-dir="right" aria-hidden="true" />
    </Link>
  );
}
