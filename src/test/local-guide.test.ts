import { afterEach, describe, expect, it, vi } from "vitest";
import { localGuideAnswer, APP_ONLY_REPLY } from "@/lib/local-guide";
import { respondDashboardQuestion } from "@/lib/dashboard-chat.server";
const context = JSON.stringify({
  roomCount: 10,
  kpis: {
    nightThermalKwh: 147,
    eveningKwShed: 13,
    rideThroughHours: 4.8,
    safe: true,
    monthlySavedKes: 19120,
  },
  benchmark: { baselineEnergyStatus: "Below range", baselinePeakStatus: "Above range" },
  dispatch: {
    description: "Guarded 30-minute pauses at 18:00–22:00.",
    restart: "No staggered restarts enabled.",
  },
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
describe("Context-aware local guide", () => {
  it("explains current thermal bank, schedule and benchmark statuses", () => {
    const answer = localGuideAnswer(
      context,
      "Explain thermal banked, shedding and research benchmarks",
    );
    expect(answer).toContain("147 kWh_th");
    expect(answer).toContain("18:00–22:00");
    expect(answer).toContain("Below range");
    expect(answer).toContain("Above range");
    expect(answer).toContain("Local explanation (AI unavailable)");
  });
  it("changes with the active screen rather than using fixed metrics", () => {
    expect(
      localGuideAnswer(context.replace("147", "294"), "Explain thermal energy banked"),
    ).toContain("294 kWh_th");
  });
  it("declines unrelated questions even when the provider is unavailable", () => {
    expect(localGuideAnswer(context, "Write a cake recipe about GridChill")).toBe(APP_ONLY_REPLY);
    expect(localGuideAnswer(context, "Who won the football final?")).toBe(APP_ONLY_REPLY);
  });
  it("answers ordinary savings questions locally", () => {
    const answer = localGuideAnswer(context, "What are my savings?");
    expect(answer).toContain("19,120");
    expect(answer).toContain("monthly savings / 30");
    expect(answer).not.toBe(APP_ONLY_REPLY);
  });
  it("answers utility margin questions with current utility values", () => {
    const utilityContext = JSON.stringify({
      roomCount: 60,
      utilityValue: {
        netMonthlyKes: 33000,
        avoidedThermalMonthlyKes: 20400,
        geothermalMonthlyKes: 12600,
        nightGeothermalKwhAbsorbed: 40,
      },
    });
    const answer = localGuideAnswer(utilityContext, "Explain utility margin");
    expect(answer).toContain("33,000");
    expect(answer).toContain("20,400");
    expect(answer).toContain("12,600");
    expect(answer).not.toBe(APP_ONLY_REPLY);
  });
  it.each(["missing key", "provider failure"])(
    "returns a local explanation on %s",
    async (kind) => {
      vi.stubEnv("ANTHROPIC_API_KEY", kind === "missing key" ? "" : "test-key");
      const fetchMock = vi.fn(async () => new Response("", { status: 503 }));
      vi.stubGlobal("fetch", fetchMock);
      const result = await respondDashboardQuestion(context, [
        { role: "user", content: "Explain thermal energy banked" },
      ]);
      expect(result.source).toBe("local");
      expect(result.error).toBeNull();
      expect(result.text).toContain("147 kWh_th");
      expect(fetchMock).toHaveBeenCalledTimes(kind === "missing key" ? 0 : 1);
    },
  );
});
