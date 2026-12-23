import { Archivo, Open_Sans } from "next/font/google";

/**
 * Carattere dell'interfaccia: Archivo variabile, con l'asse della larghezza.
 * I titoli usano la versione larga, che riprende le lettere del logo.
 */
export const archivo = Archivo({
  subsets: ["latin"],
  axes: ["wdth"],
  variable: "--font-archivo",
  display: "swap"
});

/** Carattere del foglio A4 della scheda (vista di stampa e PDF). */
export const openSans = Open_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"]
});
