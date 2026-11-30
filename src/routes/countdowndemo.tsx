import { createFileRoute } from "@tanstack/react-router";
import CountdownToLive from "@/components/CountdownToLive";

export const Route = createFileRoute("/countdowndemo")({
  head: () => ({
    meta: [
      { title: "Countdown demo" },
      {
        name: "description",
        content: "The home countdown, then the real Live page when the session starts.",
      },
      { property: "og:title", content: "F1Box — Countdown demo" },
      { property: "og:type", content: "website" },
    ],
    links: [{ rel: "canonical", href: "https://www.f1box.org/countdowndemo" }],
  }),
  component: CountdownToLive,
});
