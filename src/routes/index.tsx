import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { AlertTriangle, CloudSun, ShieldCheck } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  COMMODITIES,
  fallbackWeather,
  simulateFleet,
  simulateDashboard,
  type CommodityId,
} from "@/lib/sim";
import { fetchWeather, LOCATIONS, type LocationId } from "@/lib/weather";
import { Logo } from "@/components/gridchill/Logo";
import { KpiCards } from "@/components/gridchill/KpiCards";
import { FleetChart, RoomCharts } from "@/components/gridchill/RoomChart";
import { Copilot } from "@/components/gridchill/Copilot";
import { ThemeToggle } from "@/components/gridchill/ThemeToggle";
import { fmt } from "@/components/gridchill/format";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "GridChill AI — Cold-room Virtual Power Plant for Kenya" },
      {
        name: "description",
        content:
          "Turn Kenyan cold rooms into a thermal battery: pre-cool on night geothermal, shed the 7 PM peak, never breach the safe band.",
      },
      { property: "og:title", content: "GridChill AI — Cold-room VPP" },
      {
        property: "og:description",
        content: "AI thermal-battery control for Kenyan commercial cold rooms.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const tierClass = { High: "text-primary", Medium: "text-info", Low: "text-warning" } as const;

function Index() {
  const [portal, setPortal] = useState<"operator" | "vpp">("operator");
  const [loc, setLoc] = useState<LocationId>("naivasha");
  const [commodityId, setCommodityId] = useState<CommodityId>("cut_roses");
  const [stress, setStress] = useState(false);

  const wq = useQuery({
    queryKey: ["weather", loc],
    queryFn: () => fetchWeather(loc),
    staleTime: 30 * 60_000,
  });
  const weather = useMemo(
    () => wq.data ?? { ...fallbackWeather(LOCATIONS[loc].lat), live: false },
    [wq.data, loc],
  );

  const commodity = COMMODITIES[commodityId];
  const room = useMemo(
    () => simulateDashboard(commodityId, weather, stress),
    [commodityId, weather, stress],
  );
  const fleet = useMemo(() => simulateFleet(weather, stress), [weather, stress]);
  const locLabel = LOCATIONS[loc].label;
  const activeKpis = portal === "operator" ? room.kpis : fleet.kpis;
  const summary =
    portal === "operator"
      ? `Single room at ${locLabel}. Weather ${weather.live ? "Open-Meteo" : "synthetic Nairobi fallback"}. Exact thermal model: 5-minute steps, second day of two simulated days. ${JSON.stringify({ commodity: room.result.commodity, stressTest: stress, savings: room.result.savings, gridchillSafe: room.result.gridchillSafe, fixedTimerBreached: room.result.fixedTimerBreached, eveningKwShifted: room.result.eveningKwShifted, rideThroughHours: room.result.rideThroughHours, modes: Object.fromEntries(Object.entries(room.result.modes).map(([id, { tempTraceC: _t, powerTraceKw: _p, ...metrics }]) => [id, metrics])) })}`
      : `Illustrative fleet at ${locLabel}: 60 rooms, 20 identical model rooms per commodity. Stress ${stress}. Each room uses the exact thermal engine with alternating 30-minute shed slots, maximum 120 minutes intentional shedding, and a forecast safety guard. No fleet-specific waves or staggered restart logic. AI rooms breached: ${fleet.breaches}. Metrics: ${JSON.stringify(fleet.kpis)}. Tariff 10.5 KES/kWh 22:00–06:00, 21 otherwise.`;
  const fallback = {
    decision: [
      "Pre-cool overnight at 10.5 KES/kWh, then pre-chill again from 16:00 before the evening peak.",
      "Alternate 30-minute shed slots from 18:00–22:00, up to 120 minutes total; cut shedding short when the forecast reaches the safety guard.",
      `${activeKpis.safe ? "AI stayed within the safe band in this simulation." : "AI breached the safe band — do not dispatch this scenario."} Fixed timer ${activeKpis.fixedTimerBreached ? "breached" : "stayed safe"}. Modelled compressor energy-charge reduction ${fmt(activeKpis.savedPct, 1)}% (KES ${fmt(activeKpis.monthlySavedKes)} over 30 repeated model days), not a whole-facility bill saving.`,
    ],
    alert: `GridChill: ${portal === "operator" ? commodity.label : "60 model rooms"}. Pre-cool 22:00–06:00; guarded rotating shed 18:00–22:00. ${activeKpis.safe ? "Simulated AI safe." : "Safety breach: do not dispatch."} Modelled compressor energy-charge reduction KES ${fmt(activeKpis.monthlySavedKes / 30)}/day, not measured bill savings. Preview only.`,
  };

  return (
    <div className="gc-app min-h-screen">
      <header className="gc-header border-b border-border bg-card">
        <div className="gc-header-inner mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-3 px-4 py-3">
          <div className="flex min-w-0 items-center gap-3">
            <Logo className="h-8 w-8" />
            <div>
              <p className="gc-brand font-display text-2xl font-semibold leading-none tracking-tight text-foreground">GridChill</p>
              <p className="mt-1 text-xs text-muted-foreground">THERMAL ENERGY CONTROL · KENYA</p>
            </div>
          </div>
          <div className="ml-auto flex flex-wrap items-center justify-end gap-x-5 gap-y-2">
            <div className="pb-2">
              <ThemeToggle />
            </div>
            <div aria-label="Workspace" className="gc-workspace-switch flex gap-1">
              <PortalTab
                active={portal === "operator"}
                onClick={() => setPortal("operator")}
                label="Cold hub operator"
              />
              <PortalTab
                active={portal === "vpp"}
                onClick={() => setPortal("vpp")}
                label="Kenya Power aggregator"
              />
            </div>
          </div>
        </div>
      </header>

      <main className="gc-main mx-auto max-w-7xl space-y-6 px-4 py-6">
        <section className="gc-intro" aria-labelledby="page-title">
          <div className="min-w-0">
            <p className="gc-overline">THERMAL OPERATIONS / KENYA</p>
            <h1 id="page-title">Cold storage. Smarter load.</h1>
            <p>Shift refrigeration demand into lower-cost hours while keeping stored goods inside their safe temperature band.</p>
          </div>
          <div className="gc-data-provenance" aria-label="Data provenance">
            <span className="gc-source-mark" aria-hidden="true" />
            <div><strong>Simulation environment</strong><span>{weather.live ? "Open-Meteo weather · simulated room telemetry" : "Offline weather profile · simulated room telemetry"}</span></div>
          </div>
        </section>
        <section className="gc-safety-banner" role={activeKpis.safe ? "status" : "alert"} aria-live={activeKpis.safe ? "polite" : "assertive"}>
          <div className={`gc-safety-symbol ${activeKpis.safe ? "is-safe" : "is-critical"}`} aria-hidden="true">
            {activeKpis.safe ? <ShieldCheck /> : <AlertTriangle />}
          </div>
          <div className="gc-safety-copy">
            <p className="gc-overline">{activeKpis.safe ? "SAFETY CHECK · SIMULATED" : "OPERATOR ATTENTION · SIMULATED"}</p>
            <h2>{activeKpis.safe ? "AI schedule remains inside the modelled safe band" : "Safety limit breached in this scenario"}</h2>
            <p>{activeKpis.safe ? "The current GridChill strategy passes the model's commodity temperature constraint. This is not a live equipment confirmation." : "Do not dispatch this scenario. Review the temperature trace and stress-test conditions before considering any operational use."}</p>
          </div>
          <div className="gc-safety-reading">
            {portal === "operator" ? <><strong>{fmt(room.ai.temp[room.ai.temp.length - 1] ?? 0, 1)}°C</strong><span>Modelled room temperature</span><small>{fmt(room.ai.kw[room.ai.kw.length - 1] ?? 0, 1)} kW compressor · {fmt(commodity.hi - room.ai.maxTemp, 1)}°C below safe ceiling</small></> : <><strong>{fleet.breaches}</strong><span>Model rooms breached</span><small>Of 60 illustrative rooms</small></>}
          </div>
        </section>
        <section className="gc-controls grid gap-5 rounded-md border border-border bg-card p-5 lg:grid-cols-3" aria-label="Simulation controls">
          <div className="space-y-2">
            <Label htmlFor="location-select">Location</Label>
            <Select
              value={loc}
              onValueChange={(v) => {
                const id = v as LocationId;
                setLoc(id);
                setCommodityId(LOCATIONS[id].commodity);
              }}
            >
              <SelectTrigger id="location-select" aria-label="Location">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.values(LOCATIONS).map((l) => (
                  <SelectItem key={l.id} value={l.id}>
                    {l.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
              <CloudSun className="h-3.5 w-3.5" />
              {wq.isPending
                ? "Fetching Open-Meteo forecast…"
                : weather.live
                  ? `Live forecast · ${fmt(Math.min(...weather.temp), 1)}–${fmt(Math.max(...weather.temp), 1)}°C`
                  : "Offline fallback weather profile"}
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="commodity-select">Commodity</Label>
            <Select
              value={commodityId}
              disabled={portal === "vpp"}
              onValueChange={(v) => setCommodityId(v as CommodityId)}
            >
              <SelectTrigger id="commodity-select" aria-label="Commodity">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.values(COMMODITIES).map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.label} ({c.lo}°C to {c.hi}°C)
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {portal === "operator" && (
              <span
                className={`block text-sm font-medium ${tierClass[room.result.flexibilityScore]}`}
              >
                {room.result.flexibilityScore} Flexibility · {fmt(room.result.rideThroughHours, 1)}{" "}
                h ride-through
              </span>
            )}
            <p className="text-sm text-muted-foreground">
              Pharma and vaccines (2–8°C) are excluded for regulatory safety.
            </p>
          </div>

          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Fixed model specifications · 5-minute steps · second simulated day. Cooling capacity:{" "}
              {portal === "operator" ? room.result.commodity.maxCoolingKw : "14–20"} kW thermal;
              electrical power varies with COP.
            </p>
            <div className="flex items-center gap-3 border-t border-border pt-3">
              <Switch id="stress" checked={stress} onCheckedChange={setStress} />
              <Label htmlFor="stress" className="text-sm leading-snug">
                Stress test: heatwave and heavy door opening
              </Label>
            </div>
          </div>
        </section>

        <div className="gc-section-heading">
          <div><h2>{portal === "operator" ? "Room performance" : "Fleet performance"}</h2><p>{portal === "operator" ? "Compare the thermal response and electrical demand of three control strategies." : "Illustrative aggregation of 60 model rooms across three commodity profiles."}</p></div>
          <span className="gc-model-label">MODEL OUTPUT · NOT LIVE CONTROL</span>
        </div>
        {portal === "operator" ? (
          <>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
              <StatusPill
                label="Baseline (24/7 Thermostat)"
                ok={!room.base.breach}
                text={`max ${fmt(room.base.maxTemp, 1)}°C`}
              />
              <StatusPill
                label="Fixed Timer (Naive Schedule)"
                ok={!room.timer.breach}
                text={
                  room.timer.breach
                    ? `SPOILAGE BREACH · ${fmt(room.timer.maxTemp, 1)}°C`
                    : `max ${fmt(room.timer.maxTemp, 1)}°C`
                }
              />
              <StatusPill
                label="GridChill AI (Model-Predictive Control)"
                ok={!room.ai.breach}
                text={`${room.ai.breach ? "SAFETY BREACH" : "safe"} · max ${fmt(room.ai.maxTemp, 1)}°C`}
              />
            </div>
            <KpiCards
              k={room.kpis}
              energy={room.energy}
              scale={`One fixed-spec ${commodity.label.toLowerCase()} model room · simulated tariff and COP`}
            />
            <RoomCharts c={commodity} base={room.base} timer={room.timer} ai={room.ai} />
          </>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
              <StatusPill label="Fleet" ok text="60 rooms · 20 per commodity" />
              <StatusPill
                label="Safety"
                ok={fleet.breaches === 0}
                text={
                  fleet.breaches === 0 ? "0 rooms breached" : `${fleet.breaches} rooms breached`
                }
              />
              <StatusPill label="Dispatch" ok text="30-minute rotating slots · forecast guard" />
            </div>
            <KpiCards k={fleet.kpis} energy={fleet.energy} scale="Aggregated across 60 illustrative model rooms · 20 per commodity; not a measured multi-room customer site" />
            <FleetChart baseline={fleet.baseline} naive={fleet.naive} ai={fleet.ai} />
            <p className="gc-fleet-limit">Fleet telemetry is simulated. No individual cold-room devices are connected, and room-level live status is not available in this prototype.</p>
          </>
        )}

        <Copilot key={summary} summary={`${summary} Financial scope: compressor energy charges only, not a whole-facility bill. Thirty repeats of one model day; no measured customer data or facility calibration. Excludes auxiliary loads, electric defrost, taxes, levies and demand charges. Research benchmarks do not validate these savings; do not promise a 15–20% reduction.`} fallback={fallback} />

        <footer className="gc-footer border-t border-border pt-4 pb-6 text-sm text-muted-foreground">
          Built to complement Kenya Power's 360 MW evening battery tender and to absorb curtailed
          night geothermal power. Assumed demo energy rates: 10.5 KES/kWh from 10 PM to 6 AM, 21.0 KES/kWh otherwise; not a verified customer tariff or full bill.
        </footer>
      </main>
    </div>
  );
}

function PortalTab({
  active,
  onClick,
  label,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`gc-workspace-tab min-h-11 rounded-sm px-3 text-sm font-medium transition-colors ${active ? "is-active" : "text-muted-foreground hover:text-foreground"}`}
    >
      {label}
    </button>
  );
}

function StatusPill({ label, ok, text }: { label: string; ok: boolean; text: string }) {
  return (
    <div
      className={`gc-status-line flex items-center gap-2 text-sm ${ok ? "text-foreground" : "font-semibold text-destructive"}`}
    >
      {ok ? (
        <ShieldCheck className="h-4 w-4 text-primary" />
      ) : (
        <AlertTriangle className="h-4 w-4" />
      )}
      <span className="text-muted-foreground">{label}:</span> <span>{text}</span>
    </div>
  );
}
