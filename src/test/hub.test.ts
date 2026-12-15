import { describe, expect, it } from "vitest";
import { aggregateHub, fallbackWeather, HUB_PRESETS, simulateDashboard } from "@/lib/sim";

describe("Whole cold hub reporting", () => {
  const room = simulateDashboard("cut_roses", fallbackWeather(-1), false);
  it.each([1, 6, 8, 10])("sums energy, costs and demand for %s identical rooms", (count) => {
    const hub = aggregateHub(room, count);
    expect(hub.kpis.monthlySavedKes).toBeCloseTo(room.kpis.monthlySavedKes * count, 6);
    expect(hub.energy.baselineMonthlyKwh).toBeCloseTo(room.base.kwh * count * 30, 6);
    expect(hub.energy.gridchillMonthlyKes).toBeCloseTo(room.ai.cost * count * 30, 6);
    expect(hub.kpis.eveningKwShed).toBeCloseTo(room.kpis.eveningKwShed * count, 8);
    expect(hub.kpis.nightThermalKwh).toBe(room.kpis.nightThermalKwh * count);
    expect(hub.baseline).toEqual(room.base.kw.map((kw) => kw * count));
    expect(hub.naive).toEqual(room.timer.kw.map((kw) => kw * count));
    expect(hub.ai).toEqual(room.ai.kw.map((kw) => kw * count));
  });
  it("does not multiply savings percentage, temperature safety or ride-through", () => {
    const hub = aggregateHub(room, 10);
    expect(hub.kpis.savedPct).toBeCloseTo(room.kpis.savedPct, 8);
    expect(hub.kpis.rideThroughHours).toBe(room.kpis.rideThroughHours);
    expect(hub.kpis.safe).toBe(room.kpis.safe);
    const stressed = simulateDashboard("cut_roses", fallbackWeather(-1), true);
    expect(aggregateHub(stressed, 6).kpis.fixedTimerBreached).toBe(
      stressed.kpis.fixedTimerBreached,
    );
  });
  it.each([0, -1, 1.5, NaN, Infinity])("rejects invalid room count %s", (count) => {
    expect(() => aggregateHub(room, count)).toThrow("Room count must be a positive whole number");
  });
  it("scales energy, cost and demand by rooms × size factor but never percentages", () => {
    const hub = aggregateHub(room, 8, 12.5);
    expect(hub.energy.baselineMonthlyKwh).toBeCloseTo(room.base.kwh * 100 * 30, 6);
    expect(hub.kpis.monthlySavedKes).toBeCloseTo(room.kpis.monthlySavedKes * 100, 6);
    expect(hub.kpis.savedPct).toBeCloseTo(room.kpis.savedPct, 8);
    expect(hub.kpis.rideThroughHours).toBe(room.kpis.rideThroughHours);
  });
  it.each([0, -2, NaN, Infinity])("rejects invalid size factor %s", (f) => {
    expect(() => aggregateHub(room, 1, f)).toThrow("Room size factor must be a positive number");
  });
  it("presets land inside their published benchmark range on the normal synthetic day", () => {
    for (const p of HUB_PRESETS) {
      const r = simulateDashboard(p.commodity, fallbackWeather(-1), false);
      const kwh = aggregateHub(r, p.rooms, p.sizeFactor).energy.baselineMonthlyKwh;
      expect(kwh).toBeGreaterThanOrEqual(p.benchmarkKwh[0] * 0.97);
      expect(kwh).toBeLessThanOrEqual(p.benchmarkKwh[1] * 1.03);
    }
  });
});
