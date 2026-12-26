import { memo, useCallback, useEffect, useState } from "react";
import { findNextRace, formatRaceDateTime, type Race } from "../lib/jolpica-api";
import { nextSession, weekendSessions, type LiveSession } from "../lib/live-session";
import { weekendSessionLabel } from "../lib/session-labels";
import { WATCH_LINKS } from "../lib/watch-links";
import { useLiveSession } from "../lib/use-live-session";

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
  // Keep all four columns present throughout the countdown to avoid layout
  // shifts when the remaining day count crosses zero.
  return [
    { v: t.days, l: "days", name: "days" },
    { v: t.hours, l: "hours", name: "hours" },
    { v: t.minutes, l: "min", name: "minutes" },
    { v: t.seconds, l: "sec", name: "seconds" },
  ];
};

/*
 * The only component that ticks. It owns the per-second state, so the label,
 * title, location and date above it never re-render, and the first render
 * already holds the real values: every unit mounts in the same commit.
 *
 * `target` is the next session's start. When it passes, `onDone` re-checks the
 * calendar — one timer, no polling.
 */
export const Ticker = memo(function Ticker({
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
          <span className="countdown__label" data-reveal>
            {it.l}
          </span>
        </div>
      ))}
    </div>
  );
});

/**
 * What the home page shows while a session is on air: the session heading and
 * links to the official broadcasters. F1Box does not host or stream video.
 */
export function LiveWatch({ live }: { live: LiveSession }) {
  return (
    <section className="rows home-content" aria-labelledby="live-title">
      <div className="page-container">
        <p className="label-line" data-reveal>
          {weekendSessionLabel(live.key)} · Live now
        </p>
        <div className="facts live-panel">
          <h1 id="live-title" className="statement" data-reveal>
            {live.race.raceName}
          </h1>
          <p className="mute" data-reveal>
            {live.race.Circuit.circuitName}, {live.race.Circuit.Location.locality},{" "}
            {live.race.Circuit.Location.country}
          </p>
          <p className="mute" data-reveal>
            The session is on. F1Box does not host or stream video — watch it on the official
            broadcaster:
          </p>
          <div className="watch-links" data-reveal>
            <a
              className="control"
              href={WATCH_LINKS.appleTv}
              target="_blank"
              rel="noopener noreferrer"
            >
              Watch on Apple TV
            </a>
            <a
              className="control"
              href={WATCH_LINKS.f1Tv}
              target="_blank"
              rel="noopener noreferrer"
            >
              Watch on F1 TV
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}

export function GrandPrixCountdown() {
  // Everything is derived from cached schedule data — no polling and no
  // per-tick network activity. The resource is SWR-cached (the early inline
  // script usually started it before this code runs).
  const { live, races, error, refresh } = useLiveSession();

  // When the countdown clock runs out, re-check the calendar once: the session
  // that just started turns the page into the live watch view.
  const advance = useCallback(() => refresh(), [refresh]);

  // A fixed countdown (the demo) does not depend on the schedule and must
  // show from the first frame; the calendar-driven one waits for its data so
  // the server render and the client agree.
  if (!races && !error) {
    // Nothing to show yet: an empty frame, matching the server render exactly.
    return <section className="rows" />;
  }

  // While a session is on air the page shows where to watch it instead of the
  // countdown.
  if (live) return <LiveWatch live={live} />;

  const next = races ? nextSession(races, Date.now()) : null;
  const race: Race | null = next?.race ?? (races ? findNextRace(races) : null);

  if (!race) {
    return (
      <section className="rows">
        <div className="page-container">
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
  const targetMs = next?.at ?? raceStartMs ?? NaN;
  const sessionName = next ? weekendSessionLabel(next.key) : "Race";
  const daysLeft = Number.isFinite(targetMs) ? Math.ceil((targetMs - Date.now()) / 86_400_000) : 99;
  const isRaceWeek = daysLeft <= 7;

  const sessions = weekendSessions(race);
  const sessionTime = (at: number) =>
    new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(at);
  const sessionDate = (at: number) =>
    new Intl.DateTimeFormat(undefined, { weekday: "short", month: "short", day: "numeric" }).format(
      at,
    );

  return (
    <section className="rows home-content" aria-labelledby="countdown-title">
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
      <div className="page-container countdown-shell" aria-label="Countdown to next session">
        <div className="countdown-shell__inner">
          <Ticker targetMs={targetMs} onDone={advance} />
        </div>
      </div>
      {sessions.length > 0 && (
        <div className="page-container weekend-panel">
          <h2 className="weekend-panel__heading" data-reveal>
            Weekend schedule
          </h2>
          <div className="weekend-list">
            {sessions.map((session) => (
              <div
                className="weekend-row"
                data-next={session.at === targetMs ? "true" : undefined}
                key={`${session.key}-${session.at}`}
                data-reveal
              >
                <span>{weekendSessionLabel(session.key)}</span>
                <span className="weekend-row__time">
                  {sessionDate(session.at)} · {sessionTime(session.at)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
