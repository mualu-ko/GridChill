// GridChill AI – Supabase Edge Function.
// Takes a SimulationResult produced by src/lib/gridchill/simulator.ts and asks
// Claude (Anthropic Messages API) for a plain-language operator briefing.
//
// Secrets (set in Supabase / Lovable Secrets, never in the repo):
//   ANTHROPIC_API_KEY   required
//   ANTHROPIC_MODEL     optional, default "claude-sonnet-5-5"

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const SYSTEM_PROMPT = `You are GridChill AI, an energy advisor for Kenyan cold-chain operators (flower farms, butcheries, avocado packhouses).
You receive the JSON result of a 24-hour cold-room simulation comparing three modes: Baseline (24/7 thermostat), Fixed Timer (compressor blindly OFF 18:00-21:59) and GridChill AI (night pre-cooling at 10.5 KES/kWh, then a smart rotating shed in the 21.0 KES/kWh evening peak).
Write a short briefing (max 150 words, plain language, no jargon) covering:
1. Monthly KES saved and percentage.
2. Whether Fixed Timer breached the safe temperature band, and by how much/how long; whether GridChill stayed safe.
3. Evening kW shifted off the grid and night cold energy banked.
4. The Room Flexibility Score and one practical recommendation.
Use ONLY numbers present in the input. Never invent figures. Amounts are in KES.`;

interface Briefing {
  briefing: string;
  model: string;
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, "Content-Type": "application/json" },
  });
}

/** Keep the prompt small: drop the per-step traces. */
function summarise(result: Record<string, any>): Record<string, unknown> {
  const modes: Record<string, unknown> = {};
  for (const [k, m] of Object.entries<Record<string, unknown>>(result.modes ?? {})) {
    const { tempTraceC: _t, powerTraceKw: _p, ...rest } = m as Record<string, unknown>;
    modes[k] = rest;
  }
  return { ...result, modes };
}

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "Use POST" }, 405);

  const apiKey = Deno.env.get("ANTHROPIC_API_KEY");
  if (!apiKey) return json({ error: "ANTHROPIC_API_KEY is not configured" }, 500);
  const model = Deno.env.get("ANTHROPIC_MODEL") ?? "claude-sonnet-5-5";

  let payload: { result?: Record<string, any> };
  try {
    payload = await req.json();
  } catch {
    return json({ error: "Body must be JSON" }, 400);
  }
  const result = payload.result;
  if (!result?.modes?.baseline || !result?.modes?.gridchill || !result?.savings) {
    return json({ error: "Body must be { result: SimulationResult }" }, 400);
  }

  const upstream = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model,
      max_tokens: 500,
      system: SYSTEM_PROMPT,
      messages: [
        { role: "user", content: `Simulation result:\n${JSON.stringify(summarise(result))}` },
      ],
    }),
  });

  if (!upstream.ok) {
    const detail = await upstream.text();
    console.error("Anthropic error", upstream.status, detail);
    return json({ error: "Claude request failed", status: upstream.status }, 502);
  }

  const data = (await upstream.json()) as { content?: { type: string; text?: string }[] };
  const text = (data.content ?? [])
    .filter((b) => b.type === "text")
    .map((b) => b.text ?? "")
    .join("\n")
    .trim();

  const out: Briefing = { briefing: text, model };
  return json(out);
});
