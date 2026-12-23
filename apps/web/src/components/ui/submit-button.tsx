"use client";

import { useFormStatus } from "react-dom";

import { Button, type ButtonProps } from "./button";

/**
 * Bottone d'invio di un form con `action`: gira da solo mentre l'azione è in
 * corso. Va messo dentro al `<form>`.
 */
export function SubmitButton({ variant = "primary", loading, ...rest }: Omit<ButtonProps, "type">) {
  const { pending } = useFormStatus();
  return <Button type="submit" variant={variant} loading={loading || pending} {...rest} />;
}
