import { memo, useCallback, useEffect, useState } from "react";
import {
  seasonsRes,
  scheduleRes,
  findNextRace,
  formatRaceDateTime,
  type Race,
} from "../lib/jolpica-api";
import { useResource } from "../lib/data/use-resource";
import { currentYear } from "../lib/data/config";
import { nextSession, weekendSessions } from "../lib/live-session";
import { weekendSessionLabel } from "../lib/session-labels";

const unitsFrom = (targetMs: number) => {
  const diff = targetMs - Date.now();
  if (!Number.isFinite(diff) || diff <= 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, isPast: true };
  }
  const days = Math.floor(diff / 86_400_000);
  const hours = Math.floor((diff % 86_400_000) / 3_600_000);
  const minutes = Math.floor((diff % 3_600_000) / 60_000);
  const seconds = Math.floor((diff % 60_000) / 1000);
  return { days, hours, minutes, seconds, isPast: false };
};

const unitsFor = (targetMs: number) => {
  const t = unitsFrom(targetMs);
  // Hours, minutes and seconds are always shown, zero-padded (h00 m00 s03);
  // days appear only while there are any left.
  const units = [];
  if (t.days > 0) units.push({ v: t.days, l: "D", name: "days" });
  units.push(
    { v: t.hours, l: "H", name: "hours" },
    { v: t.minutes, l: "M", name: "minutes" },
    { v: t.seconds, l: "S", name: "seconds" },
  );
  return units;
};

/*
 * The only component that ticks. It owns the per-second state, so the label,
 * title, location and date above it never re-render, and the first render
 * already holds the real values: every unit mounts in the same commit.
 *
 * `target` is the next session's start. When it passes, `onDone` asks the page
 * for the session after it — one timer, no polling.
 */
const Ticker = memo(function Ticker({
  targetMs,
  onDone,
}: {
  targetMs: number;
  onDone: () => void;
}) {
  const [units, setUnits] = useState(() => unitsFor(targetMs));

  useEffect(() => {
    setUnits(unitsFor(targetMs));
    const intervalId = setInterval(() => {
      const next = unitsFrom(targetMs);
      if (next.isPast) {
        clearInterval(intervalId);
        onDone();
        return;
      }
      setUnits(unitsFor(targetMs));
    }, 1000);
    return () => clearInterval(intervalId);
  }, [targetMs, onDone]);

  return (
    <div
      className="page-container countdown"
      role="timer"
      aria-label={units.map((it) => `${it.v} ${it.name}`).join(", ")}
    >
      {units.map((it) => (
        <div key={it.l} className="countdown__unit">
          <span className="countdown__value" data-reveal>
            {String(it.v).padStart(2, "0")}
          </span>
          <span className="countdown__label" aria-hidden="true" data-reveal>
            {it.l}
          </span>
        </div>
      ))}
    </div>
  );
});

export function GrandPrixCountdown({
  onSessionStart,
  /** Count to this instant instead of the next session (the demo pages). */
  countTo,
  /** Heading shown while counting to `countTo` before the schedule arrives. */
  fallbackHeading,
}: {
  onSessionStart?: () => void;
  countTo?: number;
  fallbackHeading?: string;
} = {}) {
  // Everything is derived from cached schedule data — no polling and no per-tick
  // network activity. Both resources are SWR-cached (the early inline script
  // usually started them before this code runs).
  const seasons = useResource(seasonsRes);
  const year = seasons.data?.[0] ?? currentYear();
  const schedule = useResource(scheduleRes(year));
  const races = schedule.data;

  // Bumped when the session being counted to starts, so the next one is picked.
  const [, setGeneration] = useState(0);
  const advance = useCallback(() => {
    setGeneration((g) => g + 1);
    onSessionStart?.();
  }, [onSessionStart]);

  // A fixed countdown (the demo) does not depend on the schedule and must show
  // from the first frame; the calendar-driven one waits for its data so the
  // server render and the client agree.
  if (!races && !schedule.error && countTo === undefined) {
    // Nothing to show yet: an empty frame, matching the server render exactly.
    return <section className="rows" />;
  }

  const next = races ? nextSession(races, Date.now()) : null;
  const race: Race | null = next?.race ?? (races ? findNextRace(races) : null);

  if (!race && countTo !== undefined) {
    return (
      <section className="rows" aria-labelledby="countdown-title">
        <div className="page-container">
          <p className="label-line" data-reveal>
            Race
          </p>
          <div className="facts">
            <h1 id="countdown-title" className="statement" data-reveal>
              {fallbackHeading ?? "Demo Stream"}
            </h1>
          </div>
        </div>
        <Ticker targetMs={countTo} onDone={advance} />
      </section>
    );
  }

  if (!race) {
    return (
      <section className="rows">
        <div className="page-container">
          <p className="label-line" data-reveal>
            Season Ended
          </p>
          <div className="facts">
            <h1 className="statement" data-reveal>
              Season Over
            </h1>
            <p className="mute" data-reveal>
              Check back when the new season is announced
            </p>
          </div>
        </div>
      </section>
    );
  }

  // The session being counted to: the next one on the calendar, or the race
  // itself when the API published no session times.
  const raceStartMs = weekendSessions(race).find((s) => s.key === "race")?.at ?? null;
  const targetMs = countTo ?? next?.at ?? raceStartMs ?? NaN;
  const sessionName = next ? weekendSessionLabel(next.key) : "Race";
  const daysLeft = Number.isFinite(targetMs) ? Math.ceil((targetMs - Date.now()) / 86_400_000) : 99;
  const isRaceWeek = daysLeft <= 7;

  return (
    <section className="rows" aria-labelledby="countdown-title">
      <div className="page-container">
        <p className="label-line" data-reveal>
          {sessionName}
          {isRaceWeek && " · This week"}
        </p>
        <div className="facts">
          <h1 id="countdown-title" className="statement" data-reveal>
            {race.raceName}
          </h1>
          <p className="mute" data-reveal>
            {race.Circuit.circuitName}, {race.Circuit.Location.locality},{" "}
            {race.Circuit.Location.country}
          </p>
          <p className="mute" data-reveal>
            {next
              ? formatRaceDateTime(
                  new Date(next.at).toISOString().slice(0, 10),
                  new Date(next.at).toISOString().slice(11, 19),
                  { weekday: "long", month: "long", day: "numeric", year: "numeric" },
                )
              : formatRaceDateTime(race.date, race.time, {
                  weekday: "long",
                  month: "long",
                  day: "numeric",
                  year: "numeric",
                })}
          </p>
        </div>
      </div>
      <Ticker targetMs={targetMs} onDone={advance} />
    </section>
  );
}
