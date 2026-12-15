// Presentation adapter only: all room physics comes from the supplied engine.
import { COMMODITIES as THERMAL_COMMODITIES, simulate, syntheticNairobiDay, type SimulationResult, type ModeResult } from "./gridchill/simulator";
import { energyImpact } from "./energy-impact";
export type CommodityId = "frozen_meat" | "cut_roses" | "hass_avocado";
const IDS = { frozen_meat: "frozenMeat", cut_roses: "cutRoses", hass_avocado: "hassAvocados" } as const;
export interface Commodity { id: CommodityId; label: string; lo: number; hi: number }
function commodity(id: CommodityId): Commodity {
  const c = THERMAL_COMMODITIES[IDS[id]];
  return { id, label: c.label, lo: c.minC, hi: c.maxC };
}
export const COMMODITIES = {
  frozen_meat: commodity("frozen_meat"),
  cut_roses: commodity("cut_roses"),
  hass_avocado: commodity("hass_avocado"),
};
export const STEPS_PER_HOUR = 12;
export const STEPS = 24 * STEPS_PER_HOUR;
export interface Weather { temp: number[]; solar: number[] }
export function fallbackWeather(_lat: number): Weather { return { temp: syntheticNairobiDay(), solar: new Array<number>(24).fill(0) }; }
export interface RoomRun { temp: number[]; kw: number[]; kwh: number; cost: number; breach: boolean; maxTemp: number }
function modeRun(m: ModeResult): RoomRun {
  return { temp: m.tempTraceC, kw: m.powerTraceKw, kwh: m.energyKwh, cost: m.costKes, breach: m.breached, maxTemp: m.maxTempC };
}
export interface Kpis { monthlySavedKes: number; savedPct: number; eveningKwShed: number; nightThermalKwh: number; rideThroughHours: number; safe: boolean; fixedTimerBreached: boolean }
function kpis(r: SimulationResult): Kpis {
  return { monthlySavedKes: r.savings.monthlyKes, savedPct: r.savings.percent, eveningKwShed: r.eveningKwShifted, nightThermalKwh: r.nightGeothermalKwhAbsorbed, rideThroughHours: r.rideThroughHours, safe: r.gridchillSafe, fixedTimerBreached: r.fixedTimerBreached };
}
export function simulateDashboard(id: CommodityId, weather: Weather, stress: boolean) {
  const result = simulate({ commodity: IDS[id], ambientHourlyC: weather.temp, stressTest: stress });
  const base = modeRun(result.modes.baseline);
  const ai = modeRun(result.modes.gridchill);
  return { result, base, timer: modeRun(result.modes.fixedTimer), ai, kpis: kpis(result), energy: energyImpact(base, ai) };
}
/** Illustrative hub of identical selected-commodity rooms; physics stays unchanged. */
export function aggregateHub(room: ReturnType<typeof simulateDashboard>, roomCount: number) {
  if (!Number.isSafeInteger(roomCount) || roomCount < 1) throw new Error("Room count must be a positive whole number");
  return {
    roomCount,
    baseline: room.base.kw.map(kw => kw * roomCount),
    naive: room.timer.kw.map(kw => kw * roomCount),
    ai: room.ai.kw.map(kw => kw * roomCount),
    energy: energyImpact(
      { kwh: room.base.kwh * roomCount, cost: room.base.cost * roomCount },
      { kwh: room.ai.kwh * roomCount, cost: room.ai.cost * roomCount },
    ),
    kpis: {
      ...room.kpis,
      monthlySavedKes: room.kpis.monthlySavedKes * roomCount,
      eveningKwShed: room.kpis.eveningKwShed * roomCount,
      nightThermalKwh: room.kpis.nightThermalKwh * roomCount,
    },
  };
}
/** Illustrative fleet: 20 identical model rooms per commodity; no extra dispatch logic. */
export function simulateFleet(weather: Weather, stress: boolean) {
  const rooms = (Object.keys(COMMODITIES) as CommodityId[]).map(id => simulateDashboard(id, weather, stress));
  const aggregate = (mode: "base" | "timer" | "ai") => Array.from({ length: STEPS }, (_, i) => rooms.reduce((sum, r) => sum + (r[mode].kw[i] ?? 0) * 20, 0));
  const baselineCost = rooms.reduce((sum, r) => sum + r.base.cost * 20, 0);
  const aiCost = rooms.reduce((sum, r) => sum + r.ai.cost * 20, 0);
  const breaches = rooms.reduce((sum, r) => sum + (r.ai.breach ? 20 : 0), 0);
  return {
    baseline: aggregate("base"), naive: aggregate("timer"), ai: aggregate("ai"), breaches,
    energy: energyImpact(
      { kwh: rooms.reduce((sum, r) => sum + r.base.kwh * 20, 0), cost: baselineCost },
      { kwh: rooms.reduce((sum, r) => sum + r.ai.kwh * 20, 0), cost: aiCost },
    ),
    kpis: {
      monthlySavedKes: (baselineCost - aiCost) * 30,
      savedPct: baselineCost > 0 ? (baselineCost - aiCost) / baselineCost * 100 : 0,
      eveningKwShed: rooms.reduce((sum, r) => sum + r.kpis.eveningKwShed * 20, 0),
      nightThermalKwh: rooms.reduce((sum, r) => sum + r.kpis.nightThermalKwh * 20, 0),
      rideThroughHours: Math.min(...rooms.map(r => r.kpis.rideThroughHours)),
      safe: breaches === 0,
      fixedTimerBreached: rooms.some(r => r.result.fixedTimerBreached),
    },
  };
}
