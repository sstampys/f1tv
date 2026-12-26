import { useCallback, useEffect, useState } from "react";
import { useResource } from "@/lib/data/use-resource";
import { seasonsRes, scheduleRes, type Race } from "@/lib/jolpica-api";
import { currentYear } from "@/lib/data/config";
import { liveSession, nextLiveBoundary, type LiveSession } from "@/lib/live-session";

/**
 * Is a session on air right now?
 *
 * One rule for the whole site: the nav pill and the home page both read this,
 * so they can never disagree. It is derived from the cached schedule — no
 * polling: a single timer is set for the next moment the answer could change
 * (the next session start or the estimated end of the session on air), and the
 * check re-runs when the tab becomes visible again.
 */
export function useLiveSession(): {
  live: LiveSession | null;
  races: Race[] | null;
  error: unknown;
  refresh: () => void;
} {
  const seasons = useResource(seasonsRes);
  const year = seasons.data?.[0] ?? currentYear();
  const schedule = useResource(scheduleRes(year));
  const races = schedule.data;

  // The clock the live check reads. It only moves when something could have
  // changed (the boundary timer, a visible tab, or a manual refresh), so the
  // hook never re-renders on its own.
  const [now, setNow] = useState(() => Date.now());
  const refresh = useCallback(() => setNow(Date.now()), []);

  useEffect(() => {
    if (!races) return;
    const boundary = nextLiveBoundary(races, now);
    if (boundary === null) return;
    // Clamp to the timer range: a boundary years away must not overflow it.
    const delay = Math.min(Math.max(boundary - now, 0) + 1000, 2_147_483_647);
    const timer = window.setTimeout(refresh, delay);
    const onVisible = () => {
      if (document.visibilityState === "visible") refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [races, now, refresh]);

  return {
    live: races ? liveSession(races, now) : null,
    races: races ?? null,
    error: schedule.error,
    refresh,
  };
}