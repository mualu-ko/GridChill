import type { Kpis } from "@/lib/sim";
import type { TimelineImpact } from "@/lib/energy-impact";
import { fmt } from "./format";
import { FormulaDetails } from "./FormulaDetails";

export function UtilityValue({ accounting, kpis }: { accounting: TimelineImpact; kpis: Kpis }) {
  const u = accounting.utility;
  return (
    <section aria-label="Utility value summary" className="space-y-4">
      <div className="gc-kpi-section">
        <div className="gc-lead-kpi">
          <div>
            <h3 className="gc-overline">
              UTILITY GRID & MARGIN IMPACT (60 AGGREGATED ROOMS · 30-DAY ESTIMATE)
            </h3>
            <p className="gc-lead-value">
              KES {fmt(u.netMonthlyKes)}
              <span className="text-base font-normal"> / month</span>
            </p>
            <p className="gc-lead-context">
              Net Utility Value Created (Avoided Peak HFO Margin + New Off-Peak Geothermal Sales)
            </p>
          </div>
          <span className="gc-estimate-label">SCENARIO ESTIMATE</span>
        </div>
        <dl className="gc-supporting-kpis">
          <div className="gc-supporting-kpi">
            <dt>Avoided Peak Thermal/HFO Dispatch (18:00–22:00)</dt>
            <dd>KES {fmt(u.avoidedThermalMonthlyKes)} / mo</dd>
            <p>Net margin at 38 − 21 = 17 KES per relieved kWh.</p>
          </div>
          <div className="gc-supporting-kpi">
            <dt>Monetized Curtailed Geothermal Sales (22:00–06:00)</dt>
            <dd>KES {fmt(u.geothermalMonthlyKes)} / mo</dd>
            <p>Additional night kWh × 10.5 KES; assumes otherwise-curtailed supply.</p>
          </div>
          <div className="gc-supporting-kpi">
            <dt>Deferred Utility Battery CapEx Equivalent</dt>
            <dd>Not estimated</dd>
            <p>Needs battery capacity, duration and installed-cost assumptions.</p>
          </div>
        </dl>
        <dl className="gc-supporting-kpis col-span-full border-t border-border">
          <div className="gc-supporting-kpi">
            <dt>Evening demand shifted</dt>
            <dd>{fmt(accounting.eveningKwShifted, 1)} kW</dd>
            <p>Daily average relief, 18:00–22:00 · 60 rooms.</p>
          </div>
          <div className="gc-supporting-kpi">
            <dt>Night geothermal electricity absorbed</dt>
            <dd>{fmt(u.nightGeothermalKwhAbsorbed, 2)} kWh / day</dd>
            <p>Additional electrical energy at 22:00–06:00; not thermal energy banked.</p>
          </div>
          <div className="gc-supporting-kpi">
            <dt>Thermal energy banked</dt>
            <dd>{fmt(kpis.nightThermalKwh, 1)} kWhₜₕ</dd>
            <p>
              Stored cooling at 05:55 · 60 rooms. Minimum room ride-through{" "}
              {fmt(kpis.rideThroughHours, 1)} h.
            </p>
          </div>
        </dl>
        <p className="gc-kpi-scale">
          Scenario only: assumes relieved peak load avoids thermal generation and extra night sales
          use otherwise-curtailed geothermal supply. No dispatch, steam-curtailment or utility-cost
          data validates this estimate; not a forecast of KPLC profit.
        </p>
      </div>
      <FormulaDetails accounting={accounting} utility />
    </section>
  );
}
