// GridChill physics + dispatch simulation. Pure, deterministic, runs in the browser.
export type CommodityId = "frozen_meat" | "cut_roses" | "hass_avocado";
export type GridEvent = "normal" | "geothermal" | "crunch";
export type Strategy = "baseline" | "timer" | "ai";

export interface Commodity {
  id: CommodityId;
  label: string;
  lo: number;
  hi: number;
  tier: "High" | "Medium" | "Low";
  tierLabel: string;
  /** Fraction of the room-to-ambient gap gained per hour (lower = deeper thermal buffer). */
  leak: number;
}

export const COMMODITIES: Record<CommodityId, Commodity> = {
  frozen_meat: { id: "frozen_meat", label: "Frozen Meat", lo: -22, hi: -18, tier: "High", tierLabel: "High Flexibility (Deep Thermal Buffer)", leak: 0.006 },
  cut_roses: { id: "cut_roses", label: "Cut Roses", lo: 2.5, hi: 5.5, tier: "Medium", tierLabel: "Medium Flexibility", leak: 0.012 },
  hass_avocado: { id: "hass_avocado", label: "Hass Avocados", lo: 5, hi: 8, tier: "Low", tierLabel: "Low Flexibility (Chilling-Sensitive)", leak: 0.015 },
};

export const OFF_PEAK_KES = 10.5;
export const STANDARD_KES = 21.0;
export const STEPS_PER_HOUR = 4;
export const STEPS = 24 * STEPS_PER_HOUR;
/** Cooling pulled down by a compressor at full duty, °C per hour. */
const PULLDOWN_PER_H = 1.5;
const GRID_KG_CO2_PEAK = 0.55; // evening thermal/diesel peakers
const GRID_KG_CO2_GEO = 0.04; // night geothermal

export const isOffPeak = (hour: number) => hour >= 22 || hour < 6;
export const isEvening = (hour: number) => hour >= 18 && hour < 22;
export const tariff = (hour: number) => (isOffPeak(hour) ? OFF_PEAK_KES : STANDARD_KES);

export interface Weather {
  temp: number[]; // 24 hourly °C
  solar: number[]; // 24 hourly W/m²
}

export interface RoomInput {
  commodity: Commodity;
  kw: number;
  stress: boolean;
  event: GridEvent;
  weather: Weather;
  /** Evening shed wave for the AI schedule: "A" = 18–20, "B" = 20–22. */
  wave?: "A" | "B";
  /** Restart delay after a shed ends, in 15-minute slots. */
  restartSlot?: number;
}

export interface RoomRun {
  temp: number[]; // per step
  kw: number[]; // electrical kW per step
  kwh: number;
  cost: number;
  breach: boolean;
  maxTemp: number;
}

function ambientAt(w: Weather, step: number, stress: boolean) {
  const h = Math.floor(step / STEPS_PER_HOUR);
  const t = (w.temp[h] ?? 20) + (stress ? 6 : 0);
  const s = w.solar[h] ?? 0;
  return { t, s };
}

/** Heat gain in °C per step with compressor off. */
function drift(c: Commodity, roomT: number, amb: { t: number; s: number }, stress: boolean, hour: number) {
  const leak = c.leak * (stress ? 1.6 : 1);
  const door = stress && hour >= 6 && hour < 21 ? 0.3 : 0;
  const solar = (amb.s / 1000) * 0.08;
  return (leak * (amb.t - roomT) + door + solar) / STEPS_PER_HOUR;
}

/** Electrical draw multiplier: compressors work harder in hot air (COP falls). */
const copPenalty = (ambT: number) => Math.max(0.7, 1 + 0.03 * (ambT - 20));

