import { WorkoutSetType } from "@gestionale/db";

import { SchedaPrintPhoto } from "@/components/dashboard/scheda-print-photo";
import type { PrintableScheda } from "@/lib/services/workout-template-service";
import {
  formatRestForPrint,
  groupSetsForPrint,
  workoutSetTypeLabel,
  type PrintableSetGroup
} from "@/lib/workouts";

const dateFormatter = new Intl.DateTimeFormat("it-IT", {
  timeZone: "Europe/Rome",
  day: "numeric",
  month: "long",
  year: "numeric"
});

/**
 * Larghezza delle foto servite alla stampa (deve essere una delle `deviceSizes`
 * di Next). Le foto originali sono larghe 2000 px: 828 px (lato lungo ~1100)
 * bastano per i 4 cm sulla carta e il PDF pesa una frazione.
 */
const PRINT_PHOTO_WIDTH = 828;

/** URL della foto rimpicciolita dall'ottimizzatore immagini di Next. */
export function printPhotoSrc(photoUrl: string): string {
  return `/_next/image?url=${encodeURIComponent(photoUrl)}&w=${PRINT_PHOTO_WIDTH}&q=75`;
}

/** Stringa sicura dentro `content: "…"` di un foglio di stile inline. */
function cssString(value: string): string {
  return Array.from(value)
    .map((char) =>
      /[\p{L}\p{N} .,'·-]/u.test(char) ? char : `\\${char.codePointAt(0)?.toString(16)} `
    )
    .join("");
}

/** "Giorno 2 · Gambe", senza ripetere "Giorno" se il nome lo contiene già. */
function dayHeading(index: number, name: string): { kicker: string | null; title: string } {
  const trimmed = name.trim();
  if (!trimmed) {
    return { kicker: null, title: `Giorno ${index + 1}` };
  }
  if (/^(giorno|seduta|sessione|day)\b/i.test(trimmed)) {
    return { kicker: null, title: trimmed };
  }
  return { kicker: `Giorno ${index + 1}`, title: trimmed };
}

/** I nomi in catalogo sono spesso tutti minuscoli: sulla carta iniziale maiuscola. */
function capitalizeFirst(value: string): string {
  const trimmed = value.trim();
  return trimmed.charAt(0).toLocaleUpperCase("it-IT") + trimmed.slice(1);
}

/** Testo della colonna "Note" di un gruppo di serie (tipo speciale, RIR, nota). */
function setGroupNote(group: PrintableSetGroup): string {
  const parts: string[] = [];
  if (group.type !== WorkoutSetType.NORMAL) {
    parts.push(workoutSetTypeLabel(group.type));
  }
  if (group.rir != null) {
    parts.push(`RIR ${group.rir}`);
  }
  if (group.notes) {
    parts.push(group.notes);
  }
  return parts.join(" · ");
}

type SchedaPrintSheetProps = {
  scheda: PrintableScheda;
  /** Font del piè di pagina (@page non eredita quello del documento). */
  footerFontFamily?: string;
};

/**
 * Foglio A4 della scheda di allenamento, pensato per la carta e per chi non
 * usa l'app: testo grande, nero su bianco, una foto leggibile per esercizio.
 * Nessuna interazione: è un componente server, la barra «Stampa» è a parte.
 */
export function SchedaPrintSheet({
  scheda,
  footerFontFamily = "sans-serif"
}: SchedaPrintSheetProps) {
  const { detail, member, assignedAt } = scheda;
  // Senza iscritto è la copia "senza nome" che lo staff stampa dalla scheda.
  const memberName = member ? `${member.firstName} ${member.lastName}`.trim() : null;
  const instructorName = `${detail.createdBy.firstName} ${detail.createdBy.lastName}`.trim();
  const footerLabel = cssString(
    ["House of Muscle", memberName, detail.name].filter(Boolean).join(" · ")
  );
  const footerFont = `600 8.5pt/1 ${footerFontFamily}`;

  // @page vive qui (e non in stampa.css) perché il piè di pagina porta il nome
  // dell'iscritto: se i fogli si mescolano si capisce di chi sono.
  const pageCss = `@page {
  size: A4 portrait;
  margin: 13mm 13mm 16mm;
  @bottom-left { content: "${footerLabel}"; font: ${footerFont}; color: #555; }
  @bottom-right { content: "Pagina " counter(page) " di " counter(pages); font: ${footerFont}; color: #555; }
}`;

  return (
    <article className="stampa-sheet">
      {/* cssString() neutralizza virgolette e "<": niente HTML iniettabile. */}
      <style dangerouslySetInnerHTML={{ __html: pageCss }} />

      <header className="stampa-head">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo-print.png" alt="House of Muscle" className="stampa-logo" />
        <div className="stampa-head-text">
          <p className="stampa-kicker">Scheda di allenamento</p>
          <h1 className="stampa-member">{memberName ?? detail.name}</h1>
          {memberName ? <p className="stampa-name">{detail.name}</p> : null}
        </div>
      </header>

      <dl className="stampa-facts">
        {assignedAt ? (
          <div>
            <dt>Assegnata il</dt>
            <dd>{dateFormatter.format(new Date(assignedAt))}</dd>
          </div>
        ) : null}
        <div>
          <dt>Aggiornata il</dt>
          <dd>{dateFormatter.format(new Date(detail.updatedAt))}</dd>
        </div>
        <div>
          <dt>Istruttore</dt>
          <dd>{instructorName}</dd>
        </div>
      </dl>

      {detail.description ? <p className="stampa-desc">{detail.description}</p> : null}

      {detail.sessions.map((session, sessionIdx) => {
        const heading = dayHeading(sessionIdx, session.name);
        return (
          <section key={session.id} className="stampa-day">
            <div className="stampa-day-head">
              <h2 className="stampa-day-title">
                {heading.kicker ? (
                  <span className="stampa-day-kicker">{heading.kicker}</span>
                ) : null}
                <span>{heading.title}</span>
              </h2>
              {session.exercises.length > 0 ? (
                <p className="stampa-day-count">
                  {session.exercises.length === 1
                    ? "1 esercizio"
                    : `${session.exercises.length} esercizi`}
                </p>
              ) : null}
            </div>

            {session.exercises.length === 0 ? (
              <p className="stampa-empty">Nessun esercizio in questo giorno.</p>
            ) : (
              <ol className="stampa-exercises">
                {session.exercises.map((exercise, exerciseIdx) => {
                  const groups = groupSetsForPrint(exercise.sets);
                  const notes = groups.map(setGroupNote);
                  const hasNotes = notes.some((note) => note.length > 0);
                  return (
                    <li
                      key={exercise.id}
                      className={
                        exercise.photoUrl ? "stampa-ex" : "stampa-ex stampa-ex--no-photo"
                      }
                    >
                      {exercise.photoUrl ? (
                        <SchedaPrintPhoto
                          src={printPhotoSrc(exercise.photoUrl)}
                          fallbackSrc={exercise.photoUrl}
                          alt={`Foto dell'esercizio ${exercise.exerciseName}`}
                        />
                      ) : null}

                      <div className="stampa-ex-body">
                        <h3 className="stampa-ex-name">
                          <span className="stampa-ex-num">
                            {String(exerciseIdx + 1).padStart(2, "0")}
                          </span>
                          <span>{capitalizeFirst(exercise.exerciseName)}</span>
                        </h3>

                        {groups.length > 0 ? (
                          <table className="stampa-sets">
                            <thead>
                              <tr>
                                <th scope="col">Serie</th>
                                <th scope="col">Ripetizioni</th>
                                <th scope="col" className="stampa-sets-wide">
                                  Recupero
                                </th>
                                {hasNotes ? (
                                  <th scope="col" className="stampa-sets-wide">
                                    Note
                                  </th>
                                ) : null}
                              </tr>
                            </thead>
                            <tbody>
                              {groups.map((group, groupIdx) => (
                                <tr key={groupIdx}>
                                  <td className="stampa-sets-big">{group.count}</td>
                                  <td className="stampa-sets-big">{group.reps}</td>
                                  <td
                                    className={
                                      group.rest != null
                                        ? "stampa-sets-rest"
                                        : "stampa-sets-rest stampa-sets-blank"
                                    }
                                  >
                                    {group.rest != null ? formatRestForPrint(group.rest) : "—"}
                                  </td>
                                  {hasNotes ? (
                                    <td
                                      className={
                                        notes[groupIdx]
                                          ? "stampa-sets-note"
                                          : "stampa-sets-note stampa-sets-blank"
                                      }
                                    >
                                      {notes[groupIdx] || "—"}
                                    </td>
                                  ) : null}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        ) : null}

                        {exercise.notes ? (
                          <p className="stampa-ex-note">
                            <strong>Nota:</strong> {exercise.notes}
                          </p>
                        ) : null}
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </section>
        );
      })}
    </article>
  );
}
