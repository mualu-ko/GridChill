import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { GatewayError } from "@lovable.dev/ai-gateway";
import { BRIEFING_MODEL, writeBriefing } from "./briefing.server";

const Mode = z.record(z.string(), z.unknown());
const Input = z.object({
  result: z
    .object({
      modes: z.object({ baseline: Mode, fixedTimer: Mode.optional(), gridchill: Mode }),
      savings: z.record(z.string(), z.unknown()),
    })
    .loose(),
});

/** Keep the prompt small: drop the per-step traces. */
function summarise(result: z.infer<typeof Input>["result"]) {
  const modes: Record<string, unknown> = {};
  for (const [k, m] of Object.entries(result.modes)) {
    if (!m) continue;
    const { tempTraceC: _t, powerTraceKw: _p, ...rest } = m;
    modes[k] = rest;
  }
  return { ...result, modes };
}

/** Operator briefing for a SimulationResult from ./simulator.ts. Send { result }. */
export const getGridchillBriefing = createServerFn({ method: "POST" })
  .inputValidator((d) => Input.parse(d))
  .handler(async ({ data }) => {
    const summary = summarise(data.result);
    if (JSON.stringify(summary).length > 8000) {
      return { briefing: "", model: BRIEFING_MODEL, error: "Simulation result is too large." };
    }
    try {
      return { briefing: await writeBriefing(summary), model: BRIEFING_MODEL, error: null as string | null };
    } catch (e) {
      if (e instanceof GatewayError) console.error("gridchill briefing", e.code, e.httpStatus);
      else console.error(e);
      return { briefing: "", model: BRIEFING_MODEL, error: "The AI briefing is unavailable right now. Try again shortly." };
    }
  });
