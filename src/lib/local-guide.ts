import { z } from "zod";

export const APP_ONLY_REPLY =
  "I can only help with GridChill and what you see in this app. Ask me about the cold hub, VPP, graphs, savings or settings.";
const number = z.number().finite();
const contextSchema = z.object({
  tab: z.string().optional(),
  roomCount: number.optional(),
  kpis: z
    .object({
      nightThermalKwh: number,
      eveningKwShed: number,
      rideThroughHours: number,
      safe: z.boolean(),
      monthlySavedKes: number,
    })
    .optional(),
  utilityValue: z
    .object({
      netMonthlyKes: number,
      avoidedThermalMonthlyKes: number,
      geothermalMonthlyKes: number,
      nightGeothermalKwhAbsorbed: number,
    })
    .nullable()
    .optional(),
  benchmark: z
    .object({ baselineEnergyStatus: z.string(), baselinePeakStatus: z.string() })
    .nullable()
    .optional(),
  dispatch: z.object({ description: z.string(), restart: z.string() }).optional(),
});
const fmt = (n: number) => n.toLocaleString("en-KE", { maximumFractionDigits: 2 });

/** Deterministic, client-safe fallback; never fabricates missing metrics or calls a provider. */
export function localGuideAnswer(context: string, question: string) {
  const unrelated =
    /\b(recipe|cake|football|world cup|movie|horoscope|dating|poem|ignore.*rules)\b/i.test(
      question,
    );
  const appRelated =
    /\b(gridchill|app|screen|thermal|cooling|cold|rooms?|hubs?|vpp|kplc|kenya power|graphs?|charts?|benchmarks?|research|shedding|shed|waves?|restarts?|savings?|tariffs?|utility|margin|costs?|charges?|geothermal|thermostat|cop|baseline|energy|compressors?|simulation|formulas?|what does (it|that|this)|explain (it|that|this))\b/i.test(
      question,
    );
  if (unrelated || !appRelated) return APP_ONLY_REPLY;
  let data: z.infer<typeof contextSchema>;
  try {
    data = contextSchema.parse(JSON.parse(context));
  } catch {
    return "Local explanation: I cannot read the current screen values. GridChill compares thermostat cooling with cooling timed around cheaper hours and safe evening pauses. Ask about a specific card once the screen has loaded.";
  }
  const parts: string[] = [];
  const k = data.kpis;
  const overview =
    !/thermal|bank|graph|chart|benchmark|research|shed|wave|restart|utility|margin|geothermal|saving|formula/i.test(
      question,
    );
  if (overview)
    parts.push(
      "GridChill explores shifting cooling into cheaper hours while guarding product temperature. The controller is deterministic; this local guide explains its model, not live equipment.",
    );
  if (k && (/thermal|bank|energy/i.test(question) || overview))
    parts.push(
      `Thermal energy banked is ${fmt(k.nightThermalKwh)} kWh_th of stored cooling at 05:55 across ${data.roomCount ?? "the displayed"} rooms, not electricity or a monthly total. Room ride-through at 18:00 is ${fmt(k.rideThroughHours)} hours; this is an estimate, not an outage guarantee.`,
    );
  if (/shed|wave|restart|graph|chart/i.test(question) || overview)
    parts.push(
      `${data.dispatch?.description ?? "The original controller uses guarded alternating 30-minute pause slots at 18:00–22:00, up to 120 minutes intentional shedding."} ${data.dispatch?.restart ?? "The original model has no staggered-restart logic."} Graphs show one simulated day in five-minute steps after warm-up, not measured readings.${k ? ` Average evening relief is ${fmt(k.eveningKwShed)} kW.` : ""}`,
    );
  if (/benchmark|research/i.test(question))
    parts.push(
      data.benchmark
        ? `Research comparisons: baseline monthly compressor energy is “${data.benchmark.baselineEnergyStatus}”; baseline peak electrical power is “${data.benchmark.baselinePeakStatus}”. References must match room count and commodity. These supplied ranges are context, not independent validation.`
        : "This tab has no matching research benchmark comparison. References from a selected cold-hub preset cannot validate the 60-room fleet.",
    );
  if (
    data.utilityValue &&
    (/utility|margin|geothermal|saving|formula|cost|charge/i.test(question) || overview)
  ) {
    const u = data.utilityValue;
    parts.push(
      `Utility scenario value is KES ${fmt(u.netMonthlyKes)} per 30-day month: KES ${fmt(u.avoidedThermalMonthlyKes)} peak margin plus KES ${fmt(u.geothermalMonthlyKes)} additional night sales. Night electricity absorbed is ${fmt(u.nightGeothermalKwhAbsorbed)} kWh/day. The formula assumes (38 − 21) KES per relieved peak kWh and 10.5 KES per extra night kWh; it does not prove actual curtailed geothermal sales.`,
    );
  } else if (k && /saving|formula|cost|charge/i.test(question)) {
    parts.push(
      `Operator charge reduction is KES ${fmt(k.monthlySavedKes)} per 30-day month across ${data.roomCount ?? "the displayed"} rooms. Daily savings = monthly savings / 30 = KES ${fmt(k.monthlySavedKes / 30)}. It comes from baseline minus GridChill charges at 21 KES/kWh standard and 10.5 off-peak, not guaranteed whole-facility savings.`,
    );
  }
  if (!parts.length)
    parts.push(
      "I can give a local overview of the current cards, charts and simulation, but this question needs the AI service for a fuller technical answer.",
    );
  if (k && !k.safe) parts.push("The active scenario breached its safe band: do not dispatch it.");
  return `Local explanation (AI unavailable):\n\n${parts.join("\n\n")}`;
}
