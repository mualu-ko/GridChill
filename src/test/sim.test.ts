import { describe, expect, it } from "vitest";
import { COMMODITIES, fallbackWeather, simulateDashboard, simulateFleet, STEPS } from "@/lib/sim";
import { simulate, TARIFF } from "@/lib/gridchill/simulator";
import { stepLabel } from "@/components/gridchill/format";
import { integratePower, timelineImpact } from "@/lib/energy-impact";

const weather = fallbackWeather(-1);
const ids = {
  frozen_meat: "frozenMeat",
  cut_roses: "cutRoses",
  hass_avocado: "hassAvocados",
} as const;

describe("Exact thermal engine dashboard adapter", () => {
  it.each(Object.keys(ids) as (keyof typeof ids)[])(
    "preserves exact engine outputs for %s in both stress states",
    (id) => {
      for (const stress of [false, true]) {
        const expected = simulate({
          commodity: ids[id],
          ambientHourlyC: weather.temp,
          stressTest: stress,
        });
        const actual = simulateDashboard(id, weather, stress);
        expect(actual.result).toEqual(expected);
        expect(actual.result.flexibilityScore).toBe(expected.flexibilityScore);
        expect(actual.base.temp).toEqual(expected.modes.baseline.tempTraceC);
        expect(actual.timer.kw).toEqual(expected.modes.fixedTimer.powerTraceKw);
        expect(actual.ai.temp).toEqual(expected.modes.gridchill.tempTraceC);
        const accounting = timelineImpact(
          expected.modes.baseline.powerTraceKw,
          expected.modes.gridchill.powerTraceKw,
        );
        expect(actual.ai.cost).toBe(integratePower(expected.modes.gridchill.powerTraceKw).costKes);
        expect(actual.kpis.monthlySavedKes).toBe(accounting.monthlySavingsKes);
        expect(actual.kpis.savedPct).toBe(accounting.savingsPct);
        expect(actual.kpis.eveningKwShed).toBe(accounting.eveningKwShifted);
        expect(actual.kpis.nightThermalKwh).toBe(expected.nightGeothermalKwhAbsorbed);
        expect(actual.kpis.rideThroughHours).toBe(expected.rideThroughHours);
        expect(actual.kpis.safe).toBe(expected.gridchillSafe);
        expect(actual.kpis.fixedTimerBreached).toBe(expected.fixedTimerBreached);
        expect(actual.ai.breach).toBe(false);
        if (stress) expect(actual.timer.breach).toBe(true);
      }
    },
  );
  it("keeps 5-minute chart steps aligned with every engine trace", () => {
    expect(STEPS).toBe(288);
    expect(stepLabel(0)).toBe("00:00");
    expect(stepLabel(1)).toBe("00:05");
    expect(stepLabel(72)).toBe("06:00");
    expect(stepLabel(216)).toBe("18:00");
    expect(stepLabel(287)).toBe("23:55");
  });
  it.each([false, true])("aggregates exactly 20 rooms per commodity (stress=%s)", (stress) => {
    const rooms = (Object.keys(COMMODITIES) as (keyof typeof ids)[]).map((id) =>
      simulateDashboard(id, weather, stress),
    );
    const fleet = simulateFleet(weather, stress);
    for (let i = 0; i < STEPS; i++) {
      expect(fleet.baseline[i]).toBe(rooms.reduce((sum, r) => sum + (r.base.kw[i] ?? 0) * 20, 0));
      expect(fleet.naive[i]).toBe(rooms.reduce((sum, r) => sum + (r.timer.kw[i] ?? 0) * 20, 0));
      expect(fleet.ai[i]).toBe(rooms.reduce((sum, r) => sum + (r.ai.kw[i] ?? 0) * 20, 0));
    }
    const baseCost = rooms.reduce((sum, r) => sum + r.base.cost * 20, 0);
    const aiCost = rooms.reduce((sum, r) => sum + r.ai.cost * 20, 0);
    expect(fleet.kpis.monthlySavedKes).toBeCloseTo((baseCost - aiCost) * 30, 6);
    expect(fleet.kpis.savedPct).toBeCloseTo(((baseCost - aiCost) / baseCost) * 100, 8);
    expect(fleet.kpis.nightThermalKwh).toBe(
      rooms.reduce((sum, r) => sum + r.result.nightGeothermalKwhAbsorbed * 20, 0),
    );
    expect(fleet.kpis.rideThroughHours).toBe(
      Math.min(...rooms.map((r) => r.result.rideThroughHours)),
    );
    expect(fleet.breaches).toBe(0);
  });
  it("retains the user's tariff rates", () => {
    expect(TARIFF.offPeak).toBe(10.5);
    expect(TARIFF.standard).toBe(21);
  });
});
