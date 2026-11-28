import { createFileRoute, Link } from "@tanstack/react-router";
import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { getSourceLanguage, type SourceLanguage } from "@/lib/source-language";
import { setStreamPlaying } from "@/lib/stream-status";
import { useResource } from "@/lib/data/use-resource";
import { ENDPOINTS, KEYS, TTL, currentYear } from "@/lib/data/config";
import { earlyFetchScript } from "@/lib/data/early";
import { scheduleRes } from "@/lib/jolpica-api";
import {
  allStreams,
  liveF1Streams,
  streamsResource,
  type Category,
  type Stream,
  type Substream,
} from "@/lib/streams";
import { activeWeekendRace, currentSessionLabel, nextSessionStart } from "@/lib/live-session";

// Stream page body is loaded on demand, so the countdown page never ships the
// player, the source dropdown or their UI dependencies.
const StreamView = lazy(() => import("@/components/StreamView"));

function labelOf(x: { source_tag?: string; tag?: string }) {
  return (x.source_tag || x.tag || "Default").trim();
}

function isAppleTv(x: { source_tag?: string; tag?: string }) {
  return /apple\s*tv|appletv|\batv\b/.test(labelOf(x).toLowerCase());
}

function isSkySports(x: { source_tag?: string; tag?: string }) {
  return /sky\s*sports|\bsky\b/.test(labelOf(x).toLowerCase());
}

