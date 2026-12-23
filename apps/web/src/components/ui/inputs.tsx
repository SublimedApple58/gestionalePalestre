"use client";

import { Eye, EyeOff, Search, X } from "lucide-react";
import { useState } from "react";

import { Input, type InputProps } from "./field";
import { Kbd } from "./kbd";

/** Campo password con il tasto per mostrarla. */
export function PasswordInput(props: Omit<InputProps, "type" | "trailing">) {
  const [visible, setVisible] = useState(false);
  return (
    <Input
      {...props}
      type={visible ? "text" : "password"}
      trailing={
        <button
          type="button"
          className="ui-input-action"
          aria-label={visible ? "Nascondi password" : "Mostra password"}
          aria-pressed={visible}
          onClick={() => setVisible((v) => !v)}
        >
          {visible ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
        </button>
      }
    />
  );
}

type SearchInputProps = Omit<InputProps, "type" | "icon" | "trailing" | "onChange" | "value"> & {
  value: string;
  onValueChange: (value: string) => void;
  /** Tasto che porta il fuoco qui (di norma «/»): compare a destra a campo vuoto. */
  shortcut?: string;
};

/**
 * Ricerca di pagina. `data-page-search` la rende raggiungibile con «/».
 * Esc la svuota; a campo già vuoto toglie il fuoco.
 */
export function SearchInput({ value, onValueChange, shortcut, onKeyDown, ...rest }: SearchInputProps) {
  return (
    <Input
      {...rest}
      type="search"
      inputMode="search"
      autoComplete="off"
      spellCheck={false}
      enterKeyHint="search"
      data-page-search=""
      value={value}
      onChange={(event) => onValueChange(event.target.value)}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          if (value) {
            event.preventDefault();
            onValueChange("");
          } else {
            event.currentTarget.blur();
          }
        }
        onKeyDown?.(event);
      }}
      icon={<Search aria-hidden="true" />}
      trailing={
        value ? (
          <button type="button" className="ui-input-action" aria-label="Svuota la ricerca" onClick={() => onValueChange("")}>
            <X aria-hidden="true" />
          </button>
        ) : shortcut ? (
          <Kbd keys={shortcut} />
        ) : null
      }
    />
  );
}
