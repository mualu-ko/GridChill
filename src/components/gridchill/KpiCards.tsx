import type { Kpis } from "@/lib/sim";
import { fmt } from "./format";

export function KpiCards({ k, scale }: { k: Kpis; scale: string }) {
  const supporting = [
    { label: "Evening demand shifted", value: `${fmt(k.eveningKwShed, 1)} kW`, detail: "Average load removed across 18:00–22:00" },
    { label: "Thermal energy banked", value: `${fmt(k.nightThermalKwh, 1)} kWhₜₕ`, detail: "Stored cooling at 05:55 versus baseline; not electrical energy" },
    { label: "Ride-through at 18:00", value: `${fmt(k.rideThroughHours, 1)} h`, detail: k.safe ? "AI strategy stayed within the modelled safe band" : "Safety breach: do not dispatch this scenario" },
  ];

  return (
    <section className="gc-kpi-section" aria-label="Modelled energy results">
      <div className="gc-lead-kpi">
        <div>
          <p className="gc-overline">ESTIMATED MONTHLY BILL IMPACT</p>
          <p className="gc-lead-value">KES {fmt(k.monthlySavedKes)}</p>
          <p className="gc-lead-context">{fmt(k.savedPct, 1)}% versus a 24/7 thermostat, using the simulated tariff and temperature-dependent COP. A positive value indicates a lower modelled bill.</p>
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
      <p className="gc-comparison-note">Fixed-timer comparison: {k.fixedTimerBreached ? "temperature limit breached" : "remained inside the modelled safe band"}. All savings and performance values are simulated, not measured customer results.</p>
    </section>
  );
}
