/** Unisce nomi di classe saltando i valori vuoti. */
export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}
