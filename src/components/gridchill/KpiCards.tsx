import type { Kpis } from "@/lib/sim";
import type { EnergyImpact } from "@/lib/energy-impact";
import { fmt } from "./format";

export function KpiCards({
  k,
  scale,
  energy,
  scope,
}: {
  k: Kpis;
  scale: string;
  energy: EnergyImpact;
  scope?: string;
}) {
  const supporting = [
    {
      label: "Evening demand shifted",
      value: `${fmt(k.eveningKwShed, 1)} kW`,
      detail: "Daily average reduction, 18:00–22:00 · grouped rooms",
    },
    {
      label: "Thermal energy banked",
      value: `${fmt(k.nightThermalKwh, 1)} kWhₜₕ`,
      detail: "Cooling stored at 05:55 each model day · grouped rooms, not electricity",
    },
    {
      label: "Ride-through at 18:00",
      value: `${fmt(k.rideThroughHours, 1)} h`,
      detail: k.safe
        ? "Time a room can stay safe without cooling at 18:00; not a monthly total"
        : "Safety breach: do not dispatch this scenario",
    },
  ];

  return (
    <section className="gc-kpi-section" aria-label="Modelled energy results">
      <div className="gc-lead-kpi">
        <div>
          {scope && <p className="mb-2 text-sm font-semibold text-primary">{scope}</p>}
          <p className="gc-overline">MODELLED COMPRESSOR ENERGY-CHARGE REDUCTION</p>
          <p className="gc-lead-value">
            KES {fmt(k.monthlySavedKes)}
            <span className="text-base font-normal"> / month</span>
          </p>
          <p className="gc-lead-context">
            {fmt(k.savedPct, 1)}% lower modelled charges versus 24/7 thermostat cycling. One model
            day × 30; not a real bill or yearly saving.
          </p>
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
        <h3 className="text-sm font-semibold">Monthly basis · same grouped rooms</h3>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          <div>
            <p className="text-sm font-medium">Baseline · 30 repeated model days</p>
            <p className="font-mono text-sm">
              {fmt(energy.baselineMonthlyKwh)} kWh · KES {fmt(energy.baselineMonthlyKes)}
            </p>
          </div>
          <div>
            <p className="text-sm font-medium">GridChill · 30 repeated model days</p>
            <p className="font-mono text-sm">
              {fmt(energy.gridchillMonthlyKwh)} kWh · KES {fmt(energy.gridchillMonthlyKes)}
            </p>
          </div>
        </div>
        <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
          Compressors only: excludes fans, lighting, electric defrost, taxes and demand charges.
          Normal door traffic and incoming-product cooling are not separately modelled.
        </p>
        <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
          Demo rates: KES 10.5/kWh at 22:00–06:00; KES 21 otherwise. Daily model energy charges ×
          30, not your verified tariff.
        </p>
        <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
          Research context only; no meter readings or customer bills validate these estimates. One
          repeated weather day cannot represent a real month's operations.
        </p>
      </div>
      <p className="gc-comparison-note">
        Fixed-timer comparison:{" "}
        {k.fixedTimerBreached
          ? "temperature limit breached"
          : "remained inside the modelled safe band"}
        . All savings and performance values are simulated, not measured customer results.
      </p>
    </section>
  );
}
