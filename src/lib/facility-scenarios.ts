import { aggregateHub, fallbackWeather, simulateDashboard, simulateFleet } from "./sim";
import type { CommodityId } from "./sim";

const definitions: {
  id: string;
  label: string;
  rooms: number;
  referencePeakKw: number;
  commodity: CommodityId;
  location: "naivasha" | "tatu";
}[] = [
  {
    id: "quick-farm",
    label: "10-Room Farm Packhouse (50 kW)",
    rooms: 10,
    referencePeakKw: 50,
    commodity: "cut_roses",
    location: "naivasha",
  },
  {
    id: "quick-complex",
    label: "Large Tatu City Cold Complex (500 kW)",
    rooms: 60,
    referencePeakKw: 500,
    commodity: "hass_avocado",
    location: "tatu",
  },
];
/** Nominal size scenarios on synthetic weather; never retune to hit forecast peaks. */
export const FACILITY_SCENARIOS = definitions.map((def) => {
  const weather = fallbackWeather(-1);
  const room = simulateDashboard(def.commodity, weather, false);
  const hub = aggregateHub(room, def.rooms);
  const fleet = simulateFleet(weather, false);
  return {
    ...def,
    hubSizeFactor: def.referencePeakKw / Math.max(...hub.baseline),
    fleetSizeFactor: (def.referencePeakKw * 60) / def.rooms / Math.max(...fleet.baseline),
    fleetReferencePeakKw: (def.referencePeakKw * 60) / def.rooms,
  };
});
export type FacilityScenario = (typeof FACILITY_SCENARIOS)[number];
