import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { setStreamPlaying } from "@/lib/stream-status";
import { useResource } from "@/lib/data/use-resource";
import { currentYear } from "@/lib/data/config";
import { scheduleRes } from "@/lib/jolpica-api";
import { activeWeekendRace, currentSessionLabel, nextSessionStart } from "@/lib/live-session";
import { WATCH_LINKS } from "@/lib/watch-links";

export const Route = createFileRoute("/live")({
  validateSearch: (search: Record<string, unknown>): { now?: string } => {
    // Development only (the /democountdown route): pretend the clock is at this
    // instant so the heading reads as a session that has just started. In a
    // production build the parameter is ignored, so live behaviour is unchanged.
    const now = import.meta.env.DEV && typeof search.now === "string" ? search.now : undefined;
    return now ? { now } : {};
  },
  head: () => ({
    meta: [
      { title: "Live" },
      { name: "description", content: "Watch the live Formula 1 session on the official broadcaster." },
      { property: "og:title", content: "F1Box — Live" },
      { property: "og:description", content: "Watch the live Formula 1 session on the official broadcaster." },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://www.f1box.org/live" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://www.f1box.org/live" }],
  }),
  component: LiveRoute,
});

function LiveRoute() {
  const { now: nowParam } = Route.useSearch();

  // The schedule is already loaded elsewhere in the app (same resource, shared
  // cache): it is only read here to name the session on now.
  const schedule = useResource(scheduleRes(currentYear()));
  const [now, setNow] = useState(() => {
    const fixed = nowParam ? Date.parse(nowParam) : NaN;
    return Number.isFinite(fixed) ? fixed : Date.now();
  });

  // Re-check once when the next session starts, and whenever the tab comes back
  // to the foreground. No polling, no re-render loop.
  useEffect(() => {
    const races = schedule.data ?? [];
    const race = activeWeekendRace(races, now);
    const next = nextSessionStart(race ?? races[0] ?? null, now);
    if (next === null) return;
    const delay = Math.min(Math.max(next - Date.now(), 0) + 1000, 2 ** 31 - 1);
    const timer = setTimeout(() => setNow(Date.now()), delay);
    return () => clearTimeout(timer);
  }, [schedule.data, now]);

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible") setNow(Date.now());
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, []);

  // The heading names the session on now ("Qatar Practice 2"); outside a race
  // weekend (or when the times are not published) it falls back to "Live".
  const heading = useMemo(
    () => currentSessionLabel(activeWeekendRace(schedule.data ?? [], now), now) ?? "Live",
    [schedule.data, now],
  );

  // Sticky across pages: while the live page is open the pill keeps "Live" at
  // its head.
  useEffect(() => {
    setStreamPlaying(true);
    return () => setStreamPlaying(false);
  }, []);

  return (
    <div className="page page--center">
      <section className="rows live-page">
        <div className="page-container facts">
          <h1 className="statement" data-reveal>
            {heading}
          </h1>
          <p className="mute" data-reveal>
            F1Box doesn’t host or stream video.{" "}
            <br />
            Watch this session live on your official broadcaster.
          </p>
        </div>
        <div className="page-container">
          <div className="watch-links">
            <a
              className="control"
              href={WATCH_LINKS.appleTv}
              target="_blank"
              rel="noopener noreferrer"
              data-reveal
            >
              Watch on Apple TV ↗
            </a>
            <a
              className="control"
              href={WATCH_LINKS.f1Tv}
              target="_blank"
              rel="noopener noreferrer"
              data-reveal
            >
              Watch on F1 TV ↗
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}
