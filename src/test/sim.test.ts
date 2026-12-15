import { describe, expect, it } from "vitest";
import { COMMODITIES, computeKpis, fallbackWeather, simulateFleet, simulateRoom, tariff } from "@/lib/sim";

const w = fallbackWeather(-1);
const run = (id: keyof typeof COMMODITIES, stress: boolean) => {
  const i = { commodity: COMMODITIES[id], kw: 100, stress, event: "normal" as const, weather: w };
  return { b: simulateRoom(i, "baseline"), t: simulateRoom(i, "timer"), a: simulateRoom(i, "ai") };
};

describe("GridChill simulation", () => {
  it("off-peak 10 PM–6 AM is 10.5 KES, otherwise 21.0", () => {
    expect(tariff(23)).toBe(10.5);
    expect(tariff(3)).toBe(10.5);
    expect(tariff(6)).toBe(21);
    expect(tariff(19)).toBe(21);
  });
  it.each(Object.keys(COMMODITIES) as (keyof typeof COMMODITIES)[])("fixed timer breaches under stress, AI never does (%s)", (id) => {
    const s = run(id, true);
    expect(s.t.breach).toBe(true);
    expect(s.a.breach).toBe(false);
    expect(run(id, false).a.breach).toBe(false);
  });
  it("AI saves money and sheds evening load", () => {
    const { b, t, a } = run("cut_roses", false);
    const k = computeKpis(b, a, t, 0);
    expect(k.savedPct).toBeGreaterThan(10);
    expect(k.eveningKwShed).toBeGreaterThan(0);
  });
  it("fleet of 60 rooms keeps every room safe", () => {
    expect(simulateFleet(w, true, "crunch").breaches).toBe(0);
  });
});
