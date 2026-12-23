"use client";

import { X } from "lucide-react";
import { Dialog as RadixDialog } from "radix-ui";
import { type ReactNode } from "react";

import { cx } from "@/lib/cx";
import { IconButton } from "./icon-button";

type OverlayProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  /** Riga sotto il titolo. Senza, il dialog dichiara di non avere descrizione. */
  description?: ReactNode;
  /** Barra in fondo con le azioni (a destra). */
  footer?: ReactNode;
  children?: ReactNode;
  className?: string;
  /** Non si chiude cliccando fuori (form lunghi: si evita di perdere i dati). */
  dismissOnOutside?: boolean;
};

/**
 * All'apertura il fuoco va al pannello, non al primo bottone (che è la X e
 * mostrerebbe il suo tooltip). Se un campo ha già preso il fuoco, resta lì.
 */
function focusPanel(event: Event) {
  const panel = event.currentTarget as HTMLElement | null;
  if (!panel) return;
  event.preventDefault();
  if (!panel.contains(document.activeElement)) panel.focus();
}

type DialogProps = OverlayProps & {
  size?: "sm" | "md" | "lg" | "xl";
};

/**
 * Finestra al centro (da telefono sale dal basso). Fuoco intrappolato, Esc
 * chiude, il fuoco torna a chi l'ha aperta.
 */
export function Dialog({
  open,
  onOpenChange,
  title,
  description,
  footer,
  children,
  className,
  size = "md",
  dismissOnOutside = true
}: DialogProps) {
  return (
    <RadixDialog.Root open={open} onOpenChange={onOpenChange}>
      <RadixDialog.Portal>
        <RadixDialog.Overlay className="ui-scrim" />
        <RadixDialog.Content
          className={cx("ui-dialog", className)}
          data-size={size}
          {...(description ? {} : { "aria-describedby": undefined })}
          onInteractOutside={dismissOnOutside ? undefined : (event) => event.preventDefault()}
          onOpenAutoFocus={focusPanel}
        >
          <div className="ui-dialog-head">
            <div className="ui-dialog-titles">
              <RadixDialog.Title className="ui-dialog-title">{title}</RadixDialog.Title>
              {description ? (
                <RadixDialog.Description className="ui-dialog-desc">{description}</RadixDialog.Description>
              ) : null}
            </div>
            <RadixDialog.Close asChild>
              <IconButton label="Chiudi" shortcut="Esc">
                <X aria-hidden="true" />
              </IconButton>
            </RadixDialog.Close>
          </div>
          <div className="ui-dialog-body">{children}</div>
          {footer ? <div className="ui-dialog-foot">{footer}</div> : null}
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  );
}

type DrawerProps = Omit<OverlayProps, "title" | "description"> & {
  /** Titolo per i lettori di schermo; l'intestazione visibile è `header`. */
  label: string;
  /** Contenuto dell'intestazione (a sinistra della X). */
  header: ReactNode;
  size?: "md" | "lg";
  bodyClassName?: string;
};

/** Pannello laterale a destra (da telefono a tutto schermo). */
export function Drawer({
  open,
  onOpenChange,
  label,
  header,
  footer,
  children,
  className,
  bodyClassName,
  size = "md",
  dismissOnOutside = true
}: DrawerProps) {
  return (
    <RadixDialog.Root open={open} onOpenChange={onOpenChange}>
      <RadixDialog.Portal>
        <RadixDialog.Overlay className="ui-scrim" />
        <RadixDialog.Content
          className={cx("ui-drawer", className)}
          data-size={size}
          aria-describedby={undefined}
          onInteractOutside={dismissOnOutside ? undefined : (event) => event.preventDefault()}
          onOpenAutoFocus={focusPanel}
        >
          <RadixDialog.Title className="sr-only">{label}</RadixDialog.Title>
          <div className="ui-drawer-head">
            <div className="ui-drawer-titles">{header}</div>
            <RadixDialog.Close asChild>
              <IconButton label="Chiudi" shortcut="Esc">
                <X aria-hidden="true" />
              </IconButton>
            </RadixDialog.Close>
          </div>
          <div className={cx("ui-drawer-body", bodyClassName)}>{children}</div>
          {footer ? <div className="ui-drawer-foot">{footer}</div> : null}
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  );
}
