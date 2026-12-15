import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { AlertTriangle, CloudSun, Factory, Radio, ShieldCheck, Snowflake } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { COMMODITIES, fallbackWeather, simulateFleet, simulateDashboard, type CommodityId } from "@/lib/sim";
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
      { name: "description", content: "Turn Kenyan cold rooms into a thermal battery: pre-cool on night geothermal, shed the 7 PM peak, never breach the safe band." },
      { property: "og:title", content: "GridChill AI — Cold-room VPP" },
      { property: "og:description", content: "AI thermal-battery control for Kenyan commercial cold rooms." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const tierClass = { High: "bg-primary/15 text-primary", Medium: "bg-info/15 text-info", Low: "bg-warning/15 text-warning" } as const;

function Index() {
  const [portal, setPortal] = useState<"operator" | "vpp">("operator");
  const [loc, setLoc] = useState<LocationId>("naivasha");
  const [commodityId, setCommodityId] = useState<CommodityId>("cut_roses");
  const [stress, setStress] = useState(false);

  const wq = useQuery({ queryKey: ["weather", loc], queryFn: () => fetchWeather(loc), staleTime: 30 * 60_000 });
  const weather = wq.data ?? { ...fallbackWeather(LOCATIONS[loc].lat), live: false };

  const commodity = COMMODITIES[commodityId];
  const room = useMemo(() => simulateDashboard(commodityId, weather, stress), [commodityId, weather, stress]);
  const fleet = useMemo(() => simulateFleet(weather, stress), [weather, stress]);
  const locLabel = LOCATIONS[loc].label;
  const activeKpis = portal === "operator" ? room.kpis : fleet.kpis;
  const summary = portal === "operator"
    ? `Single room at ${locLabel}. Weather ${weather.live ? "Open-Meteo" : "synthetic Nairobi fallback"}. Exact thermal model: 5-minute steps, second day of two simulated days. ${JSON.stringify({ commodity: room.result.commodity, stressTest: stress, savings: room.result.savings, gridchillSafe: room.result.gridchillSafe, fixedTimerBreached: room.result.fixedTimerBreached, eveningKwShifted: room.result.eveningKwShifted, rideThroughHours: room.result.rideThroughHours, modes: Object.fromEntries(Object.entries(room.result.modes).map(([id, { tempTraceC: _t, powerTraceKw: _p, ...metrics }]) => [id, metrics])) })}`
    : `Illustrative fleet at ${locLabel}: 60 rooms, 20 identical model rooms per commodity. Stress ${stress}. Each room uses the exact thermal engine with alternating 30-minute shed slots, maximum 120 minutes intentional shedding, and a forecast safety guard. No fleet-specific waves or staggered restart logic. AI rooms breached: ${fleet.breaches}. Metrics: ${JSON.stringify(fleet.kpis)}. Tariff 10.5 KES/kWh 22:00–06:00, 21 otherwise.`;
  const fallback = {
    decision: [
      "Pre-cool overnight at 10.5 KES/kWh, then pre-chill again from 16:00 before the evening peak.",
      "Alternate 30-minute shed slots from 18:00–22:00, up to 120 minutes total; cut shedding short when the forecast reaches the safety guard.",
      `${activeKpis.safe ? "AI stayed within the safe band in this simulation." : "AI breached the safe band — do not dispatch this scenario."} Fixed timer ${activeKpis.fixedTimerBreached ? "breached" : "stayed safe"}. Saving ${fmt(activeKpis.savedPct, 1)}% (KES ${fmt(activeKpis.monthlySavedKes)}/month).`,
    ],
    alert: `GridChill: ${portal === "operator" ? commodity.label : "60 model rooms"}. Pre-cool 22:00–06:00; guarded rotating shed 18:00–22:00. ${activeKpis.safe ? "Simulated AI safe." : "Safety breach: do not dispatch."} Estimated saving KES ${fmt(activeKpis.monthlySavedKes / 30)}/day. Preview only.`,
  };

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-20 border-b border-border bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-4 py-3">
          <div className="flex items-center gap-2">
            <Logo className="h-9 w-9" />
            <div>
              <p className="text-lg font-bold leading-none text-foreground">GridChill <span className="text-primary">AI</span></p>
              <p className="text-[11px] text-muted-foreground">Thermal-battery VPP for Kenyan cold rooms</p>
            </div>
          </div>
          <div className="order-3 w-full rounded-lg border border-border bg-card px-3 py-1.5 text-[11px] text-muted-foreground">
            <span className="font-semibold text-foreground">Data Transparency · </span>
            <span className="text-primary">Weather: Open-Meteo when available</span> | <span className="text-warning">Simulated: Thermal Physics & Room Telemetry</span>
          </div>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <ThemeToggle />
            <div role="tablist" aria-label="Portal" className="flex rounded-lg border border-border bg-card p-1">
              <PortalTab active={portal === "operator"} onClick={() => setPortal("operator")} icon={<Snowflake className="h-4 w-4" />} label="Cold Hub Operator Portal" />
              <PortalTab active={portal === "vpp"} onClick={() => setPortal("vpp")} icon={<Radio className="h-4 w-4" />} label="Kenya Power VPP Aggregator" />
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-5 px-4 py-6">
        <section className="grid gap-4 rounded-xl border border-border bg-card p-4 lg:grid-cols-3">
          <div className="space-y-2">
            <Label>Location</Label>
            <Select value={loc} onValueChange={(v) => { const id = v as LocationId; setLoc(id); setCommodityId(LOCATIONS[id].commodity); }}>
              <SelectTrigger aria-label="Location"><SelectValue /></SelectTrigger>
              <SelectContent>{Object.values(LOCATIONS).map((l) => <SelectItem key={l.id} value={l.id}>{l.label}</SelectItem>)}</SelectContent>
            </Select>
            <p className="flex items-center gap-1 text-xs text-muted-foreground">
              <CloudSun className="h-3.5 w-3.5" />
              {wq.isPending ? "Fetching Open-Meteo forecast…" : weather.live ? `Live forecast · ${fmt(Math.min(...weather.temp), 1)}–${fmt(Math.max(...weather.temp), 1)}°C` : "Offline fallback weather profile"}
            </p>
          </div>

          <div className="space-y-2">
            <Label>Commodity</Label>
            <Select value={commodityId} disabled={portal === "vpp"} onValueChange={(v) => setCommodityId(v as CommodityId)}>
              <SelectTrigger aria-label="Commodity"><SelectValue /></SelectTrigger>
              <SelectContent>{Object.values(COMMODITIES).map((c) => <SelectItem key={c.id} value={c.id}>{c.label} ({c.lo}°C to {c.hi}°C)</SelectItem>)}</SelectContent>
            </Select>
            {portal === "operator" && <span className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-medium ${tierClass[room.result.flexibilityScore]}`}>{room.result.flexibilityScore} Flexibility · {fmt(room.result.rideThroughHours, 1)} h ride-through</span>}
            <p className="flex items-center gap-1 text-[11px] text-muted-foreground"><ShieldCheck className="h-3.5 w-3.5 shrink-0" /> Pharma/Vaccines (2–8°C) Excluded for Regulatory Safety.</p>
          </div>

          <div className="space-y-4">
            <p className="text-xs text-muted-foreground">Fixed model specifications · 5-minute steps · second simulated day. Cooling capacity: {portal === "operator" ? room.result.commodity.maxCoolingKw : "14–20"} kW thermal; electrical power varies with COP.</p>
            <div className="flex items-center gap-3 rounded-lg border border-border p-2">
              <Switch id="stress" checked={stress} onCheckedChange={setStress} />
              <Label htmlFor="stress" className="text-xs leading-snug">Heatwave & Heavy Door-Opening Stress Test</Label>
            </div>
          </div>

        </section>

        {portal === "operator" ? (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <StatusPill label="Baseline (24/7 Thermostat)" ok={!room.base.breach} text={`max ${fmt(room.base.maxTemp, 1)}°C`} />
              <StatusPill label="Fixed Timer (Naive Schedule)" ok={!room.timer.breach} text={room.timer.breach ? `SPOILAGE BREACH · ${fmt(room.timer.maxTemp, 1)}°C` : `max ${fmt(room.timer.maxTemp, 1)}°C`} />
              <StatusPill label="GridChill AI (Model-Predictive Control)" ok={!room.ai.breach} text={`${room.ai.breach ? "SAFETY BREACH" : "safe"} · max ${fmt(room.ai.maxTemp, 1)}°C`} />
            </div>
            <RoomCharts c={commodity} base={room.base} timer={room.timer} ai={room.ai} />
            <KpiCards k={room.kpis} scale={`One fixed-spec ${commodity.label.toLowerCase()} model room`} />
          </>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <StatusPill label="Fleet" ok text="60 rooms · 20 per commodity" />
              <StatusPill label="Safety" ok={fleet.breaches === 0} text={fleet.breaches === 0 ? "0 rooms breached" : `${fleet.breaches} rooms breached`} />
              <StatusPill label="Dispatch" ok text="30-minute rotating slots · forecast guard" />
            </div>
            <FleetChart baseline={fleet.baseline} naive={fleet.naive} ai={fleet.ai} />
            <KpiCards k={fleet.kpis} scale="Aggregated across 60 rooms" />
          </>
        )}

        <Copilot key={summary} summary={summary} fallback={fallback} />

        <footer className="flex items-center gap-2 pb-6 text-[11px] text-muted-foreground">
          <Factory className="h-3.5 w-3.5" /> Designed to complement Kenya Power's 360 MW evening battery tender and absorb curtailed night geothermal. Tariffs: 10.5 KES/kWh (10 PM–6 AM) vs 21.0 KES/kWh standard.
        </footer>
      </main>
    </div>
  );
}

function PortalTab({ active, onClick, icon, label }: { active: boolean; onClick: () => void; icon: React.ReactNode; label: string }) {
  return (
    <button role="tab" aria-selected={active} onClick={onClick}
      className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}>
      {icon}<span>{label}</span>
    </button>
  );
}

function StatusPill({ label, ok, text }: { label: string; ok: boolean; text: string }) {
  return (
    <div className={`flex items-center gap-2 rounded-full border px-3 py-1 text-xs ${ok ? "border-primary/40 text-foreground" : "border-destructive bg-destructive/15 font-bold text-destructive"}`}>
      {ok ? <ShieldCheck className="h-3.5 w-3.5 text-primary" /> : <AlertTriangle className="h-3.5 w-3.5" />}
      <span className="text-muted-foreground">{label}:</span> <span>{text}</span>
    </div>
  );
}
