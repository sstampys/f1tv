import { createFileRoute } from "@tanstack/react-router";
import { GrandPrixCountdown } from "../components/GrandPrixCountdown";
import { ENDPOINTS, KEYS, TTL, currentYear, scheduleTtl } from "@/lib/data/config";
import { earlyFetchScript } from "@/lib/data/early";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Countdown" },
      { name: "description", content: "Live Formula 1 countdown to the next race." },
      { property: "og:title", content: "F1Box — F1 Countdown" },
      { property: "og:description", content: "Live Formula 1 countdown to the next race." },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://www.f1box.org/" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://www.f1box.org/" }],
    scripts: [
      // Kick off the countdown's data during HTML parse, before the bundle runs.
      {
        children: earlyFetchScript([
          { url: ENDPOINTS.seasons, key: KEYS.seasons, ttl: TTL.completedSeason },
          {
            url: ENDPOINTS.schedule(currentYear()),
            key: KEYS.schedule(currentYear()),
            ttl: scheduleTtl(currentYear()),
          },
        ]),
      },
    ],
  }),
  component: Index,
});

function Index() {
  return (
    <div className="min-h-screen bg-ground">
      <div className="page page--center">
        <GrandPrixCountdown />
      </div>
    </div>
  );
}
