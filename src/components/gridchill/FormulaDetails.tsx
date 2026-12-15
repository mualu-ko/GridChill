import type { TimelineImpact } from "@/lib/energy-impact";
import { fmt } from "./format";

export function FormulaDetails({
  accounting,
  utility = false,
}: {
  accounting: TimelineImpact;
  utility?: boolean;
}) {
  const a = accounting;
  return (
    <details className="rounded-md border border-border bg-card p-4 text-xs text-muted-foreground">
      <summary className="cursor-pointer font-medium text-foreground">
        Formula Verified · view equations & daily inputs
      </summary>
      <p className="mt-3">
        Arithmetic verified against the chart timeline; not validation of real-world savings. Hourly
        kWh = sum of 12 five-minute kW samples ÷ 12. All calculations use unrounded totals before
        display rounding.
      </p>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full text-left">
          <caption className="mb-2 text-left">
            Same grouped rooms as this chart · daily electrical energy
          </caption>
          <thead>
            <tr>
              <th className="p-1">Window</th>
              <th className="p-1">Baseline</th>
              <th className="p-1">GridChill</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="p-1">18:00–22:00</td>
              <td>{fmt(a.baseline.peakKwh, 3)} kWh</td>
              <td>{fmt(a.gridchill.peakKwh, 3)} kWh</td>
            </tr>
            <tr>
              <td className="p-1">22:00–06:00</td>
              <td>{fmt(a.baseline.offPeakKwh, 3)} kWh</td>
              <td>{fmt(a.gridchill.offPeakKwh, 3)} kWh</td>
            </tr>
            <tr>
              <td className="p-1">All 24 hours</td>
              <td>{fmt(a.baseline.totalKwh, 3)} kWh</td>
              <td>{fmt(a.gridchill.totalKwh, 3)} kWh</td>
            </tr>
            <tr>
              <td className="p-1">Daily customer charges</td>
              <td>KES {fmt(a.baseline.costKes, 3)}</td>
              <td>KES {fmt(a.gridchill.costKes, 3)}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p className="mt-3">
        Monthly Operator Savings = 30 × (Baseline Daily Cost − GridChill Daily Cost). Savings % =
        (Baseline Daily Cost − GridChill Daily Cost) / Baseline Daily Cost × 100 (0 when baseline
        cost is 0). Evening Demand Shifted = (baselinePeakKwh − gridchillPeakKwh) / 4 hours.
        WhatsApp daily savings = monthly savings / 30.
      </p>
      {utility && (
        <p className="mt-3">
          Peak kWh Relieved = baselinePeakKwh − gridchillPeakKwh. Night Geothermal kWh Absorbed =
          max(0, gridchillOffPeakKwh − baselineOffPeakKwh). Avoided Thermal Margin = 30 × Peak kWh
          Relieved × (38 − 21). New Night Sales = 30 × Night Geothermal kWh Absorbed × 10.5. Net
          Utility Value = Avoided Thermal Margin + New Night Sales. Negative peak relief remains a
          negative margin impact.
        </p>
      )}
    </details>
  );
}
