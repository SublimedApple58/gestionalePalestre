"use client";

import { useState } from "react";
import { Dumbbell, Printer } from "lucide-react";

import { ButtonLink } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { PageHeader, Section } from "@/components/ui/page";
import type { WorkoutTemplateDetail } from "@/lib/services/workout-template-service";
import { formatRestSeconds, workoutSetTypeLabel } from "@/lib/workouts";

type ZoomTarget = { uri: string; alt: string } | null;

type MemberSchedaDetailProps = {
  detail: WorkoutTemplateDetail;
  /** exerciseId → URL presigned della foto (o assente se nessuna foto). */
  photoByExerciseId: Record<string, string>;
  /** Testo del link per tornare all'elenco. */
  backLabel: string;
};

function daysLabel(days: number): string {
  return days === 1 ? "1 giorno a settimana" : `${days} giorni a settimana`;
}

export function MemberSchedaDetail({ detail, photoByExerciseId, backLabel }: MemberSchedaDetailProps) {
  const [zoom, setZoom] = useState<ZoomTarget>(null);
  // La foto resta a schermo mentre la finestra si chiude.
  const [lastZoom, setLastZoom] = useState<ZoomTarget>(null);
  if (zoom && zoom !== lastZoom) setLastZoom(zoom);
  const shown = zoom ?? lastZoom;

  const sessionCount = detail.sessions.length;

  return (
    <>
      <PageHeader
        title={detail.name}
        back={{ href: "/schede", label: backLabel }}
        lede={
          <>
            {detail.description ? <span className="sch-desc">{detail.description}</span> : null}
            <span className="sch-meta">
              {daysLabel(detail.daysPerWeek)}
              {" · "}
              {sessionCount === 1 ? "1 sessione" : `${sessionCount} sessioni`}
              {" · "}
              {`${detail.createdBy.firstName} ${detail.createdBy.lastName}`}
            </span>
          </>
        }
        actions={
          // Vista A4 con le foto degli esercizi, da stampare (nuova scheda del browser).
          <ButtonLink
            href={`/schede/${detail.id}/stampa`}
            external
            target="_blank"
            rel="noopener"
            icon={<Printer aria-hidden="true" />}
          >
            Stampa
          </ButtonLink>
        }
      />

      {detail.sessions.map((session, sessionIdx) => (
        <Section
          key={session.id}
          title={
            <>
              <span className="sch-session-n">{sessionIdx + 1}</span>
              {session.name}
            </>
          }
          count={session.exercises.length}
        >
          <ul className="sch-exercises">
            {session.exercises.map((exercise) => {
              const photoUrl = photoByExerciseId[exercise.exerciseId];
              return (
                <li key={exercise.id} className="sch-exercise">
                  <div className="sch-exercise-head">
                    {photoUrl ? (
                      <button
                        type="button"
                        className="sch-thumb"
                        onClick={() => setZoom({ uri: photoUrl, alt: exercise.exerciseName })}
                        aria-label={`Ingrandisci la foto di ${exercise.exerciseName}`}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={photoUrl} alt="" loading="lazy" />
                      </button>
                    ) : (
                      <span className="sch-thumb" data-empty="true" aria-hidden="true">
                        <Dumbbell />
                      </span>
                    )}
                    <div className="sch-exercise-text">
                      <div className="sch-exercise-name">{exercise.exerciseName}</div>
                      {exercise.notes ? <p className="sch-exercise-note">{exercise.notes}</p> : null}
                    </div>
                  </div>

                  <ol className="sch-sets">
                    {exercise.sets.map((set, setIdx) => (
                      <li key={set.id} className="sch-set">
                        <span className="sch-set-n">{setIdx + 1}</span>
                        <span className="sch-set-reps">{set.reps} reps</span>
                        <span className="sch-set-type">{workoutSetTypeLabel(set.type)}</span>
                        <span className="sch-set-extra">
                          {[
                            set.rir != null ? `RIR ${set.rir}` : null,
                            set.rest != null ? `recupero ${formatRestSeconds(set.rest)}` : null
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </span>
                        {set.notes ? <span className="sch-set-note">{set.notes}</span> : null}
                      </li>
                    ))}
                  </ol>
                </li>
              );
            })}
          </ul>
        </Section>
      ))}

      <Dialog
        open={zoom !== null}
        onOpenChange={(open) => {
          if (!open) setZoom(null);
        }}
        title={shown?.alt ?? "Foto"}
        size="lg"
      >
        {shown ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="sch-zoom" src={shown.uri} alt={shown.alt} />
        ) : null}
      </Dialog>
    </>
  );
}
