import Link from "next/link";
import { type AnchorHTMLAttributes, type ButtonHTMLAttributes, type ReactNode, type Ref } from "react";

import { cx } from "@/lib/cx";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "inverse";
export type ButtonSize = "sm" | "md" | "lg";

type ButtonLook = {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Icona prima dell'etichetta. */
  icon?: ReactNode;
  /** Icona dopo l'etichetta. */
  iconRight?: ReactNode;
  /** Occupa tutta la larghezza disponibile. */
  block?: boolean;
  /** Mostra la rotella e blocca i clic; l'etichetta resta al suo posto. */
  loading?: boolean;
};

function lookAttrs({ variant = "secondary", size = "md", block, loading }: ButtonLook, iconOnly: boolean) {
  return {
    "data-variant": variant,
    "data-size": size,
    "data-block": block ? "true" : undefined,
    "data-loading": loading ? "true" : undefined,
    "data-icon-only": iconOnly ? "true" : undefined
  };
}

function content(icon: ReactNode, iconRight: ReactNode, loading: boolean | undefined, children: ReactNode) {
  return (
    <>
      {loading ? <span className="ui-spinner" aria-hidden="true" /> : icon}
      {children}
      {iconRight}
    </>
  );
}

export type ButtonProps = ButtonLook &
  ButtonHTMLAttributes<HTMLButtonElement> & {
    ref?: Ref<HTMLButtonElement>;
  };

/**
 * Bottone unico del gestionale. `primary` è l'azione principale della pagina
 * (una sola), `secondary` le altre, `ghost` le azioni di contorno, `danger`
 * quelle che tolgono qualcosa, `inverse` le conferme positive.
 */
export function Button({
  variant,
  size,
  icon,
  iconRight,
  block,
  loading,
  className,
  children,
  type = "button",
  disabled,
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cx("ui-btn", className)}
      disabled={disabled}
      aria-busy={loading || undefined}
      {...lookAttrs({ variant, size, block, loading }, !children)}
      {...rest}
    >
      {content(icon, iconRight, loading, children)}
    </button>
  );
}

export type ButtonLinkProps = ButtonLook &
  Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & {
    href: string;
    /** Link fuori dal gestionale o a un file: usa un `<a>` semplice. */
    external?: boolean;
    prefetch?: boolean;
  };

/** Stesso aspetto del bottone, ma porta a un indirizzo. */
export function ButtonLink({
  variant,
  size,
  icon,
  iconRight,
  block,
  loading,
  className,
  children,
  href,
  external,
  prefetch,
  ...rest
}: ButtonLinkProps) {
  const attrs = {
    className: cx("ui-btn", className),
    ...lookAttrs({ variant, size, block, loading }, !children),
    ...rest
  };

  if (external) {
    return (
      <a href={href} {...attrs}>
        {content(icon, iconRight, loading, children)}
      </a>
    );
  }

  return (
    <Link href={href} prefetch={prefetch} {...attrs}>
      {content(icon, iconRight, loading, children)}
    </Link>
  );
}
