/**
 * GridChill AI – Kenyan cold-room thermal battery simulator.
 *
 * Pure, dependency-free physics engine. Compares three control strategies over
 * a 24 h cycle for a single cold room:
 *   1. baseline   – 24/7 thermostat
 *   2. fixedTimer – thermostat, but compressor blindly OFF 18:00–21:59
 *   3. gridchill  – pre-cools at off-peak night, pre-chills before the evening
 *                   peak, then does a rotating shed (max 2 h of OFF time in the
 *                   18:00–21:59 window) that is cut short whenever a forecast
 *                   says the product would leave its safe band.
 *
 * Model: lumped thermal mass  C·dT/dt = UA·(Tamb − T) + Q_door − Q_cool
 * Compressor electrical power = Q_cool / COP, COP from a Carnot-fraction model
 * so night-time (cooler condenser) kWh are physically cheaper to produce.
 */

export type CommodityId = "frozenMeat" | "cutRoses" | "hassAvocados";
export type ModeId = "baseline" | "fixedTimer" | "gridchill";
export type FlexibilityScore = "High" | "Medium" | "Low";

export interface Commodity {
  id: CommodityId;
  label: string;
  /** Safe band, °C. */
  minC: number;
  maxC: number;
  /** Room thermal mass, kJ/K (air + product + structure). */
  thermalMassKjPerK: number;
  /** Envelope conductance, W/K. */
  uaWPerK: number;
  /** Max compressor cooling capacity, kW thermal. */
  maxCoolingKw: number;
  /** Average extra heat load while doors are being opened (stress test), W. */
  doorHeatW: number;
  /** Evaporator approach below the room setpoint, K (for COP). */
  evapOffsetK: number;
}

export const COMMODITIES: Record<CommodityId, Commodity> = {
  frozenMeat: {
    id: "frozenMeat",
    label: "Frozen Meat",
    minC: -22,
    maxC: -18,
    thermalMassKjPerK: 54_000,
    uaWPerK: 150,
    maxCoolingKw: 20,
    doorHeatW: 2000,
    evapOffsetK: 8,
  },
  cutRoses: {
    id: "cutRoses",
    label: "Cut Roses",
    minC: 2.5,
    maxC: 5.5,
    thermalMassKjPerK: 54_000,
    uaWPerK: 250,
    maxCoolingKw: 14,
    doorHeatW: 1500,
    evapOffsetK: 7,
  },
  hassAvocados: {
    id: "hassAvocados",
    label: "Hass Avocados",
    minC: 5,
    maxC: 8,
    thermalMassKjPerK: 54_000,
    uaWPerK: 250,
    maxCoolingKw: 14,
    doorHeatW: 1500,
    evapOffsetK: 7,
  },
};

export const TARIFF = {
  /** KES/kWh, 22:00–05:59. */
  offPeak: 10.5,
  /** KES/kWh, 06:00–21:59 (incl. the 18:00–21:59 evening peak window). */
  standard: 21.0,
} as const;

export const SCHEDULE = {
  offPeakStartHour: 22,
  offPeakEndHour: 6, // exclusive, next morning
  peakStartHour: 18,
  peakEndHour: 22, // exclusive
  /** Pre-chill the room for this many hours before the peak window. */
  prechillHours: 2,
  /** Maximum total compressor-OFF time GridChill may take in the peak window. */
  shedBudgetMin: 120,
  /** Rotation slot length; OFF/ON alternate slot by slot. */
  shedSlotMin: 30,
} as const;

/** GridChill AI tuning, as fractions of the safe band width above the lower limit. */
const GC = { chargeFrac: 0.2, dayHoldFrac: 0.75, prechillFrac: 0.4, guardFrac: 0.2 } as const;

const STEP_MIN = 5;
const STEPS_PER_HOUR = 60 / STEP_MIN;
const DAYS_SIMULATED = 2; // day 1 = warm-up, day 2 is reported (steady state)
const DAYS_PER_MONTH = 30;
const STRESS_HEATWAVE_C = 7;
const STRESS_DOOR_START_HOUR = 13;
const STRESS_DOOR_END_HOUR = 20; // exclusive

export interface SimulationInput {
  commodity: CommodityId;
  /** 24 hourly ambient temperatures, °C, index = hour of day (from Open-Meteo). */
  ambientHourlyC: readonly number[];
  /** Heatwave (+7 °C) plus afternoon/evening door openings. */
  stressTest: boolean;
}

