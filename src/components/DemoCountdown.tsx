import { useEffect, useState } from "react";
import { LiveWatch, Ticker } from "@/components/GrandPrixCountdown";
import { findNextRace, type Race } from "@/lib/jolpica-api";
import type { LiveSession } from "@/lib/live-session";
import { useLiveSession } from "@/lib/use-live-session";

/** Fallback race used when the schedule has not arrived (dev preview only). */
const FALLBACK_RACE: Race = {
  season: String(new Date().getFullYear()),
  round: "0",
  url: "",
  raceName: "Demo Grand Prix",
  Circuit: {
    circuitId: "demo",
    url: "",
    circuitName: "Demo Circuit",
    Location: { lat: "0", long: "0", locality: "Demo City", country: "Demo" },
  },
  date: new Date().toISOString().slice(0, 10),
  time: new Date().toISOString().slice(11, 19),
};

/**
 * Development preview of the moment a session goes live: a three-second
 * countdown, then the same live watch view the home page shows. Not linked
 * from anywhere; the route redirects home outside development.
 */
export default function DemoCountdown() {
  const { races } = useLiveSession();
  // Anchored on mount so the first painted frame really reads 03.
  const [target, setTarget] = useState<number | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    setTarget(Date.now() + 3010);
  }, []);

  if (target === null) return null;

  if (done) {
    const race = (races ? findNextRace(races) : null) ?? FALLBACK_RACE;
    const live: LiveSession = { race, key: "race", at: target };
    return <LiveWatch live={live} />;
  }

  return (
    <section className="rows" aria-labelledby="demo-title">
      <div className="page-container">
        <p className="label-line">Race</p>
        <div className="facts">
          <h1 id="demo-title" className="statement">
            {(races ? findNextRace(races) : null)?.raceName ?? FALLBACK_RACE.raceName}
          </h1>
        </div>
      </div>
      <Ticker targetMs={target} onDone={() => setDone(true)} />
    </section>
  );
}