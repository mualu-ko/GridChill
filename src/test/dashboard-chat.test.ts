import { afterEach, describe, expect, it, vi } from "vitest";
import { answerDashboardQuestion, APP_ONLY_REPLY } from "../lib/dashboard-chat.server";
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
      if (kind === "guide") {
        expect(request.output_config.format.type).toBe("json_schema");
        expect(request.output_config.format.schema.required).toEqual(["inScope", "answer"]);
      }
      return Response.json({
        content: [
          {
            type: "text",
            text:
              kind === "guide"
                ? JSON.stringify({
                    inScope: true,
                    answer: "Stored cooling lets the room pause safely.",
                  })
                : "Stored cooling lets the room pause safely.",
          },
        ],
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

describe("app-only guide boundary", () => {
  it("replaces an out-of-scope response with the fixed app-only exit", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: unknown, init: RequestInit) => {
        const request = JSON.parse(String(init.body));
        expect(request.system).toContain("APP-ONLY BOUNDARY");
        expect(request.system).toContain("answer ONLY the app part");
        return Response.json({
          content: [
            {
              type: "text",
              text: JSON.stringify({
                inScope: false,
                answer: "This unrelated content must not reach the visitor.",
              }),
            },
          ],
        });
      }),
    );
    expect(
      await answerDashboardQuestion("{}", [{ role: "user", content: "Write me a cake recipe" }]),
    ).toBe(APP_ONLY_REPLY);
  });

  it.each([
    "A general answer without a scope decision",
    '{"answer":"Unclassified answer"}',
    '{"inScope":"true","answer":"Wrong decision type"}',
    '{"inScope":true,"answer":""}',
  ])("does not display an invalid scope response: %s", async (text) => {
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json({ content: [{ type: "text", text }] })),
    );
    await expect(
      answerDashboardQuestion("{}", [{ role: "user", content: "Help" }]),
    ).rejects.toThrow();
  });
});