export interface ModeResult {
  mode: ModeId;
  energyKwh: number;
  costKes: number;
  eveningEnergyKwh: number;
  nightEnergyKwh: number;
  minTempC: number;
  maxTempC: number;
  minutesAboveUpper: number;
  minutesBelowLower: number;
  /** True if the product left its safe band at any time. */
  breached: boolean;
  /** Minutes the compressor was off inside 18:00–21:59. */
  eveningShedMin: number;
  /** Room temperature at the end of every 5-min step of the reported day. */
  tempTraceC: number[];
  /** Compressor electrical kW at every step of the reported day. */
  powerTraceKw: number[];
}

export interface SimulationResult {
  commodity: Commodity;
  stressTest: boolean;
  modes: Record<ModeId, ModeResult>;
  savings: {
    /** Exact, from the simulated day × 30. */
    monthlyKes: number;
    dailyKes: number;
    percent: number;
    /** Informational: realistic field range is 15–20 %. */
    withinRealisticRange: boolean;
  };
  /** Average evening (18:00–21:59) kW removed from the grid vs baseline. */
  eveningKwShifted: number;
  /** Cold banked in the room mass overnight vs baseline, kWh thermal. */
  nightGeothermalKwhAbsorbed: number;
  /** Hours GridChill's room could ride through at 18:00 with compressor off. */
  rideThroughHours: number;
  flexibilityScore: FlexibilityScore;
  fixedTimerBreached: boolean;
  gridchillSafe: boolean;
}

// ---------------------------------------------------------------------------
// Physics helpers
// ---------------------------------------------------------------------------

const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));

/** Carnot-fraction COP; condenser runs 12 K above ambient. */
function cop(setpointC: number, ambientC: number, c: Commodity): number {
  const evapK = setpointC - c.evapOffsetK + 273.15;
  const condK = ambientC + 12 + 273.15;
  const lift = Math.max(condK - evapK, 15);
  return clamp(0.45 * (evapK / lift), 1.2, 6);
}

/** Passive dT/dt (K/s) with the compressor off. */
function passiveRate(c: Commodity, tempC: number, ambientC: number, doorW: number): number {
  return (c.uaWPerK * (ambientC - tempC) + doorW) / (c.thermalMassKjPerK * 1000);
}

/** Rotating shed: even 30-min slots of the peak window are shed candidates. */
const isShedSlot = (minuteOfDay: number) =>
  inPeakMin(minuteOfDay) &&
  Math.floor((minuteOfDay - SCHEDULE.peakStartHour * 60) / SCHEDULE.shedSlotMin) % 2 === 0;
const inPeakMin = (m: number) => m >= SCHEDULE.peakStartHour * 60 && m < SCHEDULE.peakEndHour * 60;
const inPeak = (h: number) => h >= SCHEDULE.peakStartHour && h < SCHEDULE.peakEndHour;
const inOffPeak = (h: number) => h >= SCHEDULE.offPeakStartHour || h < SCHEDULE.offPeakEndHour;
const tariffAt = (h: number) => (inOffPeak(h) ? TARIFF.offPeak : TARIFF.standard);

interface Ctx {
  c: Commodity;
  width: number;
  mid: number;
  hystHalf: number;
}

/** Hysteresis thermostat: returns whether the compressor should run. */
function thermostat(ctx: Ctx, tempC: number, setpointC: number, wasOn: boolean): boolean {
  if (tempC >= setpointC + ctx.hystHalf) return true;
  if (tempC <= setpointC - ctx.hystHalf) return false;
  return wasOn;
}

interface StepInfo {
  hour: number;
  minuteOfDay: number;
  tempC: number;
  ambientC: number;
  doorW: number;
  wasOn: boolean;
  /** Minutes of OFF time already used inside today's peak window. */
  shedUsedMin: number;
}

type Controller = (ctx: Ctx, s: StepInfo) => boolean;

const baselineController: Controller = (ctx, s) => thermostat(ctx, s.tempC, ctx.mid, s.wasOn);

const fixedTimerController: Controller = (ctx, s) =>
  inPeak(s.hour) ? false : thermostat(ctx, s.tempC, ctx.mid, s.wasOn);