function extractIframeSrc(iframe?: string): string | null {
  if (!iframe) return null;
  const m = iframe.match(/src=["']([^"']+)["']/i);
  if (m) return m[1];
  if (/^https?:\/\//i.test(iframe)) return iframe;
  return null;
}

type Source = { label: string; src: string; language: SourceLanguage | null };

function buildSources(streams: Stream[]): Source[] {
  const out: Source[] = [];
  const seen = new Set<string>();
  for (const s of streams) {
    const candidates: Substream[] = [
      { source_tag: s.source_tag, tag: s.tag, iframe: s.iframe, locale: s.locale },
      ...(s.substreams ?? []),
    ];
    for (const c of candidates) {
      const src =
        extractIframeSrc(c.iframe) ??
        (c === candidates[0] ? `https://ppv.st/live/${s.uri_name}` : null);
      if (!src || seen.has(src)) continue;
      seen.add(src);
      const label = labelOf(c);
      out.push({ label, src, language: getSourceLanguage(label, src, c.locale) });
    }
  }
  return out.sort((a, b) => rank(a) - rank(b));
}

function rank(s: Source) {
  if (isSkySports({ source_tag: s.label })) return 0;
  if (isAppleTv({ source_tag: s.label })) return 1;
  return 2;
}

const DEMO_LABELS = ["Sky Sports", "Apple TV", "F1 TV Pro"];
const DEMO_SAMPLE_SRCS = [
  "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4",
  "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4",
  "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4",
];

function makeDemoStream(srcs: string[]): Stream[] {
  if (!srcs.length) return [];
  const [primary, ...rest] = srcs;
  return [
    {
      id: -1,
      name: "Demo Grand Prix",
      uri_name: "demo/grand-prix",
      category_name: "Motorsports",
      always_live: 1,
      starts_at: 0,
      ends_at: 0,
      source_tag: DEMO_LABELS[0],
      tag: "Motorsports",
      iframe: primary,
      substreams: rest.map((src, i) => ({
        source_tag: DEMO_LABELS[i + 1],
        tag: "Motorsports",
        iframe: src,
      })),
    },
  ];
}

function demoPpvStreams(cats: Category[]): Stream[] {
  const alwaysLive = allStreams(cats).filter((s) => Number(s.always_live) === 1 && s.iframe);
  const shuffled = [...alwaysLive].sort(() => Math.random() - 0.5).slice(0, 3);
  const srcs = shuffled
    .map((s) => extractIframeSrc(s.iframe))
    .filter((s): s is string => Boolean(s));
  return makeDemoStream(srcs);
}

export const Route = createFileRoute("/live")({
  validateSearch: (search: Record<string, unknown>): { demo?: "sample" | "ppv" } => {
    const raw = String(search.demo ?? "").toLowerCase();
    if (raw === "ppv") return { demo: "ppv" };
    if (raw === "1" || raw === "true" || raw === "sample") return { demo: "sample" };
    return {};
  },
  head: () => ({
    meta: [
      { title: "Live" },
      { name: "description", content: "Live Formula 1 stream with switchable sources." },
      { property: "og:title", content: "F1Box — Live Stream" },
      { property: "og:description", content: "Live Formula 1 stream with switchable sources." },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://www.f1box.org/live" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://www.f1box.org/live" }],
    scripts: [
      // Start the stream list during HTML parse, before the bundle runs.
      {
        children: earlyFetchScript([
          { url: ENDPOINTS.streams, key: KEYS.streams, ttl: TTL.streams },
        ]),
      },
    ],
  }),
  component: LiveRoute,
});

function LiveRoute() {
  const { demo } = Route.useSearch();
  const [selected, setSelected] = useState<string | null>(null);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [streamLoaded, setStreamLoaded] = useState(false);

  // Stream links come from the shared SWR cache (short TTL, 30-60s). The sample
  // demo needs no network at all.
  const streamsState = useResource(streamsResource, demo !== "sample");

  const streamList = useMemo<Stream[]>(() => {
    if (demo === "sample") return makeDemoStream(DEMO_SAMPLE_SRCS);
    const cats = streamsState.data?.streams ?? [];
    if (demo === "ppv") return demoPpvStreams(cats);
    return liveF1Streams(cats);
  }, [demo, streamsState.data]);

  const sources = buildSources(streamList);
  const iframeSrc =
    selected && sources.some((s) => s.src === selected) ? selected : (sources[0]?.src ?? null);
  const currentSource = sources.find((source) => source.src === iframeSrc);
  const hasStream = !!iframeSrc;

  // The schedule is already loaded elsewhere in the app (same resource, shared
  // cache): it is only read here to name the session on now.
  const schedule = useResource(scheduleRes(currentYear()));
  const [now, setNow] = useState(() => Date.now());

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
  // weekend (or when the times are not published) it falls back to the stream.
  const sessionHeading = useMemo(
    () => currentSessionLabel(activeWeekendRace(schedule.data ?? [], now), now),
    [schedule.data, now],
  );
  const heading = sessionHeading ?? currentSource?.label ?? "F1 Stream";

  // Sticky across pages: while a stream is on air the pill keeps "Live" at its
  // head, so leaving the live page does not flip it back to the countdown.
  useEffect(() => {
    setStreamPlaying(hasStream);
  }, [hasStream]);

  // Auto-hide controls for embedded stream
  useEffect(() => {
    if (!hasStream) return;
    let timer: ReturnType<typeof setTimeout>;
    const show = () => {
      setControlsVisible(true);
      clearTimeout(timer);
      timer = setTimeout(() => setControlsVisible(false), 3000);
    };
    const events = [
      "pointermove",
      "pointerdown",
      "mousemove",
      "touchstart",
      "touchmove",
      "click",
      "keydown",
      "scroll",
    ] as const;
    show();
    events.forEach((e) => document.addEventListener(e, show, { capture: true, passive: true }));
    window.addEventListener("focus", show);
    return () => {
      clearTimeout(timer);
      events.forEach((e) => document.removeEventListener(e, show, { capture: true }));
      window.removeEventListener("focus", show);
    };
  }, [hasStream]);

  const handleIframeLoad = () => setStreamLoaded(true);

  const toggleFullscreen = () => setIsFullscreen(!isFullscreen);

  // Nothing on air: an empty state that points back at the countdown, so the
  // page never looks broken.
  if (!hasStream) {
    return (
      <div className="page page--center">
        <section className="rows">
          <div className="page-container facts">
            <p className="label-line" data-reveal>
              Live
            </p>
            <h1 className="statement" data-reveal>
              No live stream right now
            </h1>
            <p className="mute" data-reveal>
              The next session will appear here when it starts.
            </p>
          </div>
          <div className="page-container">
            <Link to="/" className="link" data-reveal>
              See the countdown
            </Link>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-ground">
      {/* Stream page — lazily loaded so the countdown page never ships it. */}
      <Suspense fallback={null}>
        <StreamView
          demo={demo}
          sources={sources}
          iframeSrc={iframeSrc}
          currentSource={currentSource}
          heading={heading}
          headingIsSession={sessionHeading !== null}
          streamLoaded={streamLoaded}
          controlsVisible={controlsVisible}
          isFullscreen={isFullscreen}
          setSelected={setSelected}
          setStreamLoaded={setStreamLoaded}
          setIsFullscreen={setIsFullscreen}
          handleIframeLoad={handleIframeLoad}
          toggleFullscreen={toggleFullscreen}
        />
      </Suspense>
    </div>
  );
}
