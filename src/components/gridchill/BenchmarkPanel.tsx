import type { CommodityId, HubPreset, aggregateHub } from "@/lib/sim";
import {
  compareBenchmark,
  hubBenchmarkReference,
  type BenchmarkStatus,
} from "@/lib/benchmark-comparison";
import { fmt } from "./format";

const statusColor: Record<BenchmarkStatus, string> = {
  "Below range": "text-warning",
  "In range": "text-primary",
  "Above range": "text-destructive",
  "Not comparable": "text-muted-foreground",
  "No reference": "text-muted-foreground",
};

export function BenchmarkPanel({
  preset,
  commodity,
  hub,
  stress,
}: {
  preset: HubPreset | undefined;
  commodity: CommodityId;
  hub: ReturnType<typeof aggregateHub>;
  stress: boolean;
}) {
  const reference = hubBenchmarkReference(preset, commodity, hub.roomCount);
  const rows = [
    {
      label: "Monthly compressor energy",
      baseline: hub.energy.baselineMonthlyKwh,
      ai: hub.energy.gridchillMonthlyKwh,
      range: reference.energyRange,
      unit: "kWh/month",
    },
    {
      label: "Peak compressor electrical power",
      baseline: Math.max(0, ...hub.baseline),
      ai: Math.max(0, ...hub.ai),
      range: reference.peakRange,
      unit: "kW",
    },
  ];
  return (
    <section
      className="rounded-md border border-border bg-card p-4"
      aria-label="Research benchmark comparisons"
    >
      <h3 className="text-base font-semibold">Research benchmark comparisons</h3>
      <p className="mt-2 text-sm text-muted-foreground">
        Grouped hub totals. Status compares the baseline against supplied research, not measured
        site data.
      </p>
      {!preset && (
        <p className="mt-3 text-sm">
          Choose a Facility size preset to see its reference. Custom room counts have no assigned
          research range.
        </p>
      )}
      {preset && (
        <p className="mt-3 text-sm">
          Reference: {preset.label} · {reference.roomScope}.
        </p>
      )}
      {preset && !reference.comparable && (
        <p className="mt-2 text-sm text-warning">
          Not comparable: the selected commodity or room count differs from this reference. Its
          range is not scaled to fit your selection.
        </p>
      )}
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        {rows.map((row) => {
          const status = compareBenchmark(row.baseline, row.range, reference.comparable);
          return (
            <div
              key={row.label}
              className="min-w-0 rounded-sm border border-border p-3"
              aria-label={row.label}
            >
              <h4 className="text-sm font-semibold">{row.label}</h4>
              <dl className="mt-3 space-y-2 text-sm">
                <div>
                  <dt className="text-muted-foreground">Modelled baseline</dt>
                  <dd className="font-mono">
                    {fmt(row.baseline, 1)} {row.unit}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Modelled GridChill</dt>
                  <dd className="font-mono">
                    {fmt(row.ai, 1)} {row.unit}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Research reference</dt>
                  <dd>
                    {row.range
                      ? `${fmt(row.range[0])}${row.range[0] === row.range[1] ? " (single reported value)" : `–${fmt(row.range[1])}`} ${row.unit}`
                      : "Not supplied for this selection"}
                  </dd>
                </div>
              </dl>
              <p className={`mt-3 text-sm font-semibold ${statusColor[status]}`}>
                Baseline: {status}
              </p>
            </div>
          );
        })}
      </div>
      {reference.peakRange && (
        <p className="mt-3 text-xs text-muted-foreground">
          100–250 kW is the packhouse range quoted in your handoff, not independently verified. All
          model rooms share a schedule; no load diversity or staggered restart is modelled.
        </p>
      )}
      {stress && (
        <p className="mt-3 text-sm text-warning">
          Stress test active: these stressed results are shown against the same research reference,
          not a stress-adjusted range.
        </p>
      )}
      <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
        Presets are already size-scaled toward research: “In range” is not validation.
        Compressor-only monthly energy; peak is the highest 5-minute sample that day, not metered
        demand. Research may include other loads.
      </p>
    </section>
  );
}
