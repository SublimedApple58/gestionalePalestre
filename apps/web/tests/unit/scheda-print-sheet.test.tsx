import { render, screen, waitFor } from "@testing-library/react";
import { UserRole, WorkoutSetType, WorkoutTemplateVisibility } from "@gestionale/db";

import { SchedaPrintSheet } from "@/components/dashboard/scheda-print-sheet";
import type { PrintableScheda } from "@/lib/services/workout-template-service";

type SetOver = Partial<PrintableScheda["detail"]["sessions"][number]["exercises"][number]["sets"][number]>;

let seq = 0;
const makeSet = (over: SetOver = {}) => ({
  id: `set-${seq++}`,
  order: 0,
  type: WorkoutSetType.NORMAL,
  reps: "10",
  rir: null,
  rest: 90,
  notes: null,
  ...over
});

const schedaFixture: PrintableScheda = {
  member: { id: "u1", firstName: "Maria", lastName: 'Rossi "Mimì"' },
  assignedAt: "2026-11-16T10:00:00.000Z",
  detail: {
    id: "t1",
    name: "Tonificazione dolce",
    description: "Riscaldamento di 10 minuti sulla cyclette prima di cominciare.",
    daysPerWeek: 2,
    visibility: WorkoutTemplateVisibility.ASSIGNABLE,
    createdAt: "2026-11-10T10:00:00.000Z",
    updatedAt: "2026-11-18T10:00:00.000Z",
    createdBy: { id: "i1", firstName: "Alessandro", lastName: "Di Francesco", role: UserRole.INSTRUCTOR },
    assigneeIds: ["u1"],
    sessions: [
      {
        id: "s1",
        order: 0,
        name: "Giorno A",
        exercises: [
          {
            id: "e1",
            order: 0,
            exerciseId: "x1",
            exerciseName: "chest press",
            photoUrl: "https://example.test/chest.jpg",
            notes: "Schiena ben appoggiata, movimento lento.",
            sets: [
              makeSet({ type: WorkoutSetType.WARMUP, reps: "15", rest: 60 }),
              makeSet(),
              makeSet(),
              makeSet({ reps: "8", rir: 2, notes: "ultima serie più pesante" })
            ]
          },
          {
            id: "e2",
            order: 1,
            exerciseId: "x2",
            exerciseName: "camminata sul tappeto",
            photoUrl: null,
            notes: null,
            sets: [makeSet({ reps: "10 minuti", rest: null })]
          }
        ]
      },
      { id: "s2", order: 1, name: "Gambe", exercises: [] }
    ]
  }
};

// Niente query per ruolo: jsdom non regge getComputedStyle con le regole
// @bottom-left/@bottom-right del blocco @page, quindi si interroga il DOM.
const text = (root: ParentNode, selector: string) =>
  Array.from(root.querySelectorAll(selector)).map((node) => node.textContent);

describe("SchedaPrintSheet", () => {
  beforeEach(() => {
    // Nei test non c'è un ottimizzatore immagini a cui chiedere le foto.
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("intesta il foglio a iscritto, scheda, date e istruttore", () => {
    const { container } = render(<SchedaPrintSheet scheda={schedaFixture} />);

    expect(text(container, "h1")).toEqual(['Maria Rossi "Mimì"']);
    expect(screen.getByText("Tonificazione dolce")).toBeInTheDocument();
    expect(screen.getByText("16 novembre 2026")).toBeInTheDocument();
    expect(screen.getByText("18 novembre 2026")).toBeInTheDocument();
    expect(screen.getByText("Alessandro Di Francesco")).toBeInTheDocument();
    expect(screen.getByAltText("House of Muscle")).toBeInTheDocument();
  });

  it("copia senza nome (staff): la scheda fa da titolo, niente iscritto né data di assegnazione", () => {
    const { container } = render(
      <SchedaPrintSheet scheda={{ ...schedaFixture, member: null, assignedAt: null }} />
    );

    expect(container.querySelector(".stampa-member")?.textContent).toBe("Tonificazione dolce");
    expect(container.querySelector(".stampa-name")).toBeNull();
    const facts = Array.from(container.querySelectorAll(".stampa-facts dt")).map((dt) => dt.textContent);
    expect(facts).toEqual(["Aggiornata il", "Istruttore"]);
    expect(container.querySelector("style")?.textContent).toContain(
      'content: "House of Muscle · Tonificazione dolce"'
    );
  });

  it("mostra la foto solo se l'esercizio ce l'ha: niente riquadro vuoto", async () => {
    // L'ottimizzatore non risponde → la foto deve ripiegare sull'originale.
    const fetchMock = vi.fn().mockRejectedValue(new Error("offline"));
    vi.stubGlobal("fetch", fetchMock);

    const { container } = render(<SchedaPrintSheet scheda={schedaFixture} />);

    const items = container.querySelectorAll(".stampa-ex");
    expect(items).toHaveLength(2);
    // Foto rimpicciolita chiesta in JPEG (un WebP gonfierebbe il PDF)…
    expect(fetchMock).toHaveBeenCalledWith(
      "/_next/image?url=https%3A%2F%2Fexample.test%2Fchest.jpg&w=828&q=75",
      { headers: { Accept: "image/jpeg" } }
    );
    // …e, se non arriva, l'originale.
    await waitFor(() =>
      expect(items[0]?.querySelector("img")).toHaveAttribute("src", "https://example.test/chest.jpg")
    );
    expect(items[1]?.querySelector("img")).toBeNull();
    expect(items[1]).toHaveClass("stampa-ex--no-photo");
  });

  it("raggruppa le serie uguali e mette tipo, RIR e nota nella colonna Note", () => {
    const { container } = render(<SchedaPrintSheet scheda={schedaFixture} />);

    const [first, second] = Array.from(container.querySelectorAll<HTMLElement>(".stampa-ex")) as [
      HTMLElement,
      HTMLElement
    ];
    expect(text(first, "th")).toEqual(["Serie", "Ripetizioni", "Recupero", "Note"]);
    expect(text(first, "tbody tr")).toEqual([
      "1151 minWarm-up",
      "2101 min 30 sec—",
      "181 min 30 secRIR 2 · ultima serie più pesante"
    ]);
    expect(text(first, "h3")).toEqual(["01Chest press"]);
    expect(text(first, ".stampa-ex-note")).toEqual(["Nota: Schiena ben appoggiata, movimento lento."]);

    // Nessuna nota né recupero → niente colonna Note, trattino al recupero.
    expect(text(second, "th")).toEqual(["Serie", "Ripetizioni", "Recupero"]);
    expect(text(second, "tbody tr")).toEqual(["110 minuti—"]);
  });

  it("numera i giorni senza ripetere «Giorno» e segnala i giorni vuoti", () => {
    const { container } = render(<SchedaPrintSheet scheda={schedaFixture} />);

    expect(text(container, "h2")).toEqual(["Giorno A", "Giorno 2Gambe"]);
    expect(text(container, ".stampa-day-count")).toEqual(["2 esercizi"]);
    expect(screen.getByText("Nessun esercizio in questo giorno.")).toBeInTheDocument();
  });

  it("il piè di pagina @page non può uscire dalla stringa CSS", () => {
    const { container } = render(<SchedaPrintSheet scheda={schedaFixture} />);

    const css = container.querySelector("style")?.innerHTML ?? "";
    expect(css).toContain("size: A4 portrait");
    expect(css).toContain("House of Muscle · Maria Rossi \\22 Mimì\\22  · Tonificazione dolce");
  });
});
