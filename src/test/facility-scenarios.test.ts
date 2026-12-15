import { describe, expect, it } from "vitest";
import { FACILITY_SCENARIOS } from "@/lib/facility-scenarios";
import { aggregateHub, simulateDashboard, simulateFleet, fallbackWeather } from "@/lib/sim";
describe("Illustrative facility quick presets", () => {
  it.each(FACILITY_SCENARIOS)("uses declared rooms and nominal electrical peak for $label", (p) => {
    const weather = fallbackWeather(-1);
    const room = simulateDashboard(p.commodity, weather, false);
    const hub = aggregateHub(room, p.rooms, p.hubSizeFactor);
    expect(Math.max(...hub.baseline)).toBeCloseTo(p.referencePeakKw, 8);
    expect(hub.roomCount).toBe(p.id === "quick-farm" ? 10 : 60);
    expect(hub.kpis.savedPct).toBeCloseTo(room.kpis.savedPct, 8);
    expect(hub.kpis.rideThroughHours).toBe(room.kpis.rideThroughHours);
    const fleet = simulateFleet(weather, false, p.fleetSizeFactor);
    expect(Math.max(...fleet.baseline)).toBeCloseTo((p.referencePeakKw * 60) / p.rooms, 8);
    expect(fleet.accounting.monthlySavingsKes).toBeCloseTo(
      fleet.energy.baselineMonthlyKes - fleet.energy.gridchillMonthlyKes,
      6,
    );
  });
  it("keeps fixed scenario scale under stress rather than forcing peak power back to its target", () => {
    const p = FACILITY_SCENARIOS[0]!;
    const stressed = aggregateHub(
      simulateDashboard(p.commodity, fallbackWeather(-1), true),
      p.rooms,
      p.hubSizeFactor,
    );
    expect(Math.max(...stressed.baseline)).not.toBeCloseTo(p.referencePeakKw, 2);
  });
});
