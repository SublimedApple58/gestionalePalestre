"use client";

import { createContext, useContext } from "react";
import { type UserRole } from "@gestionale/db";

/**
 * Ruolo dell'utente collegato, messo a disposizione dalla shell. Serve agli
 * skeleton (`loading.tsx`), che non ricevono dati dal server ma devono avere
 * la stessa forma della pagina che sta arrivando (la home cambia per ruolo).
 */
const ShellRoleContext = createContext<UserRole | null>(null);

export const ShellRoleProvider = ShellRoleContext.Provider;

export function useShellRole(): UserRole | null {
  return useContext(ShellRoleContext);
}
