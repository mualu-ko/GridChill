import { describe, expect, it } from "vitest";
import { aggregateHub, fallbackWeather, simulateDashboard, simulateFleet } from "@/lib/sim";
import { dashboardContext } from "@/lib/dashboard-context";

describe("Screen-grounded dashboard helper", () => {
  const weather = fallbackWeather(-1);
  const room = simulateDashboard("cut_roses", weather, false);
  const fleet = simulateFleet(weather, false);
  const input = {
    portal: "operator" as const,
    location: "Naivasha",
    weatherSource: "Offline",
    stress: false,
    commodity: "cut_roses" as const,
    preset: undefined,
    room,
    hub: aggregateHub(room, 10, 2),
    fleet,
  };
  it("uses the displayed grouped and unscaled room figures without mixing them", () => {
    const context = dashboardContext(input);
    expect(context.roomCount).toBe(10);
    expect(context.sizeFactor).toBe(2);
    expect(context.monthlyEnergyAndCharges).toEqual(input.hub.energy);
    expect(context.groupedPowerGraphKw.gridchill).toEqual(input.hub.ai);
    expect(context.singleUnscaledRoom?.monthlyEnergyAndCharges).toEqual(room.energy);
    expect(context.singleUnscaledRoom?.temperatureGraphC.gridchill).toEqual(room.ai.temp);
    expect(JSON.stringify(context).length).toBeLessThan(65000);
  });
  it("replaces operator figures with the 60-room fleet on the other tab", () => {
    const context = dashboardContext({ ...input, portal: "vpp" });
    expect(context.roomCount).toBe(60);
    expect(context.kpis).toEqual(fleet.kpis);
    expect(context.monthlyEnergyAndCharges).toEqual(fleet.energy);
    expect(context.groupedPowerGraphKw.baseline).toEqual(fleet.baseline);
    expect(context.singleUnscaledRoom).toBeNull();
    expect(context.benchmark).toBeNull();
  });
  it("uses changed settings for the next question", () => {
    const stressed = simulateDashboard("cut_roses", weather, true);
    const context = dashboardContext({
      ...input,
      stress: true,
      room: stressed,
      hub: aggregateHub(stressed, 6),
    });
    expect(context.stressTest).toBe(true);
    expect(context.roomCount).toBe(6);
    expect(context.kpis).toEqual(aggregateHub(stressed, 6).kpis);
  });
});
