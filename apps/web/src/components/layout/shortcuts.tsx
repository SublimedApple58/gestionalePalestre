"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

import { Dialog } from "@/components/ui/dialog";
import { Kbd } from "@/components/ui/kbd";

export type GoShortcut = { key: string; label: string; href: string };

function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName);
}

/** Una finestra, un menu o un pannello aperto si prende la tastiera. */
function overlayOpen(): boolean {
  return Boolean(document.querySelector('[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]'));
}

type UseShortcutsArgs = {
  go: GoShortcut[];
  onPalette: () => void;
  onHelp: () => void;
};

/**
 * Scorciatoie di tutta l'app:
 *  ⌘K / Ctrl+K  ricerca rapida            /   ricerca della pagina
 *  G poi lettera  cambia sezione          N   «nuovo» nella pagina (se c'è)
 *  ?  elenco delle scorciatoie
 */
export function useGlobalShortcuts({ go, onPalette, onHelp }: UseShortcutsArgs) {
  const router = useRouter();
  const pendingG = useRef<number | null>(null);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        onPalette();
        return;
      }
      if (event.metaKey || event.ctrlKey || event.altKey || isTyping(event.target) || overlayOpen()) return;

      const key = event.key.toLowerCase();

      if (pendingG.current !== null) {
        window.clearTimeout(pendingG.current);
        pendingG.current = null;
        const target = go.find((item) => item.key === key);
        if (target) {
          event.preventDefault();
          router.push(target.href);
        }
        return;
      }

      if (key === "g") {
        pendingG.current = window.setTimeout(() => (pendingG.current = null), 900);
        return;
      }

      if (event.key === "/") {
        event.preventDefault();
        const search = document.querySelector<HTMLInputElement>("[data-page-search]");
        if (search) {
          search.focus();
          search.select();
        } else {
          onPalette();
        }
        return;
      }

      if (event.key === "?") {
        event.preventDefault();
        onHelp();
        return;
      }

      if (key === "n") {
        const create = document.querySelector<HTMLElement>("[data-shortcut-new]");
        if (create) {
          event.preventDefault();
          create.click();
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [go, onPalette, onHelp, router]);
}

export function ShortcutsDialog({
  open,
  onOpenChange,
  go,
  isMac
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  go: GoShortcut[];
  isMac: boolean;
}) {
  const rows: Array<[string, string]> = [
    [isMac ? "⌘ K" : "Ctrl K", "Ricerca rapida"],
    ["/", "Cerca nella pagina"],
    ["N", "Nuovo (dove la pagina lo prevede)"],
    ...go.map<[string, string]>((item) => [`G ${item.key.toUpperCase()}`, `Vai a ${item.label}`]),
    ["Esc", "Chiudi finestre e pannelli"],
    ["?", "Questo elenco"]
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange} title="Scorciatoie da tastiera" size="sm">
      <ul className="ui-rows" data-flush="true">
        {rows.map(([keys, label]) => (
          <li key={keys} className="ui-row">
            <span className="ui-row-main">{label}</span>
            <Kbd keys={keys} />
          </li>
        ))}
      </ul>
    </Dialog>
  );
}
