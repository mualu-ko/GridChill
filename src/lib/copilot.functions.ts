import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { streamResponse, GatewayError } from "@lovable.dev/ai-gateway";

const Input = z.object({ summary: z.string().max(4000) });

export const getCopilotAnalysis = createServerFn({ method: "POST" })
  .inputValidator((d) => Input.parse(d))
  .handler(async ({ data }) => {
    try {
      const stream = await streamResponse({
        model: "openai/gpt-6.1-sol",
        instructions:
          "You are GridChill AI's dispatch copilot for Kenyan commercial cold rooms. Using only the simulation facts given, write: (1) 'DISPATCH DECISION' – 3 short plain-English bullets explaining tonight's schedule and why it is safe for the produce; (2) 'WHATSAPP ALERT' – one friendly message under 320 characters for the cold-room operator, with times in 24h format. No markdown headings symbols besides the two labels, no invented numbers.",
        input: data.summary,
      });
      let text = "";
      for await (const ev of stream) {
        if (ev.type === "response.output_text.delta") text += ev.delta;
      }
      return { text: text.trim(), error: null as string | null };
    } catch (e) {
      if (e instanceof GatewayError) console.error("copilot", e.code, e.httpStatus);
      else console.error(e);
      return { text: "", error: "The AI copilot is unavailable right now. Try again shortly." };
    }
  });
