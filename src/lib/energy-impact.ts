/** Financial presentation only; never calibrates or alters the thermal engine. */
export interface EnergyImpact {
  baselineMonthlyKwh: number;
  gridchillMonthlyKwh: number;
  baselineMonthlyKes: number;
  gridchillMonthlyKes: number;
}

export function energyImpact(baseline: { kwh: number; cost: number }, gridchill: { kwh: number; cost: number }): EnergyImpact {
  return {
    baselineMonthlyKwh: baseline.kwh * 30,
    gridchillMonthlyKwh: gridchill.kwh * 30,
    baselineMonthlyKes: baseline.cost * 30,
    gridchillMonthlyKes: gridchill.cost * 30,
  };
}