import { createFileRoute, redirect } from "@tanstack/react-router";
import { lazy, Suspense, useEffect, useState } from "react";

/**
 * Development-only preview of the moment a session goes live.
 *
 * The body is imported through a dev-guarded dynamic import: a production build
 * replaces `import.meta.env.DEV` with `false`, so the ternary's true branch (and
 * the import inside it) is dropped and no chunk for the demo is emitted. The
 * route itself stays registered but redirects home outside development, so a
 * production URL never renders the demo.
 */
const DemoBody = import.meta.env.DEV ? lazy(() => import("@/components/DemoCountdown")) : null;

export const Route = createFileRoute("/democountdown")({
  beforeLoad: () => {
    if (!import.meta.env.DEV) throw redirect({ to: "/" });
  },
  head: () => ({
    meta: [{ title: "Demo countdown" }, { name: "robots", content: "noindex" }],
  }),
  component: DemoCountdownRoute,
});

function DemoCountdownRoute() {
  // Client only: the countdown starts from "now + 3s", which must never be
  // rendered on the server (the client would hydrate with a different value).
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!DemoBody || !mounted) return null;
  return (
    <div className="min-h-screen bg-ground">
      <div className="page page--center">
        <Suspense fallback={null}>
          <DemoBody />
        </Suspense>
      </div>
      <p className="demo-mode-badge" aria-hidden="true">
        Demo mode
      </p>
    </div>
  );
}