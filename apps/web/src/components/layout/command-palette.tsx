"use client";

import { useRouter } from "next/navigation";
import { CornerDownLeft, Search, User as UserIcon } from "lucide-react";
import { Dialog as RadixDialog } from "radix-ui";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { UserRole } from "@gestionale/db";

import { Kbd } from "@/components/ui/kbd";
import { roleLabel } from "@/lib/roles";

export type PaletteCommand = {
  id: string;
  label: string;
  /** Parole in più con cui la voce si trova (non mostrate). */
  keywords?: string;
  hint?: string;
  icon: ReactNode;
  href?: string;
  run?: () => void;
};

type FoundUser = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: UserRole;
};

type Row = { key: string; group: "users" | "go"; icon: ReactNode; label: string; hint?: string; select: () => void };

type CommandPaletteProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  commands: PaletteCommand[];
  /** Solo l'admin cerca fra gli utenti. */
  canSearchUsers: boolean;
};

/**
 * Ricerca rapida (⌘K): si scrive un nome e si apre la scheda dell'utente, o
 * il nome di una sezione e ci si va. Frecce e Invio, senza toccare il mouse.
 */
export function CommandPalette({ open, onOpenChange, commands, canSearchUsers }: CommandPaletteProps) {
  return (
    <RadixDialog.Root open={open} onOpenChange={onOpenChange}>
      <RadixDialog.Portal>
        <RadixDialog.Overlay className="ui-scrim" />
        <RadixDialog.Content className="ui-cmd" aria-describedby={undefined}>
          <RadixDialog.Title className="sr-only">Ricerca rapida</RadixDialog.Title>
          <PaletteBody onOpenChange={onOpenChange} commands={commands} canSearchUsers={canSearchUsers} />
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  );
}

/** Montato solo a finestra aperta: a ogni apertura riparte vuoto. */
function PaletteBody({ onOpenChange, commands, canSearchUsers }: Omit<CommandPaletteProps, "open">) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [users, setUsers] = useState<FoundUser[]>([]);
  const [searching, setSearching] = useState(false);
  const [active, setActive] = useState(0);
  const listRef = useRef<HTMLDivElement | null>(null);

  const q = query.trim();

  useEffect(() => {
    if (!canSearchUsers || q.length < 2) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(`/api/utenti/cerca?q=${encodeURIComponent(q)}`, { signal: controller.signal });
        if (!response.ok) throw new Error(String(response.status));
        const data = (await response.json()) as { users: FoundUser[] };
        setUsers(data.users);
        setActive(0);
        setSearching(false);
      } catch {
        if (!controller.signal.aborted) {
          setUsers([]);
          setSearching(false);
        }
      }
    }, 140);
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [q, canSearchUsers]);

  const rows = useMemo<Row[]>(() => {
    const go = (href: string) => () => {
      onOpenChange(false);
      router.push(href);
    };
    const needle = q.toLowerCase();
    const matching = commands.filter(
      (command) => !needle || `${command.label} ${command.keywords ?? ""}`.toLowerCase().includes(needle)
    );
    return [
      ...users.map<Row>((user) => ({
        key: `u-${user.id}`,
        group: "users",
        icon: <UserIcon aria-hidden="true" />,
        label: `${user.firstName} ${user.lastName}`,
        hint: user.role === UserRole.SUBSCRIBER ? user.email : `${roleLabel(user.role)} · ${user.email}`,
        select: go(`/utenti?utente=${user.id}`)
      })),
      ...matching.map<Row>((command) => ({
        key: command.id,
        group: "go",
        icon: command.icon,
        label: command.label,
        hint: command.hint,
        select: command.href
          ? go(command.href)
          : () => {
              onOpenChange(false);
              command.run?.();
            }
      }))
    ];
  }, [commands, users, q, router, onOpenChange]);

  const move = (delta: number) => {
    if (rows.length === 0) return;
    const next = (active + delta + rows.length) % rows.length;
    setActive(next);
    listRef.current?.querySelector<HTMLElement>(`[data-index="${next}"]`)?.scrollIntoView({ block: "nearest" });
  };

  const renderGroup = (group: Row["group"], title: string) => {
    const items = rows.map((row, index) => ({ row, index })).filter(({ row }) => row.group === group);
    if (items.length === 0) return null;
    return (
      <div className="ui-cmd-group" role="group" aria-label={title}>
        <p className="ui-cmd-group-title">{title}</p>
        {items.map(({ row, index }) => (
          <button
            key={row.key}
            type="button"
            role="option"
            aria-selected={index === active}
            data-index={index}
            data-active={index === active ? "true" : undefined}
            className="ui-cmd-item"
            onMouseMove={() => setActive(index)}
            onClick={row.select}
          >
            {row.icon}
            <span className="ui-cmd-item-text">
              <span>{row.label}</span>
              {row.hint ? <small>{row.hint}</small> : null}
            </span>
            {index === active ? <CornerDownLeft aria-hidden="true" /> : null}
          </button>
        ))}
      </div>
    );
  };

  return (
    <>
      <div className="ui-cmd-input">
        <Search aria-hidden="true" />
        <input
          autoFocus
          value={query}
          placeholder={canSearchUsers ? "Cerca un utente o una sezione" : "Cerca una sezione"}
          aria-label="Ricerca rapida"
          autoComplete="off"
          spellCheck={false}
          role="combobox"
          aria-expanded="true"
          aria-controls="ui-cmd-list"
          onChange={(event) => {
            const next = event.target.value;
            setQuery(next);
            setActive(0);
            const willSearch = canSearchUsers && next.trim().length >= 2;
            setSearching(willSearch);
            if (!willSearch) setUsers([]);
          }}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown") {
              event.preventDefault();
              move(1);
            } else if (event.key === "ArrowUp") {
              event.preventDefault();
              move(-1);
            } else if (event.key === "Enter") {
              event.preventDefault();
              rows[active]?.select();
            }
          }}
        />
        {searching ? <span className="ui-spinner" aria-hidden="true" /> : null}
      </div>
      <div ref={listRef} id="ui-cmd-list" role="listbox" className="ui-cmd-list">
        {rows.length === 0 ? (
          <p className="ui-cmd-empty">{searching ? "Cerco…" : `Nessun risultato per «${q}»`}</p>
        ) : (
          <>
            {renderGroup("users", "Utenti")}
            {renderGroup("go", "Vai a")}
          </>
        )}
      </div>
      <div className="ui-cmd-foot">
        <span>
          <Kbd keys="↑ ↓" /> per scegliere
        </span>
        <span>
          <Kbd keys="↵" /> per aprire
        </span>
        <span>
          <Kbd keys="Esc" /> per chiudere
        </span>
      </div>
    </>
  );
}
