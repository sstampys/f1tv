import { Link, useLocation } from "@tanstack/react-router";
import { useStreamPlaying } from "@/lib/stream-status";
import { prefetchResource } from "@/lib/data/use-resource";
import { seasonsRes, scheduleRes, driverStandingsRes } from "@/lib/jolpica-api";
import { currentYear } from "@/lib/data/config";
import { applyTheme, storeTheme } from "@/lib/theme";
import { useSeason } from "@/lib/season";
import { useFocusRing } from "@/lib/focus-visible";

const links = [
  { href: "/", label: "Countdown" },
  { href: "/live", label: "Live" },
  { href: "/standings", label: "Standings" },
  { href: "/schedule", label: "Schedule" },
] as const;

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
  const streamPlaying = useStreamPlaying();
  // The season on screen, so the pill carries it to the next page.
  const season = useSeason();
  // The theme switch shows its focus indicator for keyboard users only.
  const focusRing = useFocusRing();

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
      {links.map(({ href, label }, index) => {
        // The live entry is always in the pill; it highlights while a stream is
        // actually playing, so leaving the page keeps it where the visitor left it.
        const live = href === "/live" && streamPlaying;
        // Only the season routes carry the season the visitor is looking at.
        const carriesSeason = href === "/standings" || href === "/schedule";
        const search = carriesSeason && season ? { season } : undefined;
        return (
          <Link
            key={href}
            to={href}
            search={search}
            aria-current={location.pathname === href ? "page" : undefined}
            data-live={live ? "true" : undefined}
            className="site-nav__link"
            style={{ "--i": index + 1 }}
            onPointerEnter={() => prefetchFor(href, season)}
            onFocus={() => prefetchFor(href, season)}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
