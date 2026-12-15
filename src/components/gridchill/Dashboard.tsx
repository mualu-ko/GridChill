import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { ClientOnly } from "@tanstack/react-router";
import { useDashboardSession } from "./DashboardSession";
import { FloatingChat } from "./FloatingChat";
import { dashboardContext } from "@/lib/dashboard-context";
import { AlertTriangle, CloudSun, ShieldCheck } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { FACILITY_SCENARIOS } from "@/lib/facility-scenarios";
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
  aggregateHub,
  HUB_PRESETS,
  type CommodityId,
} from "@/lib/sim";
import { fetchWeather, LOCATIONS, type LocationId } from "@/lib/weather";
import { Logo } from "@/components/gridchill/Logo";
import { KpiCards } from "@/components/gridchill/KpiCards";
import { UtilityValue } from "./UtilityValue";
import { FormulaDetails } from "./FormulaDetails";
import { BenchmarkPanel } from "@/components/gridchill/BenchmarkPanel";
import { FleetChart, RoomCharts } from "@/components/gridchill/RoomChart";
import { Copilot } from "@/components/gridchill/Copilot";
import { ThemeToggle } from "@/components/gridchill/ThemeToggle";
import { fmt } from "@/components/gridchill/format";

const tierClass = { High: "text-primary", Medium: "text-info", Low: "text-warning" } as const;

