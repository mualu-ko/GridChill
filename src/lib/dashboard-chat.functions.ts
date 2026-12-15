import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { answerDashboardQuestion } from "./dashboard-chat.server";
import { BriefingError } from "./gridchill/briefing.server";

const dashboardChatInput = z.object({
  context: z.string().min(2).max(65000),
  messages: z
    .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().min(1).max(2000) }))
    .min(1)
    .max(12),
});

/** Public simulator helper; contains no account data or access to equipment. */
export const askDashboardHelper = createServerFn({ method: "POST" })
  .inputValidator((data) => dashboardChatInput.parse(data))
  .handler(async ({ data }): Promise<{ text: string; error: string | null }> => {
    try {
      return { text: await answerDashboardQuestion(data.context, data.messages), error: null };
    } catch (error) {
      console.error("GridChill guide failed", {
        status: error instanceof BriefingError ? error.status : null,
        reason:
          error instanceof BriefingError ? "provider_rejected" : "no_answer_or_transport_failure",
      });
      return {
        text: "",
        error:
          "The helper could not answer right now. Your question is kept; try again when the service is available.",
      };
    }
  });
