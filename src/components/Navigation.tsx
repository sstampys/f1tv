import { Link, useLocation } from "@tanstack/react-router";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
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

function useReducedMotion() {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  return reduced;
}

type DemoPillPhase = "countdown" | "resize-start" | "resizing" | "entering" | "live";

export function Navigation() {
  const location = useLocation();
  // The one "is live" rule lives in lib/streams (the live page renders the
  // same cached resource), so the pill and the page can never disagree.
  const streamsState = useResource(streamsResource);
  // A live session in the calendar, or a player on screen right now (the demo
  // pages report themselves through the stream-status store).
  const playerOnScreen = useStreamPlaying();
  const path = location.pathname;
  const isCountdownDemo = path === "/countdowndemo";
  // This demo's pill follows its own countdown, not an unrelated live session.
  const streamPlaying = isCountdownDemo
    ? playerOnScreen
    : hasLiveF1(streamsState.data?.streams) || playerOnScreen;
  // The season on screen, so the pill carries it to the next page.
  const season = useSeason();
  // The theme switch shows its focus indicator for keyboard users only.
  const focusRing = useFocusRing();
  const reducedMotion = useReducedMotion();
  const navRef = useRef<HTMLElement>(null);
  const countdownLabelRef = useRef<HTMLSpanElement>(null);
  const liveLabelRef = useRef<HTMLSpanElement>(null);
  const demoTargetWidths = useRef({ nav: 0, status: 0 });
  const [demoPillPhase, setDemoPillPhase] = useState<DemoPillPhase>("countdown");
  const [demoPillWidth, setDemoPillWidth] = useState<number | null>(null);
  const [demoStatusWidth, setDemoStatusWidth] = useState<number | null>(null);

  // Only /countdowndemo choreographs the pill. Measure both labels before the
  // width starts moving, then keep the final widths fixed while Live fades in.
  useLayoutEffect(() => {
    if (!isCountdownDemo) {
      setDemoPillPhase("countdown");
      setDemoPillWidth(null);
      setDemoStatusWidth(null);
      return;
    }
    if (!streamPlaying) {
      setDemoPillPhase("countdown");
      setDemoPillWidth(null);
      setDemoStatusWidth(null);
      return;
    }
    if (reducedMotion) {
      setDemoPillPhase("live");
      setDemoPillWidth(null);
      setDemoStatusWidth(null);
      return;
    }
    if (demoPillPhase !== "countdown") return;

    const nav = navRef.current;
    const countdownLabel = countdownLabelRef.current;
    const liveLabel = liveLabelRef.current;
    if (!nav || !countdownLabel || !liveLabel) return;

    const navStart = nav.getBoundingClientRect().width;
    const statusStart = countdownLabel.getBoundingClientRect().width;
    const statusEnd = liveLabel.getBoundingClientRect().width;
    demoTargetWidths.current = {
      nav: navStart - statusStart + statusEnd,
      status: statusEnd,
    };
    setDemoPillWidth(navStart);
    setDemoStatusWidth(statusStart);
    setDemoPillPhase("resize-start");
  }, [demoPillPhase, isCountdownDemo, reducedMotion, streamPlaying]);

  useEffect(() => {
    if (demoPillPhase !== "resize-start") return;
    const frame = window.requestAnimationFrame(() => {
      setDemoPillWidth(demoTargetWidths.current.nav);
      setDemoStatusWidth(demoTargetWidths.current.status);
      setDemoPillPhase("resizing");
    });
    return () => window.cancelAnimationFrame(frame);
  }, [demoPillPhase]);

  // Instant highlight: the pressed link takes the active colour on the press
  // frame, before the route changes (the same "state first, work after" the
  // lists use). The router is still the source of truth — as soon as it lands
  // on a path, this pending value is dropped, so back/forward and failed
  // navigations always end on the real route.
  const [pendingPath, setPendingPath] = useState<string | null>(null);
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
    <nav
      ref={navRef}
      className={`site-nav${
        demoPillPhase === "resize-start" || demoPillPhase === "resizing"
          ? " site-nav--demo-resizing"
          : ""
      }`}
      aria-label="Main navigation"
      style={{ width: isCountdownDemo && demoPillWidth !== null ? demoPillWidth : undefined }}
      onTransitionEnd={(event) => {
        if (
          event.target === event.currentTarget &&
          event.propertyName === "width" &&
          demoPillPhase === "resizing"
        ) {
          setDemoPillPhase("entering");
        }
      }}
    >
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
          // entry is a plain link. The demo enables it after its label fade.
          const pulsing = live && path === "/live";
          const demoStatusLink = isCountdownDemo && (href === "/" || href === "/live");
          // Only the season routes carry the season the visitor is looking at.
          const carriesSeason = href === "/standings" || href === "/schedule";
          const search = carriesSeason && season ? { season } : undefined;
          return (
            <Link
              key={demoStatusLink ? "demo-status" : href}
              to={href}
              search={search}
              aria-current={activePath === href ? "page" : undefined}
              aria-label={demoStatusLink ? (streamPlaying ? "Live" : "Countdown") : undefined}
              data-live={pulsing || (demoStatusLink && streamPlaying) ? "true" : undefined}
              data-pending={pendingPath === href ? "true" : undefined}
              className={`site-nav__link${demoStatusLink ? " site-nav__demo-status" : ""}`}
              style={{
                "--i": index + 1,
                width: demoStatusLink && demoStatusWidth !== null ? demoStatusWidth : undefined,
              }}
              onPointerDown={(event) => press(href, event)}
              onTouchStart={() => prefer(href)}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") prefer(href);
              }}
              onPointerEnter={() => prefetchFor(href, season)}
              onFocus={() => prefetchFor(href, season)}
            >
              {demoStatusLink ? (
                <span
                  className={`site-nav__demo-label site-nav__demo-label--${demoPillPhase}`}
                >
                  <span
                    ref={countdownLabelRef}
                    className="site-nav__demo-countdown"
                    aria-hidden="true"
                  >
                    Countdown
                  </span>
                  <span
                    ref={liveLabelRef}
                    className={`site-nav__demo-live${
                      demoPillPhase === "live" ? " site-nav__live-label" : ""
                    }`}
                    aria-hidden="true"
                    onAnimationEnd={(event) => {
                      if (event.target === event.currentTarget && demoPillPhase === "entering") {
                        setDemoPillPhase("live");
                      }
                    }}
                  >
                    Live
                  </span>
                </span>
              ) : pulsing ? (
                <span className="site-nav__live-label">{label}</span>
              ) : (
                label
              )}
            </Link>
          );
        },
      )}
    </nav>
  );
}
