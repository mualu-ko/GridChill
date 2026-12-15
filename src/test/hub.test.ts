import { describe, expect, it } from "vitest";
import { aggregateHub, fallbackWeather, simulateDashboard } from "@/lib/sim";

describe("Whole cold hub reporting", () => {
  const room = simulateDashboard("cut_roses", fallbackWeather(-1), false);
  it.each([1, 6, 8, 10])("sums energy, costs and demand for %s identical rooms", count => {
    const hub = aggregateHub(room, count);
    expect(hub.kpis.monthlySavedKes).toBe(room.kpis.monthlySavedKes * count);
    expect(hub.energy.baselineMonthlyKwh).toBe(room.base.kwh * count * 30);
    expect(hub.energy.gridchillMonthlyKes).toBe(room.ai.cost * count * 30);
    expect(hub.kpis.eveningKwShed).toBe(room.kpis.eveningKwShed * count);
    expect(hub.kpis.nightThermalKwh).toBe(room.kpis.nightThermalKwh * count);
    expect(hub.baseline).toEqual(room.base.kw.map(kw => kw * count));
    expect(hub.naive).toEqual(room.timer.kw.map(kw => kw * count));
    expect(hub.ai).toEqual(room.ai.kw.map(kw => kw * count));
  });
  it("does not multiply savings percentage, temperature safety or ride-through", () => {
    const hub = aggregateHub(room, 10);
    expect(hub.kpis.savedPct).toBe(room.kpis.savedPct);
    expect(hub.kpis.rideThroughHours).toBe(room.kpis.rideThroughHours);
    expect(hub.kpis.safe).toBe(room.kpis.safe);
    const stressed = simulateDashboard("cut_roses", fallbackWeather(-1), true);
    expect(aggregateHub(stressed, 6).kpis.fixedTimerBreached).toBe(stressed.kpis.fixedTimerBreached);
  });
  it.each([0, -1, 1.5, NaN, Infinity])("rejects invalid room count %s", count => {
    expect(() => aggregateHub(room, count)).toThrow("Room count must be a positive whole number");
  });
});