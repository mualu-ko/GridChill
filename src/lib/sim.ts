// Presentation adapter only: all room physics comes from the supplied engine.
import {
  COMMODITIES as THERMAL_COMMODITIES,
  simulate,
  syntheticNairobiDay,
  type SimulationResult,
  type ModeResult,
} from "./gridchill/simulator";
import { integratePower, timelineImpact } from "./energy-impact";
export type CommodityId = "frozen_meat" | "cut_roses" | "hass_avocado";
const IDS = {
  frozen_meat: "frozenMeat",
  cut_roses: "cutRoses",
  hass_avocado: "hassAvocados",
} as const;
export interface Commodity {
  id: CommodityId;
  label: string;
  lo: number;
  hi: number;
}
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
export interface Weather {
  temp: number[];
  solar: number[];
}
export function fallbackWeather(_lat: number): Weather {
  return { temp: syntheticNairobiDay(), solar: new Array<number>(24).fill(0) };
}
export interface RoomRun {
  temp: number[];
  kw: number[];
  kwh: number;
  cost: number;
  breach: boolean;
  maxTemp: number;
}
function modeRun(m: ModeResult): RoomRun {
  const integrated = integratePower(m.powerTraceKw);
  return {
    temp: m.tempTraceC,
    kw: m.powerTraceKw,
    kwh: integrated.totalKwh,
    cost: integrated.costKes,
    breach: m.breached,
    maxTemp: m.maxTempC,
  };
}
export interface Kpis {
  monthlySavedKes: number;
  savedPct: number;
  eveningKwShed: number;
  nightThermalKwh: number;
  rideThroughHours: number;
  safe: boolean;
  fixedTimerBreached: boolean;
}
function kpis(r: SimulationResult): Kpis {
  return {
    monthlySavedKes: r.savings.monthlyKes,
    savedPct: r.savings.percent,
    eveningKwShed: r.eveningKwShifted,
    nightThermalKwh: r.nightGeothermalKwhAbsorbed,
    rideThroughHours: r.rideThroughHours,
    safe: r.gridchillSafe,
    fixedTimerBreached: r.fixedTimerBreached,
  };
}
export function simulateDashboard(id: CommodityId, weather: Weather, stress: boolean) {
  const result = simulate({ commodity: IDS[id], ambientHourlyC: weather.temp, stressTest: stress });
  const base = modeRun(result.modes.baseline);
  const ai = modeRun(result.modes.gridchill);
  const accounting = timelineImpact(base.kw, ai.kw);
  return {
    result,
    base,
    timer: modeRun(result.modes.fixedTimer),
    ai,
    accounting,
    kpis: {
      ...kpis(result),
      monthlySavedKes: accounting.monthlySavingsKes,
      savedPct: accounting.savingsPct,
      eveningKwShed: accounting.eveningKwShifted,
    },
    energy: accounting.energy,
  };
}
/**
 * Facility-size presets drawn from published Kenyan and global cold-room benchmarks.
 * `sizeFactor` is a linear floor-area multiplier on the same model room (UA, thermal mass,
 * capacity and door load all scale together, so kWh, kW and KES scale exactly and the
 * temperatures, savings % and ride-through do not change). It is chosen so the modelled
 * normal-day baseline sits at the middle of the published range. It is not site-calibrated.
 */
