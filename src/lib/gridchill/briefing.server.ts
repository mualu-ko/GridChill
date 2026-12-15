import { streamMessage } from "@lovable.dev/ai-gateway";

const SYSTEM_PROMPT = `You are GridChill AI, an energy advisor for Kenyan cold-chain operators (flower farms, butcheries, avocado packhouses).
You receive the JSON result of a 24-hour cold-room simulation comparing three modes: Baseline (24/7 thermostat), Fixed Timer (compressor blindly OFF 18:00-21:59) and GridChill AI (night pre-cooling at 10.5 KES/kWh, then a smart rotating shed in the 21.0 KES/kWh evening peak).
Write a short briefing (max 150 words, plain language, no jargon) covering:
1. Monthly KES saved and percentage.
2. Whether Fixed Timer breached the safe temperature band, and by how much/how long; whether GridChill stayed safe.
3. Evening kW shifted off the grid and night cold energy banked.
4. The Room Flexibility Score and one practical recommendation.
Use ONLY numbers present in the input. Never invent figures. Amounts are in KES.`;

export const BRIEFING_MODEL = "anthropic/claude-sonnet-5-5";

/** Asks Claude (through the Lovable AI Gateway) for an operator briefing on a trace-free simulation summary. */
export async function writeBriefing(summary: unknown): Promise<string> {
  const stream = await streamMessage({
    model: BRIEFING_MODEL,
    max_tokens: 500,
    system: SYSTEM_PROMPT,
    messages: [{ role: "user", content: `Simulation result:\n${JSON.stringify(summary)}` }],
  });
  let text = "";
  for await (const ev of stream) {
    if (ev.type === "content_block_delta" && ev.delta.type === "text_delta") text += ev.delta.text;
  }
  return text.trim();
}
