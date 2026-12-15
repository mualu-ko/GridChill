import { createFileRoute } from "@tanstack/react-router";
import { Dashboard } from "@/components/gridchill/Dashboard";

export const Route = createFileRoute("/chat/$threadId")({
  head: () => ({
    meta: [
      { title: "GridChill guide — Understand your cold-room simulation" },
      {
        name: "description",
        content:
          "Ask simple questions about the current GridChill simulation in a temporary side conversation.",
      },
      { property: "og:title", content: "GridChill dashboard guide" },
      {
        property: "og:description",
        content: "Understand modelled cold-room energy, costs and daily graphs.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Dashboard,
});