export function Dashboard() {
  const {
    portal,
    setPortal,
    loc,
    setLoc,
    commodityId,
    setCommodityId,
    stress,
    setStress,
    hubRoomCount,
    setHubRoomCount,
    hubRoomInput,
    setHubRoomInput,
    presetId,
    setPresetId,
  } = useDashboardSession();
  const preset = HUB_PRESETS.find((p) => p.id === presetId);
  const quickScenario = FACILITY_SCENARIOS.find((p) => p.id === presetId);
  const validHubRoomInput = Number.isSafeInteger(Number(hubRoomInput)) && Number(hubRoomInput) > 0;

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
  const fleetSizeFactor = quickScenario?.fleetSizeFactor ?? 1;
  const fleet = useMemo(
    () => simulateFleet(weather, stress, fleetSizeFactor),
    [weather, stress, fleetSizeFactor],
  );
  // A preset's size factor only applies to the commodity it was calibrated for.
  const sizeFactor =
    quickScenario?.commodity === commodityId
      ? quickScenario.hubSizeFactor
      : preset && preset.commodity === commodityId
        ? preset.sizeFactor
        : 1;
  const sizeNote =
    sizeFactor === 1
      ? "identical model rooms"
      : `model rooms, each ${fmt(sizeFactor, 1)}× the model room's floor area`;
  const hub = useMemo(
    () => aggregateHub(room, hubRoomCount, sizeFactor),
    [room, hubRoomCount, sizeFactor],
  );
  const locLabel = LOCATIONS[loc].label;
  const activeKpis = portal === "operator" ? hub.kpis : fleet.kpis;
  const summary =
    portal === "operator"
      ? `Whole cold hub at ${locLabel}: ${hubRoomCount} ${commodity.label} ${sizeNote}, not measured site telemetry. Hub totals ${JSON.stringify(hub.kpis)}; hub monthly energy ${JSON.stringify(hub.energy)}. Weather ${weather.live ? "Open-Meteo" : "synthetic Nairobi fallback"}. Per-room exact thermal model: 5-minute steps, second day of two simulated days. ${JSON.stringify({ commodity: room.result.commodity, stressTest: stress, gridchillSafe: room.result.gridchillSafe, fixedTimerBreached: room.result.fixedTimerBreached, rideThroughHours: room.result.rideThroughHours })}`
      : `Illustrative fleet at ${locLabel}: 60 rooms, 20 identical model rooms per commodity. Stress ${stress}. Each room uses the exact thermal engine with alternating 30-minute shed slots, maximum 120 minutes intentional shedding, and a forecast safety guard. No fleet-specific waves or staggered restart logic. AI rooms breached: ${fleet.breaches}. Utility scenario value: ${JSON.stringify(fleet.accounting.utility)}. Net utility margin at (38-21) KES/relieved peak kWh plus 10.5 KES/additional night kWh, daily times 30. Assumed curtailed supply, not verified utility profit. Operator metrics (distinct from utility value): ${JSON.stringify(fleet.kpis)}.`;
  const fallback = {
    decision: [
      "Pre-cool overnight at 10.5 KES/kWh, then pre-chill again from 16:00 before the evening peak.",
      "Alternate 30-minute shed slots from 18:00–22:00, up to 120 minutes total; cut shedding short when the forecast reaches the safety guard.",
      `${activeKpis.safe ? "AI stayed within the safe band in this simulation." : "AI breached the safe band — do not dispatch this scenario."} Fixed timer ${activeKpis.fixedTimerBreached ? "breached" : "stayed safe"}. ${portal === "operator" ? `Modelled compressor energy-charge reduction ${fmt(activeKpis.savedPct, 1)}% (KES ${fmt(activeKpis.monthlySavedKes)} over 30 repeated model days), not a whole-facility bill saving.` : `Net utility scenario value KES ${fmt(fleet.accounting.utility.netMonthlyKes)}/month from peak margin relief and additional night sales; not verified KPLC profit.`}`,
    ],
    alert: `GridChill: ${portal === "operator" ? `${hubRoomCount}-room ${commodity.label} hub` : "60 model rooms"}. Pre-cool 22:00–06:00; guarded rotating shed 18:00–22:00. ${activeKpis.safe ? "Simulated AI safe." : "Safety breach: do not dispatch."} ${portal === "operator" ? `Modelled compressor energy-charge reduction KES ${fmt(activeKpis.monthlySavedKes / 30)}/day, not measured bill savings.` : `Utility scenario value KES ${fmt(fleet.accounting.utility.netMonthlyKes / 30)}/day, not verified profit.`} Preview only.`,
  };

  return (
    <div className="gc-app min-h-screen">
      <header className="gc-header border-b border-border bg-card">
        <div className="gc-header-inner mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-3 px-4 py-3">
          <div className="flex min-w-0 items-center gap-3">
            <Logo className="h-8 w-8" />
            <div>
              <p className="gc-brand font-display text-2xl font-semibold leading-none tracking-tight text-foreground">
                GridChill
              </p>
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
            <p>
              Shift refrigeration demand into lower-cost hours while keeping stored goods inside
              their safe temperature band.
            </p>
          </div>
          <div className="gc-data-provenance" aria-label="Data provenance">
            <span className="gc-source-mark" aria-hidden="true" />
            <div>
              <strong>Simulation environment</strong>
              <span>
                {weather.live
                  ? "Open-Meteo weather · simulated room telemetry"
                  : "Offline weather profile · simulated room telemetry"}
              </span>
            </div>
          </div>
        </section>

        <section
          aria-label="Quick facility scenarios"
          className="rounded-md border border-border bg-card p-4"
        >
          <h2 className="text-sm font-semibold">Quick facility scenarios</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {FACILITY_SCENARIOS.map((p) => (
              <Button
                key={p.id}
                variant={presetId === p.id ? "default" : "outline"}
                aria-pressed={presetId === p.id}
                onClick={() => {
                  setPresetId(p.id);
                  setLoc(p.location);
                  setCommodityId(p.commodity);
                  setHubRoomCount(p.rooms);
                  setHubRoomInput(String(p.rooms));
                }}
              >
                {p.label}
              </Button>
            ))}
            <Button variant="ghost" onClick={() => setPresetId("custom")}>
              Use unscaled model rooms
            </Button>
          </div>
          <p className="mt-3 text-xs text-muted-foreground">
            {quickScenario
              ? `${quickScenario.rooms}-room reference site · ${quickScenario.referencePeakKw} kW nominal baseline compressor electrical peak on synthetic weather. ${portal === "vpp" ? `The 60-room fleet represents ${60 / quickScenario.rooms} equivalent-size sites (${quickScenario.fleetReferencePeakKw} kW nominal fleet peak), across three commodities.` : "The operator model uses the site's reference room count and commodity."}`
              : "Choose an illustrative facility size; no real site is connected."}{" "}
            Size scaling only, not physics calibration. Forecast and stress peaks can differ.
            Dispatch remains the exact original model, without extra waves or staggered restarts.
          </p>
        </section>
        <section
          className="gc-safety-banner"
          role={activeKpis.safe ? "status" : "alert"}
          aria-live={activeKpis.safe ? "polite" : "assertive"}
        >
          <div
            className={`gc-safety-symbol ${activeKpis.safe ? "is-safe" : "is-critical"}`}
            aria-hidden="true"
          >
            {activeKpis.safe ? <ShieldCheck /> : <AlertTriangle />}
          </div>
          <div className="gc-safety-copy">
            <p className="gc-overline">
              {activeKpis.safe ? "SAFETY CHECK · SIMULATED" : "OPERATOR ATTENTION · SIMULATED"}
            </p>
            <h2>
              {activeKpis.safe
                ? "AI schedule remains inside the modelled safe band"
                : "Safety limit breached in this scenario"}
            </h2>
            <p>
              {activeKpis.safe
                ? "The current GridChill strategy passes the model's commodity temperature constraint. This is not a live equipment confirmation."
                : "Do not dispatch this scenario. Review the temperature trace and stress-test conditions before considering any operational use."}
            </p>
          </div>
          <div className="gc-safety-reading">
            {portal === "operator" ? (
              <>
                <strong>{fmt(room.ai.temp[room.ai.temp.length - 1] ?? 0, 1)}°C</strong>
                <span>Representative room temperature</span>
                <small>
                  {fmt(hub.ai[hub.ai.length - 1] ?? 0, 1)} kW whole-hub compressors · {hubRoomCount}{" "}
                  {sizeNote}
                </small>
              </>
            ) : (
              <>
                <strong>{fleet.breaches}</strong>
                <span>Model rooms breached</span>
                <small>Of 60 illustrative rooms</small>
              </>
            )}
          </div>
        </section>
        <section
          className="gc-controls grid gap-5 rounded-md border border-border bg-card p-5 lg:grid-cols-3"
          aria-label="Simulation controls"
        >
          <div className="space-y-2">
            <Label htmlFor="location-select">Location</Label>
            <Select
              value={loc}
              onValueChange={(v) => {
                const id = v as LocationId;
                setLoc(id);
                setCommodityId(LOCATIONS[id].commodity);
                if (quickScenario && quickScenario.commodity !== LOCATIONS[id].commodity)
                  setPresetId("custom");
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
              onValueChange={(v) => {
                setCommodityId(v as CommodityId);
                if (
                  (preset && preset.commodity !== v) ||
                  (quickScenario && quickScenario.commodity !== v)
                )
                  setPresetId("custom");
              }}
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
          </div>

          <div className="space-y-4">
            {portal === "operator" && (
              <div className="space-y-2">
                <Label>Facility size</Label>
                <Select
                  value={presetId}
                  onValueChange={(v) => {
                    setPresetId(v);
                    const scenario = FACILITY_SCENARIOS.find((p) => p.id === v);
                    if (scenario) {
                      setLoc(scenario.location);
                      setCommodityId(scenario.commodity);
                      setHubRoomCount(scenario.rooms);
                      setHubRoomInput(String(scenario.rooms));
                      return;
                    }
                    const next = HUB_PRESETS.find((p) => p.id === v);
                    if (!next) return;
                    setCommodityId(next.commodity);
                    setHubRoomCount(next.rooms);
                    setHubRoomInput(String(next.rooms));
                  }}
                >
                  <SelectTrigger aria-label="Facility size">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="custom">Custom · model room × room count</SelectItem>
                    {HUB_PRESETS.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.label}
                      </SelectItem>
                    ))}
                    {FACILITY_SCENARIOS.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {preset && sizeFactor !== 1 && (
                  <p className="text-xs text-muted-foreground">
                    Each room's energy and power are scaled {fmt(sizeFactor, 1)}× toward the
                    research size. Not a measured site or independent validation.
                  </p>
                )}
                <Label htmlFor="hub-room-count">Cold rooms in this hub</Label>
                <Input
                  id="hub-room-count"
                  type="number"
                  min={1}
                  step={1}
                  value={hubRoomInput}
                  aria-invalid={!validHubRoomInput}
                  aria-describedby="hub-room-help"
                  onChange={(e) => {
                    setHubRoomInput(e.currentTarget.value);
                    const value = e.currentTarget.valueAsNumber;
                    if (Number.isSafeInteger(value) && value > 0) setHubRoomCount(value);
                  }}
                />
                {!validHubRoomInput && (
                  <p className="text-xs text-destructive" role="alert">
                    Enter a positive whole number. Totals still show the last valid count of{" "}
                    {hubRoomCount} rooms.
                  </p>
                )}
                <p id="hub-room-help" className="text-xs text-muted-foreground">
                  Whole-hub totals use this many identical rooms and the selected size. No real hub
                  is connected.
                </p>
              </div>
            )}
            <p className="text-sm text-muted-foreground">
              Charts show one modelled day in 5-minute steps, after a warm-up day lets temperatures
              settle. Not live readings.
            </p>
            <div className="flex items-center gap-3 border-t border-border pt-3">
              <Switch id="stress" checked={stress} onCheckedChange={setStress} />
              <Label htmlFor="stress" className="text-sm leading-snug">
                Stress test: heatwave and heavy door opening
              </Label>
            </div>
          </div>
        </section>

        <section
          className="rounded-md border border-border bg-card p-4"
          aria-label="How to read this dashboard"
        >
          <h2 className="text-sm font-semibold">Why compare with a thermostat?</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            A baseline thermostat switches cooling on when the room warms up, any time of day.
            GridChill pre-cools in cheaper hours and pauses safely during the evening peak. Lower
            charges can come from timing, not less electricity; savings are not guaranteed.
          </p>
          <p className="mt-2 text-xs text-muted-foreground">
            {portal === "operator"
              ? `Main totals: ${hubRoomCount} rooms. Detail charts: one unscaled model room.`
              : "All totals and the load chart: 60 rooms, 20 per commodity."}{" "}
            Money and energy totals are a modelled month (30 repeated days), not a year. Graphs
            follow the model, not measured equipment.
          </p>
        </section>

        <div className="gc-section-heading">
          <div>
            <h2>{portal === "operator" ? "Whole cold hub performance" : "Fleet performance"}</h2>
            <p>
              {portal === "operator"
                ? `${hubRoomCount} ${commodity.label.toLowerCase()} ${sizeNote} · whole-hub refrigeration totals, with representative room detail below.`
                : "Illustrative aggregation of 60 model rooms across three commodity profiles."}
            </p>
          </div>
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
              k={hub.kpis}
              energy={hub.energy}
              scope={`WHOLE COLD HUB · ${hubRoomCount} ROOMS · 30-DAY ESTIMATE`}
              scale={`${hubRoomCount} ${commodity.label.toLowerCase()} ${sizeNote}. Percentage and ride-through are not multiplied.`}
            />
            <BenchmarkPanel preset={preset} commodity={commodityId} hub={hub} stress={stress} />
            <FormulaDetails accounting={hub.accounting} />
            <FleetChart
              baseline={hub.baseline}
              naive={hub.naive}
              ai={hub.ai}
              title={`Whole-hub compressor load · ${hubRoomCount} rooms (kW)`}
              note="One modelled day · total across the selected rooms and size. No staggered restarts or load diversity."
            />
            <section
              className="rounded-md border border-border bg-card p-4"
              aria-label="Per-room comparison"
            >
              <h3 className="text-base font-semibold">Representative room detail</h3>
              <p className="mt-2 text-sm text-muted-foreground">
                Single unscaled {commodity.label.toLowerCase()} model room: KES{" "}
                {fmt(room.kpis.monthlySavedKes)}/month (30 days). Whole hub: KES{" "}
                {fmt(hub.kpis.monthlySavedKes)}/month across {hubRoomCount} size-scaled rooms.
                Charts below show one unscaled room for one day.
              </p>
            </section>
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
            <UtilityValue accounting={fleet.accounting} kpis={fleet.kpis} />
            <FleetChart
              baseline={fleet.baseline}
              naive={fleet.naive}
              ai={fleet.ai}
              note="One modelled day · 60 rooms, 20 per commodity. Original guarded 30-minute pauses; no independent fleet waves or staggered restarts. Load is not forced to a 50% target."
            />
            <p className="gc-fleet-limit">
              Fleet telemetry is simulated. No individual cold-room devices are connected, and
              room-level live status is not available in this prototype.
            </p>
          </>
        )}

        <Copilot
          key={summary}
          summary={`${summary} Financial scope: compressor energy charges only, not a whole-facility bill. Thirty repeats of one model day; no measured customer data or facility calibration. Excludes auxiliary loads, electric defrost, taxes, levies and demand charges. Research benchmarks do not validate these savings; do not promise a 15–20% reduction.`}
          fallback={fallback}
        />

        <footer className="gc-footer border-t border-border pt-4 pb-6 text-sm text-muted-foreground">
          Simulation only · Demo rates: KES 10.5/kWh at 22:00–06:00; KES 21 otherwise. Not a
          verified tariff or full electricity bill.
          {portal === "vpp" &&
            " Utility scenario assumptions: customer standard 21.0 KES/kWh (06:00–22:00); off-peak 10.5 (22:00–06:00, 50% ToU discount); avoided thermal/HFO 38.0 (18:00–22:00); curtailed-night geothermal opportunity 10.5 KES/kWh. Not independently verified KPLC rates or costs."}
        </footer>
      </main>
      <ClientOnly>
        <FloatingChat
          context={JSON.stringify(
            dashboardContext({
              portal,
              location: locLabel,
              weatherSource: weather.live ? "Open-Meteo forecast" : "Synthetic weather",
              stress,
              commodity: commodityId,
              preset,
              room,
              hub,
              fleet,
              quickScenario,
            }),
          )}
          screenLabel={`${portal === "operator" ? `${hubRoomCount}-room hub` : "60-room fleet"} · ${locLabel}${stress ? " · stress test" : ""}`}
        />
      </ClientOnly>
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
