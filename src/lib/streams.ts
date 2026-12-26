/**
 * Stream list: the shared resource and the one rule that decides what is live.
 *
 * The live page renders the sources; the nav pill only needs to know whether a
 * session is on air, and both read the same cached resource so there is exactly
 * one "is live" rule in the app.
 */
import { ENDPOINTS, KEYS, TTL } from "@/lib/data/config";
import type { Resource } from "@/lib/data/use-resource";

export type Substream = {
  locale?: string | null;
  source_tag?: string;
  tag?: string;
  iframe?: string;
};

export type Stream = {
  locale?: string | null;
  id: number;
  name: string;
  uri_name: string;
  iframe?: string;
  tag?: string;
  source_tag?: string;
  substreams?: Substream[];
  category_name: string;
  always_live: number;
  starts_at: number;
  ends_at: number;
};

export type Category = {
  category: string;
  streams: Stream[];
};

export const streamsResource: Resource<{ streams?: Category[] }> = {
  key: KEYS.streams,
  url: ENDPOINTS.streams,
  ttl: TTL.streams,
  parse: (raw) => raw,
};

export function isF1(s: Stream) {
  const hay = s.name.toLowerCase();
  return /\bf1\b|formula\s*1|grand\s*prix/.test(hay);
}

export function allStreams(cats: Category[]): Stream[] {
  return cats.flatMap((c) =>
    c.streams.map((s) => ({ ...s, category_name: s.category_name || c.category })),
  );
}

export function liveF1Streams(cats: Category[]): Stream[] {
  const now = Math.floor(Date.now() / 1000);
  return allStreams(cats)
    .filter(isF1)
    .filter((s) => s.always_live === 1 || (s.starts_at - 900 <= now && s.ends_at >= now));
}

/** Whether any F1 session is on air: the single "is live" rule. */
export function hasLiveF1(cats: Category[] | undefined): boolean {
  return liveF1Streams(cats ?? []).length > 0;
}