export function simulateRoom(input: RoomInput, strategy: Strategy): RoomRun {
  const { commodity: c, kw, stress, event, weather } = input;
  const set = (c.lo + c.hi) / 2;
  const wave = input.wave ?? "A";
  const delay = (input.restartSlot ?? 0) / STEPS_PER_HOUR;
  const pull = PULLDOWN_PER_H / STEPS_PER_HOUR;
  let T = set;
  const temps: number[] = [];
  const kws: number[] = [];
  let kwh = 0;
  let cost = 0;
  let maxTemp = -Infinity;

  for (let i = 0; i < STEPS; i++) {
    const hour = i / STEPS_PER_HOUR;
    const h = Math.floor(hour);
    const amb = ambientAt(weather, i, stress);
    const gain = drift(c, T, amb, stress, h);
    let target: number | null = set; // temp the compressor drives toward; null = off

    if (strategy === "timer" && isEvening(h)) target = null;

    if (strategy === "ai") {
      const shedStart = event === "crunch" ? 18 : wave === "A" ? 18 : 20;
      const shedEnd = event === "crunch" ? 21 : wave === "A" ? 20 : 22;
      const inShed = hour >= shedStart && hour < shedEnd;
      if (inShed) target = T >= c.hi - 0.25 ? c.hi - 0.4 : null; // safety guard only
      else if (isEvening(h)) {
        const guard = T >= c.hi - 0.25 ? c.hi - 0.4 : null;
        target = hour < shedEnd + delay ? guard : c.hi - 0.8; // coast, staggered restart
      }
      else if (isOffPeak(h)) {
        const restartAt = 22 + delay;
        if (h >= 22 && hour < restartAt) target = T >= c.hi - 0.25 ? c.hi - 0.4 : null;
        else {
          const deep = event === "geothermal" && h < 5;
          target = c.lo + (deep ? 0.05 : 0.35); // bank cheap night cold
        }
      } else if (hour >= 14) {
        // gentle ramp down before the evening crunch, no afternoon spike
        const f = (hour - 14) / 4;
        target = set + 0.3 - f * 0.7;
      } else target = set + 0.3; // daytime: coast on the stored night cold
    }

    let duty = 0;
    if (target !== null) {
      const need = (T + gain - target) / pull;
      // AI spreads night pull-down across the off-peak window instead of slamming on.
      const cap = strategy !== "ai" || T >= c.hi - 0.3 ? 1 : isOffPeak(h) ? 0.6 : stress ? 0.8 : 0.4;
      duty = Math.min(cap, Math.max(0, need));
    }
    T = T + gain - duty * pull;
    // Thermostat control short-cycles at part load; MPC runs steady blocks.
    const cycling = strategy === "ai" ? 1 : 1.08;
    const draw = duty * kw * copPenalty(amb.t) * cycling;
    temps.push(T);
    kws.push(draw);
    const e = draw / STEPS_PER_HOUR;
    kwh += e;
    cost += e * tariff(h);
    maxTemp = Math.max(maxTemp, T);
  }
  return { temp: temps, kw: kws, kwh, cost, breach: maxTemp > c.hi + 1e-6, maxTemp };
}

export interface Kpis {
  monthlySavedKes: number;
  savedPct: number;
  eveningKwShed: number;
  nightKwhRescued: number;
  co2KgAvoided: number;
  spoilageKgAvoided: number;
}

const sumRange = (arr: number[], fromH: number, toH: number) => {
  let s = 0;
  for (let i = 0; i < arr.length; i++) {
    const h = Math.floor(i / STEPS_PER_HOUR);
    const inRange = fromH < toH ? h >= fromH && h < toH : h >= fromH || h < toH;
    if (inRange) s += arr[i] ?? 0;
  }
  return s;
};

