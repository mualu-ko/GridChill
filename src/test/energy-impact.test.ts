import { describe, expect, it } from "vitest";
import { energyImpact, integratePower } from "@/lib/energy-impact";
import { fallbackWeather, simulateDashboard, simulateFleet } from "@/lib/sim";

describe("Compressor-only 30-day energy basis", () => {
  it("repeats the model day 30 times without forcing a benchmark or target saving", () => {
    expect(energyImpact({ kwh: 20, cost: 420 }, { kwh: 22, cost: 350 })).toEqual({
      baselineMonthlyKwh: 600,
      gridchillMonthlyKwh: 660,
      baselineMonthlyKes: 12600,
      gridchillMonthlyKes: 10500,
    });
  });
  it("preserves zero consumption rather than inventing a facility baseline", () => {
    expect(energyImpact({ kwh: 0, cost: 0 }, { kwh: 0, cost: 0 }).baselineMonthlyKwh).toBe(0);
  });
  it("keeps room energy tied to exact engine power traces rather than separately rounded totals", () => {
    const room = simulateDashboard("cut_roses", fallbackWeather(-1), false);
    expect(room.energy.baselineMonthlyKwh).toBe(
      integratePower(room.result.modes.baseline.powerTraceKw).totalKwh * 30,
    );
    expect(room.energy.gridchillMonthlyKes).toBe(
      integratePower(room.result.modes.gridchill.powerTraceKw).costKes * 30,
    );
  });
  it("aggregates 20 rooms of each commodity, not a benchmark-sized hub", () => {
    const weather = fallbackWeather(-1);
    const rooms = (["frozen_meat", "cut_roses", "hass_avocado"] as const).map((id) =>
      simulateDashboard(id, weather, false),
    );
    const fleet = simulateFleet(weather, false);
    expect(fleet.energy.baselineMonthlyKwh).toBeCloseTo(
      rooms.reduce((sum, r) => sum + r.base.kwh * 20, 0) * 30,
      6,
    );
    expect(fleet.energy.gridchillMonthlyKes).toBeCloseTo(
      rooms.reduce((sum, r) => sum + r.ai.cost * 20, 0) * 30,
      6,
    );
  });
});
