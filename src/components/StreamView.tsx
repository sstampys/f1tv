import { useRef } from "react";
import { LoadingSpinner } from "@/components/ui/loader-circle-icon";
import type { SourceLanguage } from "@/lib/source-language";
import { SystemSelect } from "@/components/ui/system-select";
import { ChevronsUpDownIcon } from "@/components/ui/icons/chevrons-up-down-icon";

export type Source = { label: string; src: string; language: SourceLanguage | null };

/**
 * Browsers only autoplay without a gesture when the media starts muted, and the
 * embed is a third-party JW Player page whose <video> we cannot reach from here.
 * Ask its player for an autostarting, muted start with the URL hints it accepts;
 * anything it ignores is harmless.
 */
function withAutoplayMuted(src: string): string {
  try {
    const url = new URL(src);
    if (!url.searchParams.has("autostart")) url.searchParams.set("autostart", "true");
    if (!url.searchParams.has("mute")) url.searchParams.set("mute", "true");
    return url.toString();
  } catch {
    return src;
  }
}

type Props = {
  demo?: "sample" | "ppv";
  /** The demo countdown uses the shared upward reveal; other players stay fade-only. */
  playerReveal?: "fade" | "up";
  sources: Source[];
  iframeSrc: string | null;
  currentSource?: Source;
  /** The heading: the session on now, or the stream name when nothing is on. */
  heading: string;
  /** False when the heading already shows the stream name (no session on air). */
  headingIsSession: boolean;
  streamLoaded: boolean;
  setSelected: (src: string) => void;
  setStreamLoaded: (loaded: boolean) => void;
  handleIframeLoad: () => void;
};

/**
 * The live page body: the label, the session heading, the source dropdown and
 * the player, in one standard page container so the player's edges line up with
 * the text above it.
 *
 * The player wrapper is a single reveal leaf. Nothing inside it carries
 * `data-reveal` (the loading spinner opts out): a descendant leaf would make the
 * engine treat the wrapper as a "wrapper" and show it at once, so the black
 * player box would cut in before the text above it had faded.
 */
export default function StreamView({
  demo,
  playerReveal = "fade",
  sources,
  iframeSrc,
  currentSource,
  heading,
  headingIsSession,
  streamLoaded,
  setSelected,
  setStreamLoaded,
  handleIframeLoad,
}: Props) {
  const handleSourceChange = (src: string) => {
    setSelected(src);
    setStreamLoaded(false);
  };

  // The chevron sits beside the native select, so a press on it would otherwise
  // land on empty space. The whole trigger (name + chevron) opens the picker.
  const sourceWrapRef = useRef<HTMLSpanElement>(null);
  const openSourcePicker = (event: React.MouseEvent<HTMLSpanElement>) => {
    const select = sourceWrapRef.current?.querySelector("select");
    if (!select || event.target === select) return;
    // Focus first: the control stays reachable for the keyboard even when the
    // browser refuses to open the popup programmatically.
    select.focus();
    const picker = select as HTMLSelectElement & { showPicker?: () => void };
    if (typeof picker.showPicker === "function") {
      try {
        picker.showPicker();
      } catch {
        /* not allowed in this context; the focus above is enough */
      }
    }
  };

  // The list shows the language code beside each source; the control itself
  // only ever shows the source name.
  const sourceOptions = sources.map((source) => ({
    value: source.src,
    label: source.language?.code ? `${source.label} (${source.language.code})` : source.label,
  }));

  // With one source the sub-line is plain text; when the heading already names
  // the stream (nothing on air) it is not repeated at all, but the line keeps
  // its height either way so nothing moves.
  const showDropdown = sources.length > 1;
  const showSingleName = sources.length === 1 && headingIsSession;

  return (
    <div className="page page--center">
      <section className="rows">
        {/* Stream header */}
        <div className="page-container live-head">
          <div className="facts">
            <h1 className="statement" data-reveal>
              {heading}
            </h1>
            <div className="live-source">
              {showDropdown ? (
                <span
                  className="live-source__select"
                  ref={sourceWrapRef}
                  onClick={openSourcePicker}
                >
                  <SystemSelect
                    value={iframeSrc ?? ""}
                    options={sourceOptions}
                    onChange={handleSourceChange}
                    ariaLabel="Change stream source"
                    displayLabel={currentSource?.label ?? ""}
                  />
                  {/* The chevron is its own reveal leaf so it rises into place
                      with the name beside it instead of popping in. */}
                  <ChevronsUpDownIcon
                    size={12}
                    className="live-source__chevron"
                    data-reveal
                    aria-hidden="true"
                  />
                </span>
              ) : showSingleName ? (
                <p className="mute" data-reveal>
                  {sources[0]?.label}
                </p>
              ) : null}
            </div>
          </div>
        </div>

        {/* The player: one reveal leaf, mounted immediately so the stream loads
            while the wrapper is still transparent. */}
        <div
          className="page-container stream-player"
          data-reveal={playerReveal === "up" ? "" : "fade"}
        >
          {demo === "sample" ? (
            <video
              key={iframeSrc}
              className="absolute inset-0 w-full h-full object-contain"
              src={iframeSrc ?? undefined}
              autoPlay
              muted
              controls
              playsInline
              onLoadStart={() => setStreamLoaded(false)}
              onCanPlay={handleIframeLoad}
            />
          ) : (
            <iframe
              key={iframeSrc}
              src={iframeSrc ? withAutoplayMuted(iframeSrc) : undefined}
              title={currentSource?.label ?? "Live stream"}
              className="absolute inset-0 w-full h-full border-0 bg-player"
              allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
              allowFullScreen
              referrerPolicy="no-referrer-when-downgrade"
              onLoad={handleIframeLoad}
            />
          )}

          {/* Loading overlay — inside the wrapper's fade, so it can never pop in
              on its own ahead of the player. */}
          {!streamLoaded && (
            <div className="absolute inset-0 flex items-center justify-center bg-player-overlay z-10">
              <div className="text-player-text">
                <LoadingSpinner size={40} className="mx-auto block" reveal={false} />
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
