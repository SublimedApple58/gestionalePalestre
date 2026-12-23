"use client";

import { Check } from "lucide-react";
import { Checkbox as RadixCheckbox, Switch as RadixSwitch } from "radix-ui";
import { type ReactNode } from "react";

import { cx } from "@/lib/cx";

type CheckboxProps = {
  name?: string;
  value?: string;
  checked?: boolean;
  defaultChecked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  required?: boolean;
  disabled?: boolean;
  /** Testo accanto alla casella; `hint` è la riga piccola sotto. */
  children?: ReactNode;
  hint?: ReactNode;
  className?: string;
  "aria-label"?: string;
};

/** Casella di spunta unica. Dentro a un form invia `name=on` come quella nativa. */
export function Checkbox({
  name,
  value,
  checked,
  defaultChecked,
  onCheckedChange,
  required,
  disabled,
  children,
  hint,
  className,
  ...rest
}: CheckboxProps) {
  return (
    <label className={cx("ui-check", className)} data-disabled={disabled ? "true" : undefined}>
      <RadixCheckbox.Root
        className="ui-check-box"
        name={name}
        value={value}
        checked={checked}
        defaultChecked={defaultChecked}
        onCheckedChange={(state) => onCheckedChange?.(state === true)}
        required={required}
        disabled={disabled}
        {...rest}
      >
        <RadixCheckbox.Indicator>
          <Check aria-hidden="true" />
        </RadixCheckbox.Indicator>
      </RadixCheckbox.Root>
      {children ? (
        <span className="ui-check-text">
          {children}
          {hint ? <small>{hint}</small> : null}
        </span>
      ) : null}
    </label>
  );
}

type SwitchProps = {
  name?: string;
  checked?: boolean;
  defaultChecked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  disabled?: boolean;
  children?: ReactNode;
  className?: string;
  "aria-label"?: string;
};

/** Interruttore acceso/spento, per le impostazioni che valgono subito. */
export function Switch({ children, className, ...rest }: SwitchProps) {
  const control = (
    <RadixSwitch.Root className="ui-switch" {...rest}>
      <RadixSwitch.Thumb className="ui-switch-thumb" />
    </RadixSwitch.Root>
  );
  if (!children) return control;
  return (
    <label className={cx("ui-switch-wrap", className)}>
      {control}
      <span>{children}</span>
    </label>
  );
}
