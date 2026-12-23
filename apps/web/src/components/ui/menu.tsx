"use client";

import { DropdownMenu as RadixMenu, Popover as RadixPopover } from "radix-ui";
import { type ReactElement, type ReactNode } from "react";

import { cx } from "@/lib/cx";
import { Kbd } from "./kbd";

export type MenuItem =
  | {
      type?: "item";
      label: ReactNode;
      icon?: ReactNode;
      shortcut?: string;
      tone?: "default" | "bad";
      disabled?: boolean;
      onSelect?: () => void;
    }
  | { type: "separator" }
  | { type: "label"; label: ReactNode };

type MenuProps = {
  /** Elemento che apre il menu (un bottone). */
  trigger: ReactElement;
  items: MenuItem[];
  align?: "start" | "center" | "end";
  side?: "top" | "right" | "bottom" | "left";
};

/** Menu di azioni: frecce per muoversi, Invio per scegliere, Esc per chiudere. */
export function Menu({ trigger, items, align = "end", side = "bottom" }: MenuProps) {
  return (
    <RadixMenu.Root>
      <RadixMenu.Trigger asChild>{trigger}</RadixMenu.Trigger>
      <RadixMenu.Portal>
        <RadixMenu.Content className="ui-pop" align={align} side={side} sideOffset={6} collisionPadding={8}>
          {items.map((item, index) => {
            if (item.type === "separator") {
              return <RadixMenu.Separator key={index} className="ui-pop-sep" />;
            }
            if (item.type === "label") {
              return (
                <RadixMenu.Label key={index} className="ui-pop-label">
                  {item.label}
                </RadixMenu.Label>
              );
            }
            return (
              <RadixMenu.Item
                key={index}
                className="ui-pop-item"
                data-tone={item.tone}
                disabled={item.disabled}
                onSelect={item.onSelect}
              >
                {item.icon}
                <span className="ui-pop-item-text">{item.label}</span>
                {item.shortcut ? (
                  <span className="ui-pop-item-aside">
                    <Kbd keys={item.shortcut} />
                  </span>
                ) : null}
              </RadixMenu.Item>
            );
          })}
        </RadixMenu.Content>
      </RadixMenu.Portal>
    </RadixMenu.Root>
  );
}

type PopoverProps = {
  trigger: ReactElement;
  children: ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  align?: "start" | "center" | "end";
  side?: "top" | "right" | "bottom" | "left";
  /** Spazio interno standard; `false` quando il contenuto ha già il suo. */
  padded?: boolean;
  className?: string;
};

/** Pannello libero ancorato a un bottone (filtri, piccoli form). */
export function Popover({
  trigger,
  children,
  open,
  onOpenChange,
  align = "start",
  side = "bottom",
  padded = true,
  className
}: PopoverProps) {
  return (
    <RadixPopover.Root open={open} onOpenChange={onOpenChange}>
      <RadixPopover.Trigger asChild>{trigger}</RadixPopover.Trigger>
      <RadixPopover.Portal>
        <RadixPopover.Content
          className={cx("ui-pop", className)}
          data-pad={padded ? "true" : undefined}
          align={align}
          side={side}
          sideOffset={6}
          collisionPadding={8}
        >
          {children}
        </RadixPopover.Content>
      </RadixPopover.Portal>
    </RadixPopover.Root>
  );
}
