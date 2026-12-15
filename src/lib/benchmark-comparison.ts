import type { CommodityId, HubPreset } from "./sim";

export type BenchmarkStatus = "Below range" | "In range" | "Above range" | "Not comparable" | "No reference";

/** Compare unrounded model output; reference boundaries are inclusive. */
export function compareBenchmark(value: number, range: readonly [number, number] | null, comparable = true): BenchmarkStatus {
  if (!range) return "No reference";
  if (!comparable || !Number.isFinite(value)) return "Not comparable";
  return value < range[0] ? "Below range" : value > range[1] ? "Above range" : "In range";
}

/** The handoff supplies peak electrical power only for the 6–10-room packhouse. */
export function hubBenchmarkReference(preset: HubPreset | undefined, commodity: CommodityId, rooms: number) {
  const packhouse = preset?.id === "preset-6";
  const comparable = !!preset && preset.commodity === commodity &&
    (packhouse ? rooms >= 6 && rooms <= 10 : rooms === preset.rooms);
  return {
    comparable,
    energyRange: preset?.benchmarkKwh ?? null,
    peakRange: packhouse ? [100, 250] as const : null,
    roomScope: packhouse ? "6–10 rooms" : preset ? `${preset.rooms} room${preset.rooms === 1 ? "" : "s"}` : "No selected reference",
  };
}