import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import StreamView from "@/components/StreamView";
import { GrandPrixCountdown } from "@/components/GrandPrixCountdown";
import { demoSources } from "@/lib/demo-sources";
import { setStreamPlaying } from "@/lib/stream-status";
import { seasonsRes, scheduleRes } from "@/lib/jolpica-api";
import { useResource } from "@/lib/data/use-resource";
import { currentYear } from "@/lib/data/config";

export const Route = createFileRoute("/countdowndemo")({
  head: () => ({
    meta: [
      { title: "Countdown demo" },
      {
        name: "description",
        content: "The home countdown, then the demo player when the session starts.",
      },
      { property: "og:title", content: "F1Box — Countdown demo" },
      { property: "og:type", content: "website" },
    ],
    links: [{ rel: "canonical", href: "https://www.f1box.org/countdowndemo" }],
  }),
  component: CountdownDemo,
});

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

type DemoPhase = "countdown" | "exiting" | "live";

function CountdownDemo() {
  // Start on the client only so the server and first client render agree.
  const [target, setTarget] = useState<number | null>(null);
  const [phase, setPhase] = useState<DemoPhase>("countdown");
  const [selected, setSelected] = useState<string | null>(null);
  const [streamLoaded, setStreamLoaded] = useState(false);
  const reducedMotion = useReducedMotion();
  const live = phase === "live";

  useEffect(() => {
    setTarget(Date.now() + 3000);
  }, []);

  // The same cached schedule the countdown reads: with nothing left to count
  // down to, the demo opens the player straight away.
  const seasons = useResource(seasonsRes);
  const schedule = useResource(scheduleRes(seasons.data?.[0] ?? currentYear()));

  const startPlayer = useCallback(() => {
    setPhase((current) => {
      if (current !== "countdown") return current;
      return reducedMotion ? "live" : "exiting";
    });
  }, [reducedMotion]);

  useEffect(() => {
    if (target !== null && schedule.data && schedule.data.length === 0) startPlayer();
  }, [schedule.data, startPlayer, target]);

  useEffect(() => {
    if (reducedMotion && phase === "exiting") setPhase("live");
  }, [phase, reducedMotion]);

  // While the player is up the pill shows Live, exactly as on the live page.
  useEffect(() => {
    setStreamPlaying(live);
  }, [live]);

  if (target === null) return <div className="page page--center" />;

  if (!live) {
    return (
      <div
        className={`page page--center${
          phase === "exiting" ? " countdown-demo__countdown--exiting" : ""
        }`}
        onAnimationEnd={(event) => {
          if (event.target === event.currentTarget && phase === "exiting") setPhase("live");
        }}
      >
        <GrandPrixCountdown onSessionStart={startPlayer} countTo={target} />
      </div>
    );
  }

  const iframeSrc = selected ?? demoSources[0].src;
  const currentSource = demoSources.find((source) => source.src === iframeSrc);

  return (
    <div className="countdown-demo__live">
      <StreamView
        demo="sample"
        playerReveal="up"
        sources={demoSources}
        iframeSrc={iframeSrc}
        currentSource={currentSource}
        heading="Demo Stream"
        headingIsSession={false}
        streamLoaded={streamLoaded}
        setSelected={setSelected}
        setStreamLoaded={setStreamLoaded}
        handleIframeLoad={() => setStreamLoaded(true)}
      />
    </div>
  );
}
