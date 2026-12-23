"use client";

import { useRouter } from "next/navigation";
import { useTransition, type MouseEvent, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { paginationItems } from "@/lib/user-list";

type PagedListProps = {
  /** Pagina corrente (da 1) e numero di pagine. */
  page: number;
  pageCount: number;
  /** Righe in tutto e righe per pagina: servono per «51–100 di 1.240». */
  total: number;
  pageSize: number;
  /** Indirizzo della sezione e parametri da conservare (filtri). */
  basePath: string;
  query?: Record<string, string>;
  /** Nome dell'elenco per chi usa un lettore di schermo. */
  label: string;
  children: ReactNode;
};

/**
 * Elenco a pagine numerate con la pagina nell'indirizzo (`pagina=`). Il
 * contenuto arriva dal server; al cambio pagina resta al suo posto, attenuato,
 * finché non arriva quello nuovo (niente salto allo skeleton).
 */
export function PagedList({ page, pageCount, total, pageSize, basePath, query = {}, label, children }: PagedListProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const hrefFor = (target: number) => {
    const qs = new URLSearchParams(query);
    if (target > 1) qs.set("pagina", String(target));
    const tail = qs.toString();
    return tail ? `${basePath}?${tail}` : basePath;
  };

  const go = (event: MouseEvent<HTMLAnchorElement>, target: number) => {
    // Con Ctrl/Cmd o tasto centrale si lascia aprire il link in un'altra scheda.
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
    event.preventDefault();
    startTransition(() => router.push(hrefFor(target)));
  };

  const numberFormat = new Intl.NumberFormat("it-IT");
  const first = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const last = Math.min(total, page * pageSize);

  return (
    <>
      <div className={pending ? "paged-list is-pending" : "paged-list"} aria-busy={pending}>
        {children}
      </div>

      <nav className="utenti-pagination" aria-label={label}>
        <span className="utenti-pagination-info">
          {`${numberFormat.format(first)}–${numberFormat.format(last)} di ${numberFormat.format(total)}`}
        </span>
        {pageCount > 1 ? (
          <div className="utenti-pages">
            {page > 1 ? (
              <a
                className="utenti-page-btn"
                href={hrefFor(page - 1)}
                onClick={(e) => go(e, page - 1)}
                aria-label="Pagina precedente"
              >
                <ChevronLeft size={16} aria-hidden="true" />
              </a>
            ) : (
              <span className="utenti-page-btn is-disabled" aria-hidden="true">
                <ChevronLeft size={16} />
              </span>
            )}
            {paginationItems(page, pageCount).map((item, index) =>
              item === null ? (
                <span key={`gap-${index}`} className="utenti-page-gap" aria-hidden="true">
                  …
                </span>
              ) : item === page ? (
                <span key={item} className="utenti-page-btn active" aria-current="page">
                  {item}
                </span>
              ) : (
                <a
                  key={item}
                  className="utenti-page-btn"
                  href={hrefFor(item)}
                  onClick={(e) => go(e, item)}
                  aria-label={`Pagina ${item}`}
                >
                  {item}
                </a>
              )
            )}
            {page < pageCount ? (
              <a
                className="utenti-page-btn"
                href={hrefFor(page + 1)}
                onClick={(e) => go(e, page + 1)}
                aria-label="Pagina successiva"
              >
                <ChevronRight size={16} aria-hidden="true" />
              </a>
            ) : (
              <span className="utenti-page-btn is-disabled" aria-hidden="true">
                <ChevronRight size={16} />
              </span>
            )}
          </div>
        ) : null}
      </nav>
    </>
  );
}
