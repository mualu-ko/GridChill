import { Banknote, Zap, Moon, ShieldCheck } from "lucide-react";
import type { Kpis } from "@/lib/sim";
import { fmt } from "./format";

export function KpiCards({ k, scale }: { k: Kpis; scale: string }) {
  const cards = [
    { icon: Banknote, label: "Monthly Bill Saved", value: `KES ${fmt(k.monthlySavedKes)}`, sub: `${fmt(k.savedPct, 1)}% vs 24/7 thermostat · simulated tariff + temperature-dependent COP` },
    { icon: Zap, label: "Evening kW Shed (6–10 PM)", value: `${fmt(k.eveningKwShed, 1)} kW`, sub: "Average load removed across all 4 peak hours" },
    { icon: Moon, label: "Cold Banked Overnight", value: `${fmt(k.nightThermalKwh, 1)} kWh thermal`, sub: "Cold stored at 05:55 vs baseline — not electrical kWh" },
    { icon: ShieldCheck, label: "AI Safety & Ride-Through", value: k.safe ? `${fmt(k.rideThroughHours, 1)} hours` : "SAFETY BREACH", sub: `${k.safe ? "AI stayed safe" : "Do not dispatch"} · fixed timer ${k.fixedTimerBreached ? "breached" : "stayed safe"}. Ride-through at 18:00${scale === "Aggregated across 60 rooms" ? " (fleet minimum)" : ""}` },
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