const gridchillController: Controller = (ctx, s) => {
  const { c, width } = ctx;
  const chargeTarget = c.minC + GC.chargeFrac * width; // deep night charge
  const holdTarget = c.minC + GC.dayHoldFrac * width; // relaxed daytime hold
  const guardTemp = c.maxC - GC.guardFrac * width; // never plan to exceed this

  // Off-peak: bank cold in the room mass at the cheap tariff.
  if (inOffPeak(s.hour)) return thermostat(ctx, s.tempC, chargeTarget, s.wasOn);

  if (inPeak(s.hour)) {
    const sinceStart = s.minuteOfDay - SCHEDULE.peakStartHour * 60;
    const remainingMin =
      (Math.floor(sinceStart / SCHEDULE.shedSlotMin) + 1) * SCHEDULE.shedSlotMin - sinceStart;
    const budgetLeft = SCHEDULE.shedBudgetMin - s.shedUsedMin;

    if (isShedSlot(s.minuteOfDay) && budgetLeft > 0) {
      // Forecast: if we stay OFF to the end of the slot, are we still safe?
      const horizonS = Math.min(remainingMin, budgetLeft) * 60;
      const predicted = s.tempC + passiveRate(c, s.tempC, s.ambientC, s.doorW) * horizonS;
      // Unsafe -> dynamically cut the shed short and run the compressor.
      return predicted > guardTemp;
    }
    // Rotation "ON" slot (or budget spent): ride on the stored cold.
    return thermostat(ctx, s.tempC, holdTarget, s.wasOn);
  }

  const prechillStart = SCHEDULE.peakStartHour - SCHEDULE.prechillHours;
  if (s.hour >= prechillStart) {
    return thermostat(ctx, s.tempC, c.minC + GC.prechillFrac * width, s.wasOn);
  }
  return thermostat(ctx, s.tempC, holdTarget, s.wasOn);
};

const CONTROLLERS: Record<ModeId, Controller> = {
  baseline: baselineController,
  fixedTimer: fixedTimerController,
  gridchill: gridchillController,
};

// ---------------------------------------------------------------------------
// Single-mode simulation
// ---------------------------------------------------------------------------

function ambientAt(hourly: readonly number[], minuteOfDay: number, stress: boolean): number {
  // Linear interpolation between hourly points (wraps over midnight).
  const h = minuteOfDay / 60;
  const i = Math.floor(h) % 24;
  const j = (i + 1) % 24;
  const f = h - Math.floor(h);
  const a = hourly[i] ?? 20;
  const b = hourly[j] ?? a;
  return a + (b - a) * f + (stress ? STRESS_HEATWAVE_C : 0);
}

