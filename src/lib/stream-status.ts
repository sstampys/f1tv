import { useSyncExternalStore } from "react";

/**
 * Whether a live stream is playing somewhere on the page.
 *
 * The stream players live on their own routes, but the navigation pill in the
 * root layout has to react to them. The flag is kept on `window` and announced
 * through a DOM event rather than in a module-level variable: the route and the
 * root layout can end up as separate module instances in dev, and a module-level
 * store would then be two stores that never see each other's writes.
 *
 * The server snapshot is always `false`, so SSR (and the first client paint)
 * render the countdown entry and it flips to "Live" once the stream page reports
 * playback.
 */
const EVENT = "f1box:stream-playing";
const KEY = "__f1boxStreamPlaying";

type LiveWindow = Window & { [KEY: string]: boolean | undefined };

const isBrowser = () => typeof window !== "undefined";

export function setStreamPlaying(value: boolean): void {
  if (!isBrowser()) return;
  const w = window as unknown as LiveWindow;
  if (w[KEY] === value) return;
  w[KEY] = value;
  window.dispatchEvent(new CustomEvent(EVENT, { detail: value }));
}

export function subscribeStreamPlaying(listener: () => void): () => void {
  if (!isBrowser()) return () => {};
  window.addEventListener(EVENT, listener);
  return () => window.removeEventListener(EVENT, listener);
}

export const getStreamPlaying = () =>
  isBrowser() ? Boolean((window as unknown as LiveWindow)[KEY]) : false;
export const getStreamPlayingServer = () => false;

export function useStreamPlaying(): boolean {
  return useSyncExternalStore(subscribeStreamPlaying, getStreamPlaying, getStreamPlayingServer);
}
