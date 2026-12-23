"use client";

import { type ReactNode } from "react";

import { Button, type ButtonProps } from "./button";
import { Tooltip } from "./tooltip";

type IconButtonProps = Omit<ButtonProps, "children" | "icon" | "iconRight"> & {
  /** Cosa fa il tasto: letto dai lettori di schermo e mostrato nel tooltip. */
  label: string;
  children: ReactNode;
  /** Scorciatoia da mostrare nel tooltip. */
  shortcut?: string;
  /** `false` per non mostrare il tooltip (es. dentro a un menu). */
  tooltip?: boolean;
};

/** Bottone quadrato con la sola icona. Ha sempre un nome e un tooltip. */
export function IconButton({ label, children, shortcut, tooltip = true, variant = "ghost", ...rest }: IconButtonProps) {
  const button = <Button variant={variant} aria-label={label} icon={children} {...rest} />;
  if (!tooltip) return button;
  return (
    <Tooltip label={label} shortcut={shortcut}>
      {button}
    </Tooltip>
  );
}
