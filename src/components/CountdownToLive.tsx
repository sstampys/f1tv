import { useNavigate } from "@tanstack/react-router";
import { useLayoutEffect, useRef, useState } from "react";
import { GrandPrixCountdown } from "@/components/GrandPrixCountdown";
import { seasonsRes, scheduleRes } from "@/lib/jolpica-api";
import { hasLiveF1, streamsResource } from "@/lib/streams";
import { setStreamPlaying } from "@/lib/stream-status";
import { useResource } from "@/lib/data/use-resource";
import { currentYear } from "@/lib/data/config";
import { nextSession } from "@/lib/live-session";

/**
 * The countdown with three seconds left, handing over to the real Live page.
 *
 * Used by /countdowndemo (public) and, behind a dev-only guard, by
 * /democountdown (the development preview). Because it navigates to /live, the
 * page-exit fade, the reveal order, the player fade, the pill switching to Live
 * and its pulse are all the production ones — nothing here imitates them.
 */
export default function CountdownToLive() {
  const navigate = useNavigate();
  // The route this countdown belongs to. If the person leaves while the clock
  // is still running, the page can stay mounted for the exit fade; the browser
  // URL has already changed by then, so this stops the old timer from hijacking
  // the navigation with a late handover to /live.
  const startPath = useRef(typeof window === "undefined" ? null : window.location.pathname);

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
    // A navigation that started while the clock was running wins.
    if (startPath.current !== null && window.location.pathname !== startPath.current) return;
    // Start the pill's countdown-to-Live resize now, so it runs with the page
    // exit fade instead of snapping after the route lands on /live.
    setStreamPlaying(true);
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
    </div>
  );
}
