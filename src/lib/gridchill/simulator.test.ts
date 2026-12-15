import { describe, expect, it } from "vitest";
import { COMMODITIES, simulate, syntheticNairobiDay, type CommodityId } from "./simulator";

const ids = Object.keys(COMMODITIES) as CommodityId[];

describe("GridChill simulator", () => {
  for (const commodity of ids) {
    it(`${commodity}: stress test breaches Fixed Timer, GridChill stays safe`, () => {
      const r = simulate({ commodity, ambientHourlyC: syntheticNairobiDay(), stressTest: true });
      expect(r.fixedTimerBreached).toBe(true);
      expect(r.modes.fixedTimer.maxTempC).toBeGreaterThan(r.commodity.maxC);
      expect(r.gridchillSafe).toBe(true);
      expect(r.modes.baseline.breached).toBe(false);
    });

    it(`${commodity}: normal day is safe in all modes and GridChill saves money`, () => {
      const r = simulate({ commodity, ambientHourlyC: syntheticNairobiDay(), stressTest: false });
      expect(r.gridchillSafe).toBe(true);
      expect(r.savings.monthlyKes).toBeGreaterThan(0);
      expect(r.eveningKwShifted).toBeGreaterThan(0);
    });
  }
});