export interface HubPreset {
  id: string;
  label: string;
  commodity: CommodityId;
  rooms: number;
  /** Published monthly kWh range for the whole facility, and the point targeted. */
  benchmarkKwh: [number, number];
  targetKwh: number;
  source: string;
}
const PRESET_DEFS: Omit<HubPreset, "id">[] = [
  {
    label: "Small chiller · 13–40 m² · +2 to +5°C",
    commodity: "cut_roses",
    rooms: 1,
    benchmarkKwh: [90, 350],
    targetKwh: 220,
    source: "Published room benchmark",
  },
  {
    label: "Medium chiller · 100 m² · +5°C",
    commodity: "hass_avocado",
    rooms: 1,
    benchmarkKwh: [500, 800],
    targetKwh: 650,
    source: "Published room benchmark",
  },
  {
    label: "Medium-small freezer · 40 m² · −18°C",
    commodity: "frozen_meat",
    rooms: 1,
    benchmarkKwh: [600, 900],
    targetKwh: 750,
    source: "Published room benchmark",
  },
  {
    label: "Medium freezer · 100 m² · −18°C",
    commodity: "frozen_meat",
    rooms: 1,
    benchmarkKwh: [1400, 2200],
    targetKwh: 1800,
    source: "Published room benchmark",
  },
  {
    label: "Large freezer · 500 m² · −18°C",
    commodity: "frozen_meat",
    rooms: 1,
    benchmarkKwh: [6000, 10000],
    targetKwh: 8000,
    source: "Published room benchmark",
  },
  {
    label: "Nairobi airport cargo hub · +4 to +8°C",
    commodity: "hass_avocado",
    rooms: 1,
    benchmarkKwh: [17650, 17650],
    targetKwh: 17650,
    source: "Mount Kenya University study: 588.4 kWh/day",
  },
  {
    label: "Multi-room packhouse hub · 8 rooms",
    commodity: "cut_roses",
    rooms: 8,
    benchmarkKwh: [45000, 110000],
    targetKwh: 75000,
    source: "Published hub benchmark: 6–10 rooms",
  },
];
function presetFactor(def: Omit<HubPreset, "id">) {
  const baseDay = simulate({
    commodity: IDS[def.commodity],
    ambientHourlyC: syntheticNairobiDay(),
    stressTest: false,
  }).modes.baseline.energyKwh;
  return Math.round((def.targetKwh / (def.rooms * baseDay * 30)) * 10) / 10;
}
export const HUB_PRESETS: (HubPreset & { sizeFactor: number })[] = PRESET_DEFS.map((def, i) => ({
  ...def,
  id: `preset-${i}`,
  sizeFactor: presetFactor(def),
}));

/** Illustrative hub of selected-commodity rooms, each optionally scaled by `sizeFactor`; physics stays unchanged. */
export function aggregateHub(
  room: ReturnType<typeof simulateDashboard>,
  roomCount: number,
  sizeFactor = 1,
) {
  if (!Number.isSafeInteger(roomCount) || roomCount < 1)
    throw new Error("Room count must be a positive whole number");
  if (!Number.isFinite(sizeFactor) || sizeFactor <= 0)
    throw new Error("Room size factor must be a positive number");
  const k = roomCount * sizeFactor;
  const baseline = room.base.kw.map((kw) => kw * k);
  const ai = room.ai.kw.map((kw) => kw * k);
  const accounting = timelineImpact(baseline, ai);
  return {
    roomCount,
    sizeFactor,
    baseline,
    naive: room.timer.kw.map((kw) => kw * k),
    ai,
    accounting,
    energy: accounting.energy,
    kpis: {
      ...room.kpis,
      monthlySavedKes: accounting.monthlySavingsKes,
      savedPct: accounting.savingsPct,
      eveningKwShed: accounting.eveningKwShifted,
      nightThermalKwh: room.kpis.nightThermalKwh * k,
    },
  };
}
/** Illustrative fleet: 20 identical model rooms per commodity; no extra dispatch logic. */
export function simulateFleet(weather: Weather, stress: boolean, sizeFactor = 1) {
  if (!Number.isFinite(sizeFactor) || sizeFactor <= 0)
    throw new Error("Room size factor must be a positive number");
  const rooms = (Object.keys(COMMODITIES) as CommodityId[]).map((id) =>
    simulateDashboard(id, weather, stress),
  );
  const aggregate = (mode: "base" | "timer" | "ai") =>
    Array.from({ length: STEPS }, (_, i) =>
      rooms.reduce((sum, r) => sum + (r[mode].kw[i] ?? 0) * 20 * sizeFactor, 0),
    );
  const baseline = aggregate("base");
  const ai = aggregate("ai");
  const accounting = timelineImpact(baseline, ai);
  const breaches = rooms.reduce((sum, r) => sum + (r.ai.breach ? 20 : 0), 0);
  return {
    baseline,
    naive: aggregate("timer"),
    ai,
    breaches,
    accounting,
    sizeFactor,
    energy: accounting.energy,
    kpis: {
      monthlySavedKes: accounting.monthlySavingsKes,
      savedPct: accounting.savingsPct,
      eveningKwShed: accounting.eveningKwShifted,
      nightThermalKwh: rooms.reduce((sum, r) => sum + r.kpis.nightThermalKwh * 20 * sizeFactor, 0),
      rideThroughHours: Math.min(...rooms.map((r) => r.kpis.rideThroughHours)),
      safe: breaches === 0,
      fixedTimerBreached: rooms.some((r) => r.result.fixedTimerBreached),
    },
  };
}
