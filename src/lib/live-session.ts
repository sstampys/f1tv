/**
 * Which session of a race weekend is on right now, for the live heading.
 *
 * Everything here is UTC: the API publishes `date` and `time` as UTC (the time
 * may carry a trailing Z), and the comparison is done on epoch milliseconds so
 * a local-time string can never shift the answer.
 *
 * The weekend window opens 24 hours before the first session and closes 24
 * hours after the race start. Inside it the heading shows the most recently
 * started session, or the first upcoming one when nothing has started yet.
 */
import type { Race } from "./jolpica-api";
import { weekendSessionLabel, type WeekendSessionKey } from "./session-labels";

const HOUR = 60 * 60 * 1000;
const WEEKEND_BEFORE = 24 * HOUR;
const WEEKEND_AFTER = 24 * HOUR;

export type SessionStart = { key: WeekendSessionKey; at: number };

const cleanTime = (time?: string | null) => {
  if (!time) return null;
  return time.endsWith("Z") ? time.slice(0, -1) : time;
};

/** Epoch ms for a session's UTC start, or null when the time is missing. */
function startOf(session: { date: string; time?: string } | undefined): number | null {
  if (!session?.date) return null;
  const time = cleanTime(session.time);
  // Without a published start time the session cannot be placed on the clock.
  if (!time) return null;
  const at = Date.parse(`${session.date}T${time}Z`);
  return Number.isFinite(at) ? at : null;
}

/** Every session of the weekend that has a published start time, in order. */
export function weekendSessions(race: Race): SessionStart[] {
  const entries: Array<[WeekendSessionKey, { date: string; time?: string } | undefined]> = [
    ["practice1", race.FirstPractice],
    ["practice2", race.SecondPractice],
    ["practice3", race.ThirdPractice],
    ["sprintQualifying", race.SprintQualifying],
    ["sprint", race.Sprint],
    ["qualifying", race.Qualifying],
    ["race", { date: race.date, time: race.time }],
  ];
  return entries
    .map(([key, session]) => {
      const at = startOf(session);
      return at === null ? null : { key, at };
    })
    .filter((s): s is SessionStart => s !== null)
    .sort((a, b) => a.at - b.at);
}

/**
 * The label of the session on now ("Qatar Practice 2"), or null when today is
 * outside the weekend or the times are not published.
 */
export function currentSessionLabel(
  race: Race | null | undefined,
  now = Date.now(),
): string | null {
  if (!race) return null;
  const sessions = weekendSessions(race);
  if (!sessions.length) return null;

  const first = sessions[0];
  const raceStart = sessions.find((s) => s.key === "race")?.at ?? sessions[sessions.length - 1].at;
  if (now < first.at - WEEKEND_BEFORE || now > raceStart + WEEKEND_AFTER) return null;

  const started = sessions.filter((s) => s.at <= now);
  const current =
    started.length > 0 ? started[started.length - 1] : (sessions.find((s) => s.at > now) ?? null);
  if (!current) return null;

  const place = race.raceName.replace(/\s+Grand Prix\s*$/i, "").trim();
  const label = weekendSessionLabel(current.key);
  return place ? `${place} ${label}` : label;
}

/** The next session anywhere in the calendar, with the race it belongs to. */
export type NextSession = { race: Race; key: WeekendSessionKey; at: number };

export function nextSession(races: Race[], now = Date.now()): NextSession | null {
  let best: NextSession | null = null;
  for (const race of races) {
    for (const session of weekendSessions(race)) {
      if (session.at <= now) continue;
      if (!best || session.at < best.at) best = { race, key: session.key, at: session.at };
    }
  }
  return best;
}

/** The next session start after `now`, for a single re-check timer. */
export function nextSessionStart(race: Race | null | undefined, now = Date.now()): number | null {
  if (!race) return null;
  const next = weekendSessions(race).find((s) => s.at > now);
  return next ? next.at : null;
}

/**
 * The race whose weekend window contains `now` (the same window used by
 * `currentSessionLabel`), or null when none does.
 */
export function activeWeekendRace(races: Race[], now = Date.now()): Race | null {
  for (const race of races) {
    const sessions = weekendSessions(race);
    if (!sessions.length) continue;
    const first = sessions[0].at;
    const raceStart =
      sessions.find((s) => s.key === "race")?.at ?? sessions[sessions.length - 1].at;
    if (now >= first - WEEKEND_BEFORE && now <= raceStart + WEEKEND_AFTER) return race;
  }
  return null;
}

/** Whether a session is on air at `now` in the given calendar. */
export function hasLiveSession(races: Race[] | null | undefined, now = Date.now()): boolean {
  if (!races) return false;
  const race = activeWeekendRace(races, now);
  return Boolean(race && currentSessionLabel(race, now));
}
