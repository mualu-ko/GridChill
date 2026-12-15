import { afterEach, describe, expect, it, vi } from "vitest";
import { answerDashboardQuestion } from "../lib/dashboard-chat.server";
import { writeBriefing } from "../lib/gridchill/briefing.server";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("short Anthropic explanations", () => {
  it.each(["guide", "briefing"])("reserves the %s budget for a visible answer", async (kind) => {
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    const fetchMock = vi.fn(async (_url: unknown, init: RequestInit) => {
      const request = JSON.parse(String(init.body));
      expect(request.model).toBe("claude-sonnet-5-5");
      expect(request.max_tokens).toBe(500);
      expect(request.thinking).toEqual({ type: "between_tools" });
      return Response.json({
        content: [{ type: "text", text: "Stored cooling lets the room pause safely." }],
      });
    });
    vi.stubGlobal("fetch", fetchMock);
    const result =
      kind === "guide"
        ? await answerDashboardQuestion("{}", [{ role: "user", content: "Explain banked cooling" }])
        : await writeBriefing({});
    expect(result).toBe("Stored cooling lets the room pause safely.");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
