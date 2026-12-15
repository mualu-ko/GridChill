import type { aggregateHub, simulateDashboard, simulateFleet } from "./sim";
import { compareBenchmark, hubBenchmarkReference } from "./benchmark-comparison";
import type { HubPreset, CommodityId } from "./sim";
import type { FacilityScenario } from "./facility-scenarios";

/** Capture the same data used by the visible cards and graphs, on each Send. */
export function dashboardContext(input: {
  portal: "operator" | "vpp";
  location: string;
  weatherSource: string;
  stress: boolean;
  commodity: CommodityId;
  preset: HubPreset | undefined;
  room: ReturnType<typeof simulateDashboard>;
  hub: ReturnType<typeof aggregateHub>;
  fleet: ReturnType<typeof simulateFleet>;
  quickScenario?: FacilityScenario | undefined;
}) {
  const { portal, room, hub, fleet } = input;
  const group = portal === "operator" ? hub : fleet;
  const reference = hubBenchmarkReference(input.preset, input.commodity, hub.roomCount);
  return {
    tab: portal === "operator" ? "Cold hub operator" : "Kenya Power aggregator",
    location: input.location,
    weatherSource: input.weatherSource,
    stressTest: input.stress,
    roomCount: portal === "operator" ? hub.roomCount : 60,
    roomComposition:
      portal === "operator" ? room.result.commodity.label : "20 meat, 20 rose, 20 avocado rooms",
    sizeFactor: portal === "operator" ? hub.sizeFactor : fleet.sizeFactor,
    facilityPreset:
      input.quickScenario?.label ??
      (portal === "operator"
        ? (input.preset?.label ?? "Custom model rooms")
        : "Unscaled model rooms"),
    nominalScenario: input.quickScenario
      ? {
          roomsPerSite: input.quickScenario.rooms,
          nominalSitePeakKw: input.quickScenario.referencePeakKw,
          nominalFleetPeakKw: input.quickScenario.fleetReferencePeakKw,
          note: "Size scenario from synthetic-weather baseline, not measured or forced forecast peak.",
        }
      : null,
    periods: {
      moneyAndEnergy: "month = 30 repeats of one model day; not a year",
      graphs: "one 24-hour model day, 5-minute samples after a warm-up day",
      eveningDemand: "daily average 18:00–22:00",
      bankedCooling: "thermal kWh at 05:55",
      rideThrough: "hours from 18:00, not multiplied by rooms",
    },
    kpis: group.kpis,
    monthlyEnergyAndCharges: group.energy,
    dailyTimelineAccounting: group.accounting,
    utilityValue: portal === "vpp" ? fleet.accounting.utility : null,
    dispatch: {
      description:
        "Guarded alternating 30-minute pause slots at 18:00–22:00; up to 120 minutes intentional shedding. Original room engine; no fleet waves or staggered restarts.",
      restart:
        "Original thermostat resumes off-peak at 22:00; no staggered-restart scenario enabled.",
    },
    groupedPowerGraphKw: { baseline: group.baseline, fixedTimer: group.naive, gridchill: group.ai },
    singleUnscaledRoom:
      portal === "operator"
        ? {
            label: room.result.commodity.label,
            safeBandC: [room.result.commodity.minC, room.result.commodity.maxC],
            kpis: room.kpis,
            monthlyEnergyAndCharges: room.energy,
            temperatureGraphC: {
              baseline: room.base.temp,
              fixedTimer: room.timer.temp,
              gridchill: room.ai.temp,
            },
            powerGraphKw: {
              baseline: room.base.kw,
              fixedTimer: room.timer.kw,
              gridchill: room.ai.kw,
            },
            maxTemperatureC: {
              baseline: room.base.maxTemp,
              fixedTimer: room.timer.maxTemp,
              gridchill: room.ai.maxTemp,
            },
          }
        : null,
    benchmark:
      portal === "operator"
        ? {
            energyRange: reference.energyRange ?? null,
            peakRange: reference.peakRange ?? null,
            baselineEnergyStatus: compareBenchmark(
              hub.energy.baselineMonthlyKwh,
              reference.energyRange,
              reference.comparable,
            ),
            baselinePeakStatus: compareBenchmark(
              Math.max(0, ...hub.baseline),
              reference.peakRange,
              reference.comparable,
            ),
          }
        : null,
    fleetBreachedRooms: portal === "vpp" ? fleet.breaches : null,
    explanation:
      "Baseline enabled 24/7, thermostat cycles as needed. GridChill pre-cools at cheaper hours, pre-chills before evening, then uses guarded 30-minute pauses with up to 120 minutes intentional shedding. Charge reduction is not necessarily energy reduction.",
    assumptions:
      "Demo rates KES 10.5/kWh 22:00–06:00 and KES 21 otherwise. Compressors only, not full facility bills. No metered customer data. Presets linearly scale power, energy and charges, not temperature, percentage or ride-through. No live control, extra fleet waves, diversity or staggered restarts. Research ranges do not validate savings.",
  };
}
