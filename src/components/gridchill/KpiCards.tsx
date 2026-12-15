import type { Kpis } from "@/lib/sim";
import type { EnergyImpact } from "@/lib/energy-impact";
import { fmt } from "./format";

export function KpiCards({ k, scale, energy, scope }: { k: Kpis; scale: string; energy: EnergyImpact; scope?: string }) {
  const supporting = [
    { label: "Evening demand shifted", value: `${fmt(k.eveningKwShed, 1)} kW`, detail: "Average load removed across 18:00–22:00" },
    { label: "Thermal energy banked", value: `${fmt(k.nightThermalKwh, 1)} kWhₜₕ`, detail: "Stored cooling at 05:55 versus baseline; not electrical energy" },
    { label: "Ride-through at 18:00", value: `${fmt(k.rideThroughHours, 1)} h`, detail: k.safe ? "AI strategy stayed within the modelled safe band" : "Safety breach: do not dispatch this scenario" },
  ];

  return (
    <section className="gc-kpi-section" aria-label="Modelled energy results">
      <div className="gc-lead-kpi">
        <div>
          {scope && <p className="mb-2 text-sm font-semibold text-primary">{scope}</p>}
          <p className="gc-overline">MODELLED COMPRESSOR ENERGY-CHARGE REDUCTION</p>
          <p className="gc-lead-value">KES {fmt(k.monthlySavedKes)}</p>
          <p className="gc-lead-context">{fmt(k.savedPct, 1)}% versus a thermostat available 24/7—not a compressor running continuously. This is a 30-day extrapolation, not a predicted customer bill.</p>
        </div>
        <span className="gc-estimate-label">MODEL ESTIMATE</span>
      </div>
      <dl className="gc-supporting-kpis">
        {supporting.map((item) => (
          <div className="gc-supporting-kpi" key={item.label}>
            <dt>{item.label}</dt>
            <dd>{item.value}</dd>
            <p>{item.detail}</p>
          </div>
        ))}
      </dl>
      <p className="gc-kpi-scale">{scale}</p>
      <div className="col-span-full border-t border-border p-4" aria-label="Energy estimate basis">
        <h3 className="text-sm font-semibold">What this estimate includes</h3>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          <div><p className="text-sm font-medium">Baseline · 30 repeated model days</p><p className="font-mono text-sm">{fmt(energy.baselineMonthlyKwh)} kWh · KES {fmt(energy.baselineMonthlyKes)}</p></div>
          <div><p className="text-sm font-medium">GridChill · 30 repeated model days</p><p className="font-mono text-sm">{fmt(energy.gridchillMonthlyKwh)} kWh · KES {fmt(energy.gridchillMonthlyKes)}</p></div>
        </div>
        <p className="mt-3 text-xs leading-relaxed text-muted-foreground">Only compressor electricity is modelled. Fans, lighting, electric defrost, other site loads, demand charges, taxes and bill levies are not included. Normal-operation door infiltration and incoming-product pull-down are not separately modelled; extra door heat is added only in the stress test.</p>
        <p className="mt-2 text-xs leading-relaxed text-muted-foreground">Calculation: each 5-minute compressor kWh × the assumed time-of-use rate, summed for the reported simulated day × 30. Assumed rates: KES 10.5/kWh at 22:00–06:00; KES 21 otherwise. These are demo assumptions, not a verified tariff for your account.</p>
        <p className="mt-2 text-xs leading-relaxed text-muted-foreground">Evidence status: research benchmarks only; no customer bills or refrigeration meter readings. Room area and volume are unspecified. The model is not calibrated to a particular cold hub, and repeating one weather day does not capture a real month's operations.</p>
      </div>
      <p className="gc-comparison-note">Fixed-timer comparison: {k.fixedTimerBreached ? "temperature limit breached" : "remained inside the modelled safe band"}. All savings and performance values are simulated, not measured customer results.</p>
    </section>
  );
}
