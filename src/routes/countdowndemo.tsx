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

function CountdownDemo() {
  // The demo counts three seconds (d00 h00 m00 s03) and then opens the player.
  const [target] = useState(() => Date.now() + 3000);
  const [live, setLive] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [streamLoaded, setStreamLoaded] = useState(false);

  // The same cached schedule the countdown reads: with nothing left to count
  // down to, the demo opens the player straight away.
  const seasons = useResource(seasonsRes);
  const schedule = useResource(scheduleRes(seasons.data?.[0] ?? currentYear()));

  const startPlayer = useCallback(() => setLive(true), []);

  useEffect(() => {
    if (schedule.data && schedule.data.length === 0) startPlayer();
  }, [schedule.data, startPlayer]);

  // While the player is up the pill shows Live, exactly as on the live page.
  useEffect(() => {
    setStreamPlaying(live);
  }, [live]);

  if (!live) {
    return (
      <div className="page page--center">
        <GrandPrixCountdown onSessionStart={startPlayer} countTo={target} />
      </div>
    );
  }

  const iframeSrc = selected ?? demoSources[0].src;
  const currentSource = demoSources.find((source) => source.src === iframeSrc);

  return (
    <StreamView
      demo="sample"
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
  );
}
