import { Link, useLocation } from "@tanstack/react-router";
import { useEffect, useState, type PointerEvent as ReactPointerEvent } from "react";
import { useResource } from "@/lib/data/use-resource";
import { hasLiveF1, streamsResource } from "@/lib/streams";
import { useStreamPlaying } from "@/lib/stream-status";
import { prefetchResource } from "@/lib/data/use-resource";
import { seasonsRes, scheduleRes, driverStandingsRes } from "@/lib/jolpica-api";
import { currentYear } from "@/lib/data/config";
import { applyTheme, storeTheme } from "@/lib/theme";
import { useSeason } from "@/lib/season";
import { useFocusRing } from "@/lib/focus-visible";

const STANDINGS = { href: "/standings", label: "Standings" } as const;
const SCHEDULE = { href: "/schedule", label: "Schedule" } as const;

/** The first entry of the pill: Live while a stream plays, else the countdown. */
const LIVE = { href: "/live", label: "Live" } as const;
const COUNTDOWN = { href: "/", label: "Countdown" } as const;

/** Prefetch a link's data on intent, respecting the cache and the limiter. */
function prefetchFor(href: string, season?: string) {
  // Only the season routes carry data worth prefetching; the live page starts
  // its stream list from the early script in its own head.
  if (href !== "/standings" && href !== "/schedule") return;
  const year = season || currentYear();
  prefetchResource(seasonsRes);
  if (href === "/standings") prefetchResource(driverStandingsRes(year));
  else prefetchResource(scheduleRes(year));
}

export function Navigation() {
  const location = useLocation();
  // The one "is live" rule lives in lib/streams (the live page renders the
  // same cached resource), so the pill and the page can never disagree.
  const streamsState = useResource(streamsResource);
  // A live session in the calendar, or a player on screen right now (the demo
  // pages report themselves through the stream-status store).
  const playerOnScreen = useStreamPlaying();
  const streamPlaying = hasLiveF1(streamsState.data?.streams) || playerOnScreen;
  // The season on screen, so the pill carries it to the next page.
  const season = useSeason();
  // The theme switch shows its focus indicator for keyboard users only.
  const focusRing = useFocusRing();

  // Instant highlight: the pressed link takes the active colour on the press
  // frame, before the route changes (the same "state first, work after" the
  // lists use). The router is still the source of truth — as soon as it lands
  // on a path, this pending value is dropped, so back/forward and failed
  // navigations always end on the real route.
  const [pendingPath, setPendingPath] = useState<string | null>(null);
  const path = location.pathname;
  useEffect(() => {
    setPendingPath(null);
  }, [path]);
  useEffect(() => {
    if (pendingPath === null) return;
    // A navigation that never completes must not leave a stale highlight.
    const timer = window.setTimeout(() => setPendingPath(null), 1500);
    return () => window.clearTimeout(timer);
  }, [pendingPath]);
  const activePath = pendingPath ?? path;

  const press = (href: string, event: ReactPointerEvent<HTMLAnchorElement>) => {
    // Only an unmodified primary press navigates in this tab.
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
      return;
    if (href !== path) setPendingPath(href);
  };

  const prefer = (href: string) => {
    if (href !== path) setPendingPath(href);
  };

  // The logo in the pill is the theme switch. It reads the live class so it
  // always flips from what is actually applied.
  const toggleTheme = () => {
    const next = document.documentElement.classList.contains("dark") ? "light" : "dark";
    applyTheme(next);
    storeTheme(next);
  };

  return (
    <nav className="site-nav" aria-label="Main navigation">
      <button
        type="button"
        onClick={toggleTheme}
        className="site-nav__home"
        aria-label="Toggle color theme"
        style={{ "--i": 0 }}
        {...focusRing}
      >
        <span className="site-nav__mark" aria-hidden="true" />
      </button>
      {/* Three entries, never four: while a stream is playing the live page takes
          the countdown's place at the head of the pill. */}
      {(streamPlaying ? [LIVE, STANDINGS, SCHEDULE] : [COUNTDOWN, STANDINGS, SCHEDULE]).map(
        ({ href, label }, index) => {
          const live = href === "/live" && streamPlaying;
          // The pulse belongs to the live page itself; on every other page the
          // entry is a plain link.
          const pulsing = live && path === "/live";
          // Only the season routes carry the season the visitor is looking at.
          const carriesSeason = href === "/standings" || href === "/schedule";
          const search = carriesSeason && season ? { season } : undefined;
          return (
            <Link
              key={href}
              to={href}
              search={search}
              aria-current={activePath === href ? "page" : undefined}
              data-live={pulsing ? "true" : undefined}
              data-pending={pendingPath === href ? "true" : undefined}
              className="site-nav__link"
              style={{ "--i": index + 1 }}
              onPointerDown={(event) => press(href, event)}
              onTouchStart={() => prefer(href)}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") prefer(href);
              }}
              onPointerEnter={() => prefetchFor(href, season)}
              onFocus={() => prefetchFor(href, season)}
            >
              {pulsing ? <span className="site-nav__live-label">{label}</span> : label}
            </Link>
          );
        },
      )}
    </nav>
  );
}
