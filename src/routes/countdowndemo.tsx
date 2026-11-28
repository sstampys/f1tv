import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import StreamView from "@/components/StreamView";
import { demoSources } from "@/lib/demo-sources";
import { setStreamPlaying } from "@/lib/stream-status";

export const Route = createFileRoute("/countdowndemo")({
  head: () => ({
    meta: [
      { title: "Countdown demo" },
      { name: "description", content: "Counts down from three, then starts the demo player." },
      { property: "og:title", content: "F1Box — Countdown demo" },
      { property: "og:type", content: "website" },
    ],
    links: [{ rel: "canonical", href: "https://www.f1box.org/countdowndemo" }],
  }),
  component: CountdownDemo,
});

function CountdownDemo() {
  const [left, setLeft] = useState(3);
  const [selected, setSelected] = useState<string | null>(null);
  const [streamLoaded, setStreamLoaded] = useState(false);

  useEffect(() => {
    if (left <= 0) return;
    const timer = setTimeout(() => setLeft((n) => n - 1), 1000);
    return () => clearTimeout(timer);
  }, [left]);

  const started = left <= 0;
  const iframeSrc = selected ?? demoSources[0].src;
  const currentSource = demoSources.find((source) => source.src === iframeSrc);

  useEffect(() => {
    setStreamPlaying(started);
    return () => setStreamPlaying(false);
  }, [started]);

  if (!started) {
    return (
      <div className="page page--center">
        <section className="rows" aria-live="polite">
          <div className="page-container facts">
            <h1 className="statement" data-reveal>
              Starting in
            </h1>
            <p className="statement countdown-demo__number" data-reveal key={left}>
              {left}
            </p>
          </div>
        </section>
      </div>
    );
  }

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
