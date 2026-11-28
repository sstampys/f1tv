import { useRef } from "react";
import { X, Maximize2, Minimize2 } from "lucide-react";
import { LoadingSpinner } from "@/components/ui/loader-circle-icon";
import { Button } from "@/components/ui/button";
import type { SourceLanguage } from "@/lib/source-language";
import { SystemSelect } from "@/components/ui/system-select";
import { ChevronsUpDownIcon } from "@/components/ui/icons/chevrons-up-down-icon";

export type Source = { label: string; src: string; language: SourceLanguage | null };

type Props = {
  demo?: "sample" | "ppv";
  sources: Source[];
  iframeSrc: string | null;
  currentSource?: Source;
  /** The heading: the session on now, or the stream name when nothing is on. */
  heading: string;
  /** False when the heading already shows the stream name (no session on air). */
  headingIsSession: boolean;
  streamLoaded: boolean;
  controlsVisible: boolean;
  isFullscreen: boolean;
  setSelected: (src: string) => void;
  setStreamLoaded: (loaded: boolean) => void;
  setIsFullscreen: (open: boolean) => void;
  handleIframeLoad: () => void;
  toggleFullscreen: () => void;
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
  sources,
  iframeSrc,
  currentSource,
  heading,
  headingIsSession,
  streamLoaded,
  controlsVisible,
  isFullscreen,
  setSelected,
  setStreamLoaded,
  setIsFullscreen,
  handleIframeLoad,
  toggleFullscreen,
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

  const sourceOptions = sources.map((source) => ({
    value: source.src,
    label: source.label,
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
          <p className="label-line" data-reveal>
            Live stream{demo && " · Demo"}
          </p>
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
        <div className="page-container stream-player" data-reveal="fade">
          {demo === "sample" ? (
            <video
              key={iframeSrc}
              className="absolute inset-0 w-full h-full object-contain"
              src={iframeSrc ?? undefined}
              autoPlay
              controls
              playsInline
              onLoadStart={() => setStreamLoaded(false)}
              onCanPlay={handleIframeLoad}
            />
          ) : (
            <iframe
              key={iframeSrc}
              src={iframeSrc ?? undefined}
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

          {/* Controls overlay */}
          <div
            className={`player-controls absolute bottom-0 left-0 right-0 z-20 transition-opacity duration-300 px-4 pb-4 ${
              controlsVisible ? "opacity-100" : "opacity-0 pointer-events-none"
            }`}
          >
            <div className="flex items-center justify-end">
              <Button
                variant="ghost"
                size="icon"
                onClick={toggleFullscreen}
                aria-label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
                className={controlsVisible ? "opacity-100" : "opacity-0 pointer-events-none"}
              >
                {isFullscreen ? (
                  <Minimize2 className="w-5 h-5" />
                ) : (
                  <Maximize2 className="w-5 h-5" />
                )}
              </Button>
            </div>
          </div>

          {/* Fullscreen overlay */}
          {isFullscreen && (
            <div
              className="player-popup fixed inset-0 z-50 bg-player"
              onClick={() => setIsFullscreen(false)}
            >
              <div className="absolute top-4 right-4 z-60">
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setIsFullscreen(false)}
                  aria-label="Exit fullscreen"
                >
                  <X className="w-6 h-6 text-player-text" />
                </Button>
              </div>
              <div className="absolute inset-0 flex items-center justify-center">
                {demo === "sample" ? (
                  <video
                    key={`${iframeSrc}-fs`}
                    className="max-h-[90vh] max-w-[90vw] object-contain"
                    src={iframeSrc ?? undefined}
                    autoPlay
                    controls
                    playsInline
                  />
                ) : (
                  <iframe
                    key={`${iframeSrc}-fs`}
                    src={iframeSrc ?? undefined}
                    title={currentSource?.label ?? "Live stream"}
                    className="max-h-[90vh] max-w-[90vw] border-0 bg-player"
                    allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
                    allowFullScreen
                    referrerPolicy="no-referrer-when-downgrade"
                  />
                )}
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
