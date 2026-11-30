import { useNavigate } from "@tanstack/react-router";
import { useLayoutEffect, useState } from "react";
import { GrandPrixCountdown } from "@/components/GrandPrixCountdown";
import { seasonsRes, scheduleRes } from "@/lib/jolpica-api";
import { hasLiveF1, streamsResource } from "@/lib/streams";
import { useResource } from "@/lib/data/use-resource";
import { currentYear } from "@/lib/data/config";
import { nextSession } from "@/lib/live-session";

/**
 * Development-only body of /democountdown.
 *
 * It shows the production countdown with three seconds left and, when it hits
 * zero, navigates to the real Live page, so the page-exit fade, the reveal
 * order, the player fade, the pill switching to Live and its pulse are all the
 * production ones — nothing here imitates them.
 *
 * Loaded through a dev-guarded dynamic import (see the route file): the
 * production build drops the import, so this module never ships.
 */
export default function DemoCountdownBody() {
  const navigate = useNavigate();

  // Three seconds on the clock, anchored on the first paint so the opening
  // frame really reads 03 (the shared clock floors its seconds). A fresh visit
  // mounts again and resets to three.
  const [target, setTarget] = useState<number | null>(null);
  useLayoutEffect(() => {
    setTarget(Date.now() + 3010);
  }, []);

  // Read the same cached schedule the countdown reads, only to tell the live
  // page which session has just started (the heading's "Qatar Race").
  const seasons = useResource(seasonsRes);
  const schedule = useResource(scheduleRes(seasons.data?.[0] ?? currentYear()));
  // The Live page plays what the real list offers right now; when nothing is on
  // air it would show its empty state, so the demo falls back to its sample
  // player instead of a dead end.
  const streams = useResource(streamsResource);

  const goLive = () => {
    if (!hasLiveF1(streams.data?.streams)) {
      void navigate({ to: "/live", search: { demo: "sample" } });
      return;
    }
    const upcoming = schedule.data ? nextSession(schedule.data, Date.now()) : null;
    if (upcoming) {
      // One second after the start: the session is on, exactly as at the flag.
      const at = new Date(upcoming.at + 1000).toISOString();
      void navigate({ to: "/live", search: { now: at } });
    } else {
      void navigate({ to: "/live", search: {} });
    }
  };

  if (target === null) return null;

  return (
    <div className="page page--center">
      <GrandPrixCountdown countTo={target} onSessionStart={goLive} fallbackHeading="Live" />
      <p className="demo-mode-badge" aria-hidden="true">
        Demo mode
      </p>
    </div>
  );
}
