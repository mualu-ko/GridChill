import { describe, expect, it } from "vitest";
import { integratePower, timelineImpact } from "@/lib/energy-impact";
const power = (day: number, peak: number, night: number) =>
  Array.from({ length: 288 }, (_, i) => {
    const h = i / 12;
    return h < 6 || h >= 22 ? night : h >= 18 ? peak : day;
  });

describe("Single power-timeline accounting", () => {
  const a = timelineImpact(power(10, 20, 5), power(10, 10, 10));
  it("integrates exact total, peak and night kWh at tariff boundaries", () => {
    expect(a.baseline.totalKwh).toBeCloseTo(240);
    expect(a.baseline.peakKwh).toBeCloseTo(80);
    expect(a.baseline.offPeakKwh).toBeCloseTo(40);
    expect(a.gridchill.totalKwh).toBeCloseTo(240);
    expect(a.gridchill.peakKwh).toBeCloseTo(40);
    expect(a.gridchill.offPeakKwh).toBeCloseTo(80);
    expect(a.baseline.costKes).toBeCloseTo(4620);
    expect(a.gridchill.costKes).toBeCloseTo(4200);
  });
  it("computes monthly operator savings, percentage and evening demand from those same samples", () => {
    expect(a.monthlySavingsKes).toBeCloseTo(12600);
    expect(a.dailySavingsKes).toBeCloseTo(a.monthlySavingsKes / 30);
    expect(a.savingsPct).toBeCloseTo((420 / 4620) * 100);
    expect(a.eveningKwShifted).toBeCloseTo(10);
  });
  it("computes utility net margin and additional night sales without hardcoded headlines", () => {
    expect(a.utility.avoidedThermalMonthlyKes).toBeCloseTo(30 * 40 * (38 - 21));
    expect(a.utility.geothermalMonthlyKes).toBeCloseTo(30 * 40 * 10.5);
    expect(a.utility.netMonthlyKes).toBeCloseTo(33000);
  });
  it("clamps only extra night absorption, retaining negative peak margin", () => {
    const b = timelineImpact(power(0, 10, 10), power(0, 20, 5));
    expect(b.utility.nightGeothermalKwhAbsorbed).toBe(0);
    expect(b.utility.avoidedThermalMonthlyKes).toBeCloseTo(-20400);
    expect(b.utility.netMonthlyKes).toBeCloseTo(-20400);
  });
  it("does not divide by zero or invent savings for an empty load", () => {
    const b = timelineImpact(power(0, 0, 0), power(0, 0, 0));
    expect(b.savingsPct).toBe(0);
    expect(b.utility.netMonthlyKes).toBe(0);
  });
  it("rejects invalid timeline samples rather than silently losing energy", () => {
    expect(() => integratePower([1])).toThrow();
    expect(() => integratePower(Array(288).fill(-1))).toThrow();
    expect(() => integratePower(Array(288).fill(NaN))).toThrow();
  });
});
