import type { Kpis } from "@/lib/sim";
import { fmt } from "./format";

export function KpiCards({ k, scale }: { k: Kpis; scale: string }) {
  const cards = [
    {
      label: "Monthly bill saved",
      value: `KES ${fmt(k.monthlySavedKes)}`,
      sub: `${fmt(k.savedPct, 1)}% vs a 24/7 thermostat, from the simulated tariff and temperature-dependent COP`,
    },
    {
      label: "Evening load shed, 6–10 PM",
      value: `${fmt(k.eveningKwShed, 1)} kW`,
      sub: "Average load removed across all four peak hours",
    },
    {
      label: "Cold banked overnight",
      value: `${fmt(k.nightThermalKwh, 1)} kWh thermal`,
      sub: "Cold stored at 05:55 vs baseline. This is thermal, not electrical, kWh",
    },
    {
      label: "AI safety and ride-through",
      value: k.safe ? `${fmt(k.rideThroughHours, 1)} hours` : "SAFETY BREACH",
      sub: `${k.safe ? "AI stayed safe" : "Do not dispatch"}; fixed timer ${k.fixedTimerBreached ? "breached" : "stayed safe"}. Ride-through at 18:00${scale === "Aggregated across 60 rooms" ? " (fleet minimum)" : ""}`,
      bad: !k.safe,
    },
  ];
  return (
    <section aria-label="Key results">
      <dl className="grid grid-cols-1 divide-y divide-border rounded-md border border-border bg-card sm:grid-cols-2 sm:divide-y-0 xl:grid-cols-4 xl:divide-x">
        {cards.map((c) => (
          <div key={c.label} className="p-5 sm:border-b sm:border-border xl:border-b-0">
            <dt className="text-sm text-muted-foreground">{c.label}</dt>
            <dd
              className={`mt-2 font-display text-3xl font-medium tracking-tight ${c.bad ? "text-destructive" : "text-foreground"}`}
            >
              {c.value}
            </dd>
            <p className="mt-2 text-sm leading-snug text-muted-foreground">{c.sub}</p>
          </div>
        ))}
      </dl>
      <p className="mt-2 text-xs text-muted-foreground">{scale}</p>
    </section>
  );
}
