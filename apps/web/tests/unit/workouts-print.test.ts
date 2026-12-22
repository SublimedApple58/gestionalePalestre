import { WorkoutSetType } from "@gestionale/db";

import { formatRestForPrint, groupSetsForPrint } from "@/lib/workouts";

const set = (over: Partial<Parameters<typeof groupSetsForPrint>[0][number]> = {}) => ({
  type: WorkoutSetType.NORMAL,
  reps: "10",
  rir: null,
  rest: 90,
  notes: null,
  ...over
});

describe("stampa scheda — raggruppamento serie", () => {
  it("unisce le serie consecutive identiche in una riga sola", () => {
    expect(groupSetsForPrint([set(), set(), set()])).toEqual([
      { type: WorkoutSetType.NORMAL, reps: "10", rir: null, rest: 90, notes: null, count: 3 }
    ]);
  });

  it("tiene separate le serie diverse e rispetta l'ordine di esecuzione", () => {
    const groups = groupSetsForPrint([
      set({ type: WorkoutSetType.WARMUP, reps: "15", rest: 60 }),
      set(),
      set(),
      set({ reps: "8" }),
      set()
    ]);

    expect(groups.map((g) => [g.count, g.reps, g.type])).toEqual([
      [1, "15", WorkoutSetType.WARMUP],
      [2, "10", WorkoutSetType.NORMAL],
      [1, "8", WorkoutSetType.NORMAL],
      [1, "10", WorkoutSetType.NORMAL]
    ]);
  });

  it("ignora spazi e note vuote nel confronto", () => {
    expect(groupSetsForPrint([set({ reps: "10 ", notes: "" }), set({ notes: "  " })])).toHaveLength(1);
    expect(groupSetsForPrint([set({ notes: "lento" }), set()])).toHaveLength(2);
  });

  it("senza serie non produce righe", () => {
    expect(groupSetsForPrint([])).toEqual([]);
  });
});

describe("stampa scheda — recupero", () => {
  it("scrive minuti e secondi per esteso", () => {
    expect(formatRestForPrint(45)).toBe("45 sec");
    expect(formatRestForPrint(60)).toBe("1 min");
    expect(formatRestForPrint(90)).toBe("1 min 30 sec");
    expect(formatRestForPrint(0)).toBe("nessuno");
  });
});
