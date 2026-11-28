/**
 * Session labels, shared by the results tabs and the live heading.
 *
 * One source of truth so the live page can never drift from the labels the
 * results page uses.
 */

/** The sessions a results page can show as tabs. */
export type SessionKey = "race" | "qualifying" | "practice" | "sprint";

const RESULTS_LABELS: Record<SessionKey, string> = {
  race: "Race",
  qualifying: "Qualifying",
  practice: "Practice",
  sprint: "Sprint",
};

/** A results-tab label ("Race", "Qualifying", "Practice", "Sprint"). */
export function sessionLabel(session: SessionKey): string {
  return RESULTS_LABELS[session];
}

/** Every session of a race weekend, in the order they happen. */
export type WeekendSessionKey =
  "practice1" | "practice2" | "practice3" | "sprintQualifying" | "sprint" | "qualifying" | "race";

const WEEKEND_LABELS: Record<WeekendSessionKey, string> = {
  practice1: "Practice 1",
  practice2: "Practice 2",
  practice3: "Practice 3",
  sprintQualifying: "Sprint Qualifying",
  sprint: "Sprint",
  qualifying: "Qualifying",
  race: "Race",
};

/** A weekend-session label ("Practice 2", "Sprint Qualifying", ...). */
export function weekendSessionLabel(session: WeekendSessionKey): string {
  return WEEKEND_LABELS[session];
}
