import { WorkoutSetType } from "@gestionale/db";

/** Etichette tipo-set, coerenti con la `SetTypeChip` del mobile. */
const SET_TYPE_LABELS: Record<WorkoutSetType, string> = {
  NORMAL: "Normale",
  WARMUP: "Warm-up",
  DROPSET: "Dropset",
  CLUSTERSET: "Cluster",
  REST_PAUSE: "Rest-pause",
  AMRAP: "AMRAP",
  FAILURE: "A cedimento"
};

export function workoutSetTypeLabel(type: WorkoutSetType): string {
  return SET_TYPE_LABELS[type] ?? "Normale";
}

/** Formatta il recupero (secondi) in stringa breve: 90 → "1m 30s", 60 → "1m", 45 → "45s". */
export function formatRestSeconds(rest: number): string {
  if (rest <= 0) {
    return "0s";
  }
  const minutes = Math.floor(rest / 60);
  const seconds = rest % 60;
  if (minutes === 0) {
    return `${seconds}s`;
  }
  if (seconds === 0) {
    return `${minutes}m`;
  }
  return `${minutes}m ${seconds}s`;
}

/** Recupero per la stampa cartacea, senza abbreviazioni strette: 90 → "1 min 30 sec". */
export function formatRestForPrint(rest: number): string {
  if (rest <= 0) {
    return "nessuno";
  }
  const minutes = Math.floor(rest / 60);
  const seconds = rest % 60;
  if (minutes === 0) {
    return `${seconds} sec`;
  }
  if (seconds === 0) {
    return `${minutes} min`;
  }
  return `${minutes} min ${seconds} sec`;
}

export type PrintableSet = {
  type: WorkoutSetType;
  reps: string;
  rir: number | null;
  rest: number | null;
  notes: string | null;
};

export type PrintableSetGroup = PrintableSet & {
  /** Quante serie consecutive identiche. */
  count: number;
};

/**
 * Raggruppa le serie CONSECUTIVE identiche (stesso tipo, ripetizioni, RIR,
 * recupero e nota) così sulla carta si legge "3 serie da 10" invece di tre
 * righe uguali. L'ordine di esecuzione resta quello della scheda.
 */
export function groupSetsForPrint(sets: PrintableSet[]): PrintableSetGroup[] {
  const groups: PrintableSetGroup[] = [];
  for (const set of sets) {
    const reps = set.reps.trim();
    const notes = set.notes?.trim() || null;
    const last = groups[groups.length - 1];
    if (
      last &&
      last.type === set.type &&
      last.reps === reps &&
      last.rir === set.rir &&
      last.rest === set.rest &&
      last.notes === notes
    ) {
      last.count += 1;
    } else {
      groups.push({ type: set.type, reps, rir: set.rir, rest: set.rest, notes, count: 1 });
    }
  }
  return groups;
}
