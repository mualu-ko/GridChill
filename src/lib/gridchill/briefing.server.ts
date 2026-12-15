const SYSTEM_PROMPT = `You are GridChill AI, an energy advisor for Kenyan cold-chain operators (flower farms, butcheries, avocado packhouses).
You receive the JSON result of a 24-hour cold-room simulation comparing three modes: Baseline (24/7 thermostat), Fixed Timer (compressor blindly OFF 18:00-21:59) and GridChill AI (night pre-cooling at 10.5 KES/kWh, then a smart rotating shed in the 21.0 KES/kWh evening peak).
Write a short briefing (max 150 words, plain language, no jargon) covering:
1. Monthly KES saved and percentage.
2. Whether Fixed Timer breached the safe temperature band, and by how much/how long; whether GridChill stayed safe.
3. Evening kW shifted off the grid and night cold energy banked.
4. The Room Flexibility Score and one practical recommendation.
Use ONLY numbers present in the input. Never invent figures. Amounts are in KES.`;

export const BRIEFING_MODEL = "claude-sonnet-5-5";

/** Thrown when Anthropic rejects or fails a briefing request; carries only the HTTP status. */
export class BriefingError extends Error {
  constructor(public status: number) {
    super(`Anthropic request failed (${status})`);
  }
}

/** Asks Claude (on the owner's Anthropic account, ANTHROPIC_API_KEY) for an operator briefing on a trace-free simulation summary. */
export async function writeBriefing(summary: unknown): Promise<string> {
  const key = process.env["ANTHROPIC_API_KEY"];
  if (!key) throw new BriefingError(401);
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "content-type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
    body: JSON.stringify({
      model: BRIEFING_MODEL,
      max_tokens: 500,
      thinking: { type: "between_tools" },
      system: SYSTEM_PROMPT,
      messages: [{ role: "user", content: `Simulation result:\n${JSON.stringify(summary)}` }],
    }),
  });
  if (!res.ok) throw new BriefingError(res.status);
  const body = (await res.json()) as { content?: { type: string; text?: string }[] };
  return (body.content ?? [])
    .map((b) => (b.type === "text" ? (b.text ?? "") : ""))
    .join("")
    .trim();
}
