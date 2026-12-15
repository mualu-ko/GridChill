import { createFileRoute } from "@tanstack/react-router";
import { Dashboard } from "@/components/gridchill/Dashboard";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "GridChill AI — Cold-room Virtual Power Plant for Kenya" },
      {
        name: "description",
        content:
          "Turn Kenyan cold rooms into a thermal battery: pre-cool on night geothermal, shed the 7 PM peak, never breach the safe band.",
      },
      { property: "og:title", content: "GridChill AI — Cold-room VPP" },
      {
        property: "og:description",
        content: "AI thermal-battery control for Kenyan commercial cold rooms.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Dashboard,
});
