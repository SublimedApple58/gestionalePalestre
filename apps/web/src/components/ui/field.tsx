import { type InputHTMLAttributes, type ReactNode, type Ref, type TextareaHTMLAttributes } from "react";

import { cx } from "@/lib/cx";

type FieldProps = {
  label: ReactNode;
  /** Nota a destra dell'etichetta (es. «facoltativo»). */
  aside?: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  /** `div` quando il contenuto non è un solo controllo (gruppi, righe). */
  as?: "label" | "div";
  className?: string;
  children: ReactNode;
};

/** Etichetta sopra, controllo sotto, eventuale nota o errore in fondo. */
export function Field({ label, aside, hint, error, as = "label", className, children }: FieldProps) {
  const Tag = as;
  return (
    <Tag className={cx("ui-field", className)}>
      <span className="ui-label">
        <span>{label}</span>
        {aside ? <span className="ui-label-aside">{aside}</span> : null}
      </span>
      {children}
      {error ? (
        <span className="ui-hint" data-tone="bad" role="alert">
          {error}
        </span>
      ) : hint ? (
        <span className="ui-hint">{hint}</span>
      ) : null}
    </Tag>
  );
}

export type ControlSize = "sm" | "md" | "lg";

export type InputProps = Omit<InputHTMLAttributes<HTMLInputElement>, "size" | "prefix"> & {
  ref?: Ref<HTMLInputElement>;
  size?: ControlSize;
  /** Icona a sinistra. */
  icon?: ReactNode;
  /** Testo fisso prima o dopo il valore (es. «€», «giorni»). */
  prefix?: ReactNode;
  suffix?: ReactNode;
  /** Contenuto libero a destra (tasti dentro al campo). */
  trailing?: ReactNode;
  invalid?: boolean;
  wrapClassName?: string;
};

/** Campo di testo unico: stessa altezza e raggio di bottoni e select. */
export function Input({
  size = "md",
  icon,
  prefix,
  suffix,
  trailing,
  invalid,
  wrapClassName,
  disabled,
  ...rest
}: InputProps) {
  return (
    <span
      className={cx("ui-input", wrapClassName)}
      data-size={size}
      data-invalid={invalid ? "true" : undefined}
      data-disabled={disabled ? "true" : undefined}
    >
      {icon}
      {prefix ? <span className="ui-input-affix">{prefix}</span> : null}
      <input disabled={disabled} aria-invalid={invalid || undefined} {...rest} />
      {suffix ? <span className="ui-input-affix">{suffix}</span> : null}
      {trailing}
    </span>
  );
}

export type TextareaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & {
  ref?: Ref<HTMLTextAreaElement>;
  invalid?: boolean;
  wrapClassName?: string;
};

export function Textarea({ invalid, wrapClassName, disabled, ...rest }: TextareaProps) {
  return (
    <span
      className={cx("ui-input", wrapClassName)}
      data-multiline="true"
      data-invalid={invalid ? "true" : undefined}
      data-disabled={disabled ? "true" : undefined}
    >
      <textarea disabled={disabled} aria-invalid={invalid || undefined} {...rest} />
    </span>
  );
}