function simulateMode(mode: ModeId, input: SimulationInput, c: Commodity): ModeResult {
  const width = c.maxC - c.minC;
  const ctx: Ctx = { c, width, mid: (c.minC + c.maxC) / 2, hystHalf: 0.125 * width };
  const control = CONTROLLERS[mode];
  const dtS = STEP_MIN * 60;

  let temp = ctx.mid;
  let on = false;
  const tempTraceC: number[] = [];
  const powerTraceKw: number[] = [];

  let energyKwh = 0,
    costKes = 0,
    eveningKwh = 0,
    nightKwh = 0;
  let minT = Infinity,
    maxT = -Infinity;
  let minAbove = 0,
    minBelow = 0,
    eveningShedMin = 0;
  let breachedAny = false;

  for (let day = 0; day < DAYS_SIMULATED; day++) {
    const report = day === DAYS_SIMULATED - 1;
    let shedUsed = 0;
    for (let step = 0; step < 24 * STEPS_PER_HOUR; step++) {
      const minuteOfDay = step * STEP_MIN;
      const hour = Math.floor(minuteOfDay / 60);
      const ambient = ambientAt(input.ambientHourlyC, minuteOfDay, input.stressTest);
      const doorW =
        input.stressTest && hour >= STRESS_DOOR_START_HOUR && hour < STRESS_DOOR_END_HOUR
          ? c.doorHeatW
          : 0;

      on = control(ctx, {
        hour,
        minuteOfDay,
        tempC: temp,
        ambientC: ambient,
        doorW,
        wasOn: on,
        shedUsedMin: shedUsed,
      });

      // Cooling (kW thermal): enough to hold the setpoint-ish, limited by capacity.
      const coolKw = on ? c.maxCoolingKw : 0;
      const electricKw = on ? coolKw / cop(temp, ambient, c) : 0;

      // Only intentional shed-slot OFF time draws on the 2 h shed budget.
      if (inPeak(hour) && !on && isShedSlot(minuteOfDay)) shedUsed += STEP_MIN;

      temp +=
        (((c.uaWPerK * (ambient - temp) + doorW) / 1000 - coolKw) * 1000 * dtS) /
        (c.thermalMassKjPerK * 1000);
      // (kW→W ×1000, J = W·s, C in J/K)

      if (breachedAny === false && (temp > c.maxC || temp < c.minC)) breachedAny = true;

      if (report) {
        const kwh = (electricKw * STEP_MIN) / 60;
        energyKwh += kwh;
        costKes += kwh * tariffAt(hour);
        if (inPeak(hour)) {
          eveningKwh += kwh;
          if (!on && isShedSlot(minuteOfDay)) eveningShedMin += STEP_MIN;
        }
        if (inOffPeak(hour)) nightKwh += kwh;
        minT = Math.min(minT, temp);
        maxT = Math.max(maxT, temp);
        if (temp > c.maxC) minAbove += STEP_MIN;
        if (temp < c.minC) minBelow += STEP_MIN;
        tempTraceC.push(round(temp, 2));
        powerTraceKw.push(round(electricKw, 2));
      }
    }
  }

  return {
    mode,
    energyKwh: round(energyKwh, 2),
    costKes: round(costKes, 2),
    eveningEnergyKwh: round(eveningKwh, 2),
    nightEnergyKwh: round(nightKwh, 2),
    minTempC: round(minT, 2),
    maxTempC: round(maxT, 2),
    minutesAboveUpper: minAbove,
    minutesBelowLower: minBelow,
    breached: breachedAny,
    eveningShedMin,
    tempTraceC,
    powerTraceKw,
  };
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

export function simulate(input: SimulationInput): SimulationResult {
  if (input.ambientHourlyC.length !== 24) {
    throw new Error("ambientHourlyC must contain exactly 24 hourly values");
  }
  const c = COMMODITIES[input.commodity];

  const baseline = simulateMode("baseline", input, c);
  const fixedTimer = simulateMode("fixedTimer", input, c);
  const gridchill = simulateMode("gridchill", input, c);

  const dailyKes = baseline.costKes - gridchill.costKes;
  const percent = baseline.costKes > 0 ? (dailyKes / baseline.costKes) * 100 : 0;

  const eveningKwShifted =
    (baseline.eveningEnergyKwh - gridchill.eveningEnergyKwh) /
    (SCHEDULE.peakEndHour - SCHEDULE.peakStartHour);

  // Cold banked at 05:55 (end of off-peak) relative to baseline.
  const idx = SCHEDULE.offPeakEndHour * STEPS_PER_HOUR - 1;
  const tb = baseline.tempTraceC[idx] ?? 0;
  const tg = gridchill.tempTraceC[idx] ?? 0;
  const nightKwhTh = Math.max(0, (c.thermalMassKjPerK * (tb - tg)) / 3600);

  // Ride-through at 18:00: hours until upper limit with compressor off.
  const peakStep = SCHEDULE.peakStartHour * STEPS_PER_HOUR - 1;
  const t18 = gridchill.tempTraceC[peakStep] ?? (c.minC + c.maxC) / 2;
  const amb18 = ambientAt(input.ambientHourlyC, SCHEDULE.peakStartHour * 60, input.stressTest);
  const door18 = input.stressTest ? c.doorHeatW : 0;
  const rate = passiveRate(c, t18, amb18, door18) * 3600; // K/h
  const rideThroughHours = rate > 0 ? Math.max(0, (c.maxC - t18) / rate) : 24;
  const flexibilityScore: FlexibilityScore =
    rideThroughHours >= 3 ? "High" : rideThroughHours >= 1.5 ? "Medium" : "Low";

  return {
    commodity: c,
    stressTest: input.stressTest,
    modes: { baseline, fixedTimer, gridchill },
    savings: {
      monthlyKes: round(dailyKes * DAYS_PER_MONTH, 0),
      dailyKes: round(dailyKes, 2),
      percent: round(percent, 1),
      withinRealisticRange: percent >= 15 && percent <= 20,
    },
    eveningKwShifted: round(eveningKwShifted, 2),
    nightGeothermalKwhAbsorbed: round(nightKwhTh, 1),
    rideThroughHours: round(rideThroughHours, 1),
    flexibilityScore,
    fixedTimerBreached: fixedTimer.minutesAboveUpper > 0 || fixedTimer.minutesBelowLower > 0,
    gridchillSafe: !gridchill.breached,
  };
}

/** Fallback ambient profile for Nairobi (min ~12 °C at 05:00, max ~25 °C at 14:00). */
export function syntheticNairobiDay(): number[] {
  return Array.from({ length: 24 }, (_, h) =>
    round(18.5 + 6.5 * Math.cos(((h - 14) / 24) * 2 * Math.PI), 1),
  );
}

function round(x: number, d: number): number {
  const f = 10 ** d;
  return Math.round(x * f) / f;
}
