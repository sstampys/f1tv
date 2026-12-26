import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import StreamView, { type Source } from "@/components/StreamView";
import { demoSources } from "@/lib/demo-sources";
import { setStreamPlaying } from "@/lib/stream-status";
import { getSourceLanguage } from "@/lib/source-language";
import { request } from "@/lib/data/client";
import { ENDPOINTS, KEYS } from "@/lib/data/config";
import { liveF1Streams, type Category } from "@/lib/streams";

export const Route = createFileRoute("/demo")({
  validateSearch: (search: Record<string, unknown>): { demo?: "sample" | "ppv" } => {
    const raw = String(search.demo ?? "").toLowerCase();
    if (raw === "ppv") return { demo: "ppv" };
    if (raw === "1" || raw === "true" || raw === "sample") return { demo: "sample" };
    return {};
  },
  head: () => ({
    meta: [
      { title: "Demo" },
      { name: "description", content: "Demo of F1 stream functionality" },
      { property: "og:title", content: "Demo — F1 Stream" },
      { property: "og:description", content: "Demo of F1 stream functionality" },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://www.f1box.org/demo" },
      { name: "twitter:card", content: "summary" },
    ],
    links: [{ rel: "canonical", href: "https://www.f1box.org/demo" }],
  }),
  component: DemoRoute,
});

function extractIframeSrc(iframe?: string): string | null {
  if (!iframe) return null;
  const m = iframe.match(/src=["']([^"']+)["']/i);
  if (m) return m[1];
  if (/^https?:\/\//i.test(iframe)) return iframe;
  return null;
}

/** Three real embed URLs, drawn from the live list, so the demo exercises the
 *  real player UI with the same dropdown. */
async function fetchPpvSources(): Promise<Source[]> {
  const data = await request<{ streams?: Category[] }>(KEYS.streams, ENDPOINTS.streams);
  const streams = liveF1Streams(data?.streams ?? []);
  const out: Source[] = [];
  for (const stream of streams) {
    const src = extractIframeSrc(stream.iframe) ?? `https://ppv.st/live/${stream.uri_name}`;
    if (out.some((s) => s.src === src)) continue;
    const label = (stream.source_tag || stream.tag || "Default").trim();
    out.push({ label, src, language: getSourceLanguage(label, src, stream.locale) });
    if (out.length === 3) break;
  }
  return out.length ? out : demoSources;
}

function DemoRoute() {
  const { demo } = Route.useSearch();
  const [ppvSources, setPpvSources] = useState<Source[] | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [streamLoaded, setStreamLoaded] = useState(false);

  useEffect(() => {
    if (demo !== "ppv") return;
    let cancelled = false;
    fetchPpvSources()
      .then((list) => {
        if (!cancelled) setPpvSources(list);
      })
      .catch(() => {
        if (!cancelled) setPpvSources(demoSources);
      });
    return () => {
      cancelled = true;
    };
  }, [demo]);

  const sources = useMemo<Source[]>(
    () => (demo === "ppv" ? (ppvSources ?? []) : demoSources),
    [demo, ppvSources],
  );

  const iframeSrc =
    selected && sources.some((s) => s.src === selected) ? selected : (sources[0]?.src ?? null);
  const currentSource = sources.find((source) => source.src === iframeSrc);

  useEffect(() => {
    setStreamPlaying(!!iframeSrc);
    return () => setStreamPlaying(false);
  }, [iframeSrc]);

  // Sample mode plays our own videos; ppv mode embeds the real pages.
  const asDemo = demo === "ppv" ? "ppv" : "sample";

  if (demo === "ppv" && !ppvSources) {
    return (
      <div className="page page--center">
        <section className="rows">
          <div className="page-container facts">
            <h1 className="statement" data-reveal>
              Demo Stream
            </h1>
          </div>
        </section>
      </div>
    );
  }

  if (!iframeSrc) {
    return (
      <div className="page page--center">
        <section className="rows">
          <div className="page-container facts">
            <h1 className="statement" data-reveal>
              Demo Stream
            </h1>
            <p className="mute" data-reveal>
              No demo sources available.
            </p>
          </div>
        </section>
      </div>
    );
  }

  return (
    <StreamView
      demo={asDemo}
      sources={sources}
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
