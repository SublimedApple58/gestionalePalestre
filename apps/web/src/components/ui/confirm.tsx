"use client";

import { AlertDialog as RadixAlert } from "radix-ui";
import { createContext, type ReactNode, useCallback, useContext, useRef, useState } from "react";

import { Button } from "./button";

export type ConfirmOptions = {
  title: string;
  description?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  /** `danger` per ciò che cancella o non si può annullare. */
  tone?: "default" | "danger";
};

type ConfirmFn = (options: ConfirmOptions) => Promise<boolean>;

const ConfirmContext = createContext<ConfirmFn>(async () => false);

/**
 * `const confirm = useConfirm(); if (await confirm({ title })) …`
 * Sostituisce `window.confirm` e i popconfirm: stessa finestra ovunque.
 */
export function useConfirm(): ConfirmFn {
  return useContext(ConfirmContext);
}

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [options, setOptions] = useState<ConfirmOptions | null>(null);
  const [open, setOpen] = useState(false);
  const resolver = useRef<((value: boolean) => void) | null>(null);

  const confirm = useCallback<ConfirmFn>((next) => {
    setOptions(next);
    setOpen(true);
    return new Promise<boolean>((resolve) => {
      resolver.current = resolve;
    });
  }, []);

  const settle = (value: boolean) => {
    resolver.current?.(value);
    resolver.current = null;
    setOpen(false);
  };

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <RadixAlert.Root open={open} onOpenChange={(next) => (next ? setOpen(true) : settle(false))}>
        <RadixAlert.Portal>
          <RadixAlert.Overlay className="ui-scrim" />
          <RadixAlert.Content className="ui-dialog" data-size="sm">
            <div className="ui-dialog-head">
              <div className="ui-dialog-titles">
                <RadixAlert.Title className="ui-dialog-title">{options?.title}</RadixAlert.Title>
                {options?.description ? (
                  <RadixAlert.Description className="ui-dialog-desc">{options.description}</RadixAlert.Description>
                ) : null}
              </div>
            </div>
            <div className="ui-dialog-foot" style={{ boxShadow: "none" }}>
              <RadixAlert.Cancel asChild>
                <Button variant="ghost">{options?.cancelLabel ?? "Annulla"}</Button>
              </RadixAlert.Cancel>
              <Button variant={options?.tone === "danger" ? "primary" : "inverse"} onClick={() => settle(true)} autoFocus>
                {options?.confirmLabel ?? "Conferma"}
              </Button>
            </div>
          </RadixAlert.Content>
        </RadixAlert.Portal>
      </RadixAlert.Root>
    </ConfirmContext.Provider>
  );
}
