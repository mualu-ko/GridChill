import { describe, expect, it } from "vitest";
import { compareBenchmark, hubBenchmarkReference } from "@/lib/benchmark-comparison";
import { aggregateHub, fallbackWeather, HUB_PRESETS, simulateDashboard } from "@/lib/sim";

describe("Research benchmark comparisons", () => {
  it.each([[99, "Below range"], [100, "In range"], [175, "In range"], [250, "In range"], [251, "Above range"]] as const)("classifies %s against the supplied 100–250 kW range", (value, status) => {
    expect(compareBenchmark(value, [100, 250])).toBe(status);
  });
  it("does not invent missing ranges", () => {
    expect(compareBenchmark(460, null)).toBe("No reference");
    expect(hubBenchmarkReference(HUB_PRESETS[0], "cut_roses", 1).peakRange).toBeNull();
  });
  it("does not classify mismatched scopes or invalid values", () => {
    expect(compareBenchmark(175, [100, 250], false)).toBe("Not comparable");
    expect(compareBenchmark(NaN, [100, 250])).toBe("Not comparable");
    expect(hubBenchmarkReference(HUB_PRESETS[6], "frozen_meat", 8).comparable).toBe(false);
    expect(hubBenchmarkReference(HUB_PRESETS[0], "cut_roses", 10).comparable).toBe(false);
  });
  it.each([6, 8, 10])("uses the research's 6–10-room scope for %s rooms", rooms => {
    expect(hubBenchmarkReference(HUB_PRESETS[6], "cut_roses", rooms).comparable).toBe(true);
  });
  it.each([5, 11])("does not extrapolate the reference to %s rooms", rooms => {
    expect(hubBenchmarkReference(HUB_PRESETS[6], "cut_roses", rooms).comparable).toBe(false);
  });
  it("flags packhouse peak power without changing the model output", () => {
    const preset = HUB_PRESETS[6]!;
    const hub = aggregateHub(simulateDashboard(preset.commodity, fallbackWeather(-1), false), preset.rooms, preset.sizeFactor);
    const before = JSON.stringify(hub);
    const ref = hubBenchmarkReference(preset, preset.commodity, hub.roomCount);
    expect(compareBenchmark(hub.energy.baselineMonthlyKwh, ref.energyRange, ref.comparable)).toBe("In range");
    expect(compareBenchmark(Math.max(...hub.baseline), ref.peakRange, ref.comparable)).toBe("Above range");
    expect(JSON.stringify(hub)).toBe(before);
  });
});