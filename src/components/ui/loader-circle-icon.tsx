import { cn } from "@/lib/utils";
import type { Variants } from "motion/react";
import {
  LazyMotion,
  domMin,
  m,
  useAnimation,
  useReducedMotion,
} from "motion/react";
import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type HTMLAttributes,
} from "react";

export interface LoaderCircleIconHandle {
  startAnimation: () => void;
  stopAnimation: () => void;
}

interface LoaderCircleIconProps extends Omit<
  HTMLAttributes<HTMLDivElement>,
  | "color"
  | "onDrag"
  | "onDragStart"
  | "onDragEnd"
  | "onAnimationStart"
  | "onAnimationEnd"
  | "onAnimationIteration"
> {
  size?: number;
  duration?: number;
  isAnimated?: boolean;
  color?: string;
}

const LoaderCircleIcon = forwardRef<LoaderCircleIconHandle, LoaderCircleIconProps>(
  (
    {
      onMouseEnter,
      onMouseLeave,
      className,
      size = 24,
      duration = 1,
      isAnimated = true,
      color,
      ...props
    },
    ref,
  ) => {
    const controls = useAnimation();
    const reduced = useReducedMotion();
    const isControlled = useRef(false);

    useImperativeHandle(ref, () => {
      isControlled.current = true;
      return {
        startAnimation: () =>
          reduced ? controls.start("normal") : controls.start("animate"),
        stopAnimation: () => controls.start("normal"),
      };
    });

    const handleEnter = useCallback(
      (e?: React.MouseEvent<HTMLDivElement>) => {
        if (!isAnimated || reduced) return;
        if (!isControlled.current) controls.start("animate");
        else onMouseEnter?.(e as React.MouseEvent<HTMLDivElement>);
      },
      [controls, reduced, isAnimated, onMouseEnter],
    );

    const handleLeave = useCallback(
      (e?: React.MouseEvent<HTMLDivElement>) => {
        if (!isControlled.current) controls.start("normal");
        else onMouseLeave?.(e as React.MouseEvent<HTMLDivElement>);
      },
      [controls, onMouseLeave],
    );

    // A loader must keep turning while it is on screen, so the spin loops.
    const spinVariants: Variants = {
      normal: { rotate: 0, transition: { duration: 0 } },
      animate: {
        rotate: [0, 360],
        transition: {
          duration: 0.9 * duration,
          ease: "linear",
          repeat: Infinity,
        },
      },
    };

    return (
      <LazyMotion features={domMin} strict>
        <m.div
          className={cn("inline-flex items-center justify-center", className)}
          onMouseEnter={handleEnter}
          onMouseLeave={handleLeave}
          {...props}
          style={{ color, ...props.style }}
        >
          <m.svg
            xmlns="http://www.w3.org/2000/svg"
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            animate={controls}
            initial="normal"
          >
            <m.path
              d="M21 12a9 9 0 1 1-6.219-8.56"
              variants={spinVariants}
              style={{ transformBox: "view-box", originX: "12px", originY: "12px" }}
            />
          </m.svg>
        </m.div>
      </LazyMotion>
    );
  },
);

LoaderCircleIcon.displayName = "LoaderCircleIcon";

/**
 * The loader in its normal role: spinning from the moment it mounts (the icon
 * alone only spins on hover unless a ref tells it to start).
 */
export function LoadingSpinner({
  size = 16,
  className,
  reveal = true,
}: {
  size?: number;
  className?: string;
  /**
   * Whether the spinner is its own reveal leaf. Inside a container that is
   * itself a reveal leaf (the player wrapper) it must not be one: a descendant
   * `[data-reveal]` would turn the container into a "wrapper" the engine shows
   * at once, and the player would cut in instead of fading with the page.
   */
  reveal?: boolean;
}) {
  const icon = useRef<LoaderCircleIconHandle>(null);
  const [mounted, setMounted] = useState(false);

  // Client only: the motion attributes it renders would otherwise differ from
  // the server HTML and trip a hydration mismatch on pages that load in SSR.
  useEffect(() => setMounted(true), []);
  useEffect(() => {
    if (mounted) icon.current?.startAnimation();
  }, [mounted]);

  if (!mounted) return null;

  // No text at all: the label lives on the aria attribute. The leaf hooks into
  // the reveal engine, so a loader fades in like every other piece of content.
  return (
    <span
      className={cn("inline-flex items-center justify-center", className)}
      role="status"
      aria-label="Loading"
      data-reveal={reveal ? "" : undefined}
    >
      <LoaderCircleIcon ref={icon} size={size} aria-hidden="true" />
    </span>
  );
}

export { LoaderCircleIcon };
