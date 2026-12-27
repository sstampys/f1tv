import { useNavigate } from "@tanstack/react-router";
import { useLayoutEffect, useRef, useState } from "react";
import { GrandPrixCountdown } from "@/components/GrandPrixCountdown";
import { seasonsRes, scheduleRes } from "@/lib/jolpica-api";
import { setStreamPlaying } from "@/lib/stream-status";
import { useResource } from "@/lib/data/use-resource";
import { currentYear } from "@/lib/data/config";
import { nextSession } from "@/lib/live-session";

/**
 * Development preview of the moment a session goes live.
 *
 * The countdown runs for three seconds and then hands over to the real /live
 * page, where the official broadcaster links appear. Nothing here fakes a
 * video player: the production live page is the same page visitors see.
 */
export default function CountdownToLive() {
  const navigate = useNavigate();
  const startPath = useRef(typeof window === "undefined" ? null : window.location.pathname);

  // Three seconds on the clock, anchored on the first paint so the opening
  // frame reads 03 (the shared clock floors its seconds).
  const [target, setTarget] = useState<number | null>(null);
  useLayoutEffect(() => {
    setTarget(Date.now() + 3010);
  }, []);

  // Read the cached schedule to tell the live page which session just started.
  const seasons = useResource(seasonsRes);
  const schedule = useResource(scheduleRes(seasons.data?.[0] ?? currentYear()));

  const goLive = () => {
    // A navigation that started while the clock was running wins.
    if (startPath.current !== null && window.location.pathname !== startPath.current) return;
    // Start the pill's countdown-to-Live resize now, so it runs with the page
    // exit fade instead of snapping after the route lands on /live.
    setStreamPlaying(true);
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
