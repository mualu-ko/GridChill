import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { respondDashboardQuestion } from "./dashboard-chat.server";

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
  .handler(async ({ data }) => respondDashboardQuestion(data.context, data.messages));
