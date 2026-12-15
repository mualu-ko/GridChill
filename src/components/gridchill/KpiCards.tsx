import { Banknote, Zap, Moon, Leaf } from "lucide-react";
import type { Kpis } from "@/lib/sim";
import { fmt } from "./format";

export function KpiCards({ k, scale }: { k: Kpis; scale: string }) {
  const cards = [
    { icon: Banknote, label: "Monthly Bill Saved", value: `KES ${fmt(k.monthlySavedKes)}`, sub: `${fmt(k.savedPct, 1)}% vs 24/7 thermostat · 50% off-peak shift + cooler night COP` },
    { icon: Zap, label: "Evening kW Shed (6–10 PM)", value: `${fmt(k.eveningKwShed, 1)} kW`, sub: "Average load removed across all 4 peak hours" },
    { icon: Moon, label: "Night Geothermal kWh Rescued", value: `${fmt(k.nightKwhRescued)} kWh/mo`, sub: "Extra off-peak energy banked as cold (10 PM–6 AM)" },
    { icon: Leaf, label: "CO₂ & Spoilage Avoided", value: `${fmt(k.co2KgAvoided)} kg CO₂`, sub: k.spoilageKgAvoided > 0 ? `+ ${fmt(k.spoilageKgAvoided)} kg produce saved vs fixed timer` : "Fixed timer stays safe today — no spoilage risk" },
  ];
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map((c) => (
        <div key={c.label} className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center gap-2 text-xs uppercase tracking-wide text-muted-foreground">
            <c.icon className="h-4 w-4 shrink-0 text-primary" />
            <span className="min-w-0">{c.label}</span>
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold text-foreground">{c.value}</div>
          <p className="mt-1 text-xs text-muted-foreground">{c.sub}</p>
          <p className="mt-2 text-[10px] uppercase tracking-wider text-muted-foreground/70">{scale}</p>
        </div>
      ))}
    </div>
  );
}
