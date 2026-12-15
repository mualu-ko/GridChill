/** Financial presentation only; never calibrates or alters the thermal engine. */
export interface EnergyImpact {
  baselineMonthlyKwh: number;
  gridchillMonthlyKwh: number;
  baselineMonthlyKes: number;
  gridchillMonthlyKes: number;
}

export function energyImpact(
  baseline: { kwh: number; cost: number },
  gridchill: { kwh: number; cost: number },
): EnergyImpact {
  return {
    baselineMonthlyKwh: baseline.kwh * 30,
    gridchillMonthlyKwh: gridchill.kwh * 30,
    baselineMonthlyKes: baseline.cost * 30,
    gridchillMonthlyKes: gridchill.cost * 30,
  };
}

/** Scenario rates supplied by the owner, not independently verified utility costs. */
export const IMPACT_RATES = {
  standard: 21,
  offPeak: 10.5,
  avoidedThermal: 38,
  geothermalOpportunity: 10.5,
} as const;
export const MODEL_DAYS = 30;

/** Integrate the chart's 288 five-minute kW samples, with no intermediate rounding. */
export function integratePower(power: readonly number[]) {
  if (power.length !== 288 || power.some((kw) => !Number.isFinite(kw) || kw < 0))
    throw new Error("Expected 288 finite non-negative five-minute power samples");
  const hourlyKwh = Array.from({ length: 24 }, (_, hour) =>
    power.slice(hour * 12, (hour + 1) * 12).reduce((sum, kw) => sum + kw / 12, 0),
  );
  const totalKwh = hourlyKwh.reduce((sum, kwh) => sum + kwh, 0);
  const peakKwh = hourlyKwh.slice(18, 22).reduce((sum, kwh) => sum + kwh, 0);
  const offPeakKwh = hourlyKwh.reduce(
    (sum, kwh, hour) => sum + (hour < 6 || hour >= 22 ? kwh : 0),
    0,
  );
  const costKes = hourlyKwh.reduce(
    (sum, kwh, hour) =>
      sum + kwh * (hour < 6 || hour >= 22 ? IMPACT_RATES.offPeak : IMPACT_RATES.standard),
    0,
  );
  return { hourlyKwh, totalKwh, peakKwh, offPeakKwh, costKes };
}

export function timelineImpact(
  baselinePower: readonly number[],
  gridchillPower: readonly number[],
) {
  const baseline = integratePower(baselinePower);
  const gridchill = integratePower(gridchillPower);
  const dailySavingsKes = baseline.costKes - gridchill.costKes;
  const peakKwhRelieved = baseline.peakKwh - gridchill.peakKwh;
  const nightGeothermalKwhAbsorbed = Math.max(0, gridchill.offPeakKwh - baseline.offPeakKwh);
  const avoidedThermalMonthlyKes =
    MODEL_DAYS * peakKwhRelieved * (IMPACT_RATES.avoidedThermal - IMPACT_RATES.standard);
  const geothermalMonthlyKes =
    MODEL_DAYS * nightGeothermalKwhAbsorbed * IMPACT_RATES.geothermalOpportunity;
  return {
    baseline,
    gridchill,
    energy: energyImpact(
      { kwh: baseline.totalKwh, cost: baseline.costKes },
      { kwh: gridchill.totalKwh, cost: gridchill.costKes },
    ),
    dailySavingsKes,
    monthlySavingsKes: MODEL_DAYS * dailySavingsKes,
    savingsPct: baseline.costKes > 0 ? (dailySavingsKes / baseline.costKes) * 100 : 0,
    eveningKwShifted: peakKwhRelieved / 4,
    utility: {
      peakKwhRelieved,
      nightGeothermalKwhAbsorbed,
      avoidedThermalMonthlyKes,
      geothermalMonthlyKes,
      netMonthlyKes: avoidedThermalMonthlyKes + geothermalMonthlyKes,
    },
  };
}
export type TimelineImpact = ReturnType<typeof timelineImpact>;