export function computeKpis(base: RoomRun, ai: RoomRun, timer: RoomRun, stockKg: number): Kpis {
  const eveningBase = sumRange(base.kw, 18, 22) / (4 * STEPS_PER_HOUR);
  const eveningAi = sumRange(ai.kw, 18, 22) / (4 * STEPS_PER_HOUR);
  const nightBase = sumRange(base.kw, 22, 6) / STEPS_PER_HOUR;
  const nightAi = sumRange(ai.kw, 22, 6) / STEPS_PER_HOUR;
  const peakKwhAvoided = (eveningBase - eveningAi) * 4;
  const rescued = Math.max(0, nightAi - nightBase);
  const daily = base.cost - ai.cost;
  return {
    monthlySavedKes: daily * 30,
    savedPct: base.cost > 0 ? (daily / base.cost) * 100 : 0,
    eveningKwShed: Math.max(0, eveningBase - eveningAi),
    nightKwhRescued: rescued * 30,
    co2KgAvoided: Math.max(0, (peakKwhAvoided * GRID_KG_CO2_PEAK - rescued * GRID_KG_CO2_GEO) * 30),
    spoilageKgAvoided: timer.breach && !ai.breach ? stockKg : 0,
  };
}

export function fallbackWeather(lat: number): Weather {
  const temp: number[] = [];
  const solar: number[] = [];
  const base = lat > -1 ? 18 : 19.5;
  for (let h = 0; h < 24; h++) {
    temp.push(base + 6 * Math.sin(((h - 9) / 24) * 2 * Math.PI));
    solar.push(h >= 6 && h <= 18 ? Math.max(0, 750 * Math.sin(((h - 6) / 12) * Math.PI)) : 0);
  }
  return { temp, solar };
}

export interface FleetRoom { id: number; commodity: CommodityId; kw: number; wave: "A" | "B"; restartSlot: number }

/** 60 rooms, 20 per commodity, deterministic sizes, split into two shed waves. */
export function buildFleet(): FleetRoom[] {
  const ids: CommodityId[] = ["frozen_meat", "cut_roses", "hass_avocado"];
  const rooms: FleetRoom[] = [];
  for (let i = 0; i < 60; i++) {
    const commodity = ids[i % 3] ?? "cut_roses";
    const kw = 20 + ((i * 37) % 120);
    const wave = i % 2 === 0 ? "A" : "B";
    rooms.push({ id: i + 1, commodity, kw, wave, restartSlot: Math.floor(i / 2) % 8 });
  }
  return rooms;
}

export interface FleetRun { baseline: number[]; naive: number[]; ai: number[]; breaches: number; kpis: Kpis }

export function simulateFleet(weather: Weather, stress: boolean, event: GridEvent): FleetRun {
  const baseline = new Array<number>(STEPS).fill(0);
  const naive = new Array<number>(STEPS).fill(0);
  const ai = new Array<number>(STEPS).fill(0);
  let breaches = 0;
  let bc = 0, ac = 0, stock = 0;
  const baseAll: number[] = new Array<number>(STEPS).fill(0);
  for (const r of buildFleet()) {
    const input: RoomInput = { commodity: COMMODITIES[r.commodity], kw: r.kw, stress, event, weather, wave: r.wave, restartSlot: r.restartSlot };
    const b = simulateRoom(input, "baseline");
    const t = simulateRoom(input, "timer");
    const a = simulateRoom(input, "ai");
    for (let i = 0; i < STEPS; i++) {
      baseline[i] = (baseline[i] ?? 0) + (b.kw[i] ?? 0);
      baseAll[i] = baseline[i] ?? 0;
      naive[i] = (naive[i] ?? 0) + (t.kw[i] ?? 0);
      ai[i] = (ai[i] ?? 0) + (a.kw[i] ?? 0);
    }
    if (a.breach) breaches++;
    bc += b.cost; ac += a.cost;
    if (t.breach) stock += r.kw * 200;
  }
  const mk = (kw: number[], cost: number): RoomRun => ({ temp: [], kw, kwh: 0, cost, breach: false, maxTemp: 0 });
  const kpis = computeKpis(mk(baseline, bc), mk(ai, ac), { ...mk(naive, 0), breach: stock > 0 }, stock);
  return { baseline, naive, ai, breaches, kpis };
}
