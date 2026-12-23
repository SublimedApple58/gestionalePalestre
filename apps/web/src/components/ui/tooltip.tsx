"use client";

import { Tooltip as RadixTooltip } from "radix-ui";
import { type ReactElement, type ReactNode } from "react";

import { Kbd } from "./kbd";

export const TooltipProvider = RadixTooltip.Provider;

type TooltipProps = {
  label: ReactNode;
  shortcut?: string;
  side?: "top" | "right" | "bottom" | "left";
  children: ReactElement;
};

/** Spiegazione breve al passaggio del mouse o al fuoco. Sostituisce `title=`. */
export function Tooltip({ label, shortcut, side = "top", children }: TooltipProps) {
  return (
    <RadixTooltip.Root>
      <RadixTooltip.Trigger asChild>{children}</RadixTooltip.Trigger>
      <RadixTooltip.Portal>
        <RadixTooltip.Content className="ui-tooltip" side={side} sideOffset={6} collisionPadding={8}>
          {label}
          {shortcut ? <Kbd keys={shortcut} /> : null}
        </RadixTooltip.Content>
      </RadixTooltip.Portal>
    </RadixTooltip.Root>
  );
}
