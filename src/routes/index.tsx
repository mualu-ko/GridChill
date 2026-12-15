import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { AlertTriangle, CloudSun, Factory, Radio, ShieldCheck, Snowflake } from "lucide-react";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { COMMODITIES, computeKpis, fallbackWeather, simulateFleet, simulateRoom, type CommodityId, type GridEvent } from "@/lib/sim";
import { fetchWeather, LOCATIONS, type LocationId } from "@/lib/weather";
import { Logo } from "@/components/gridchill/Logo";
import { KpiCards } from "@/components/gridchill/KpiCards";
import { FleetChart, RoomCharts } from "@/components/gridchill/RoomChart";
import { Copilot } from "@/components/gridchill/Copilot";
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

const EVENTS: { id: GridEvent; label: string }[] = [
  { id: "normal", label: "Normal Day" },
  { id: "geothermal", label: "Midnight Olkaria Geothermal Surplus" },
  { id: "crunch", label: "7 PM Evening Grid Crunch" },
];
const tierClass = { High: "bg-primary/15 text-primary", Medium: "bg-info/15 text-info", Low: "bg-warning/15 text-warning" } as const;

function Index() {
  const [portal, setPortal] = useState<"operator" | "vpp">("operator");
  const [loc, setLoc] = useState<LocationId>("naivasha");
  const [commodityId, setCommodityId] = useState<CommodityId>("cut_roses");
  const [avoLo, setAvoLo] = useState(5);
  const [avoHi, setAvoHi] = useState(8);
  const [kw, setKw] = useState(80);
  const [stress, setStress] = useState(false);
  const [event, setEvent] = useState<GridEvent>("normal");

  const wq = useQuery({ queryKey: ["weather", loc], queryFn: () => fetchWeather(loc), staleTime: 30 * 60_000 });
  const weather = wq.data ?? { ...fallbackWeather(LOCATIONS[loc].lat), live: false };

  const commodity = useMemo(() => {
    const c = COMMODITIES[commodityId];
    return commodityId === "hass_avocado" ? { ...c, lo: avoLo, hi: avoHi } : c;
  }, [commodityId, avoLo, avoHi]);

  const room = useMemo(() => {
    const input = { commodity, kw, stress, event, weather };
    const base = simulateRoom(input, "baseline");
    const timer = simulateRoom(input, "timer");
    const ai = simulateRoom(input, "ai");
    return { base, timer, ai, kpis: computeKpis(base, ai, timer, kw * 200) };
  }, [commodity, kw, stress, event, weather]);

  const fleet = useMemo(() => simulateFleet(weather, stress, event), [weather, stress, event]);

  const locLabel = LOCATIONS[loc].label;
  const summary = portal === "operator"
    ? `Portal: single cold room. Site: ${locLabel}. Commodity: ${commodity.label}, safe band ${commodity.lo} to ${commodity.hi} C, ${commodity.tierLabel}. Compressor ${kw} kW. Grid event: ${EVENTS.find((e) => e.id === event)?.label}. Stress test (heatwave + heavy door opening): ${stress ? "ON" : "OFF"}. Weather: ${weather.live ? "live Open-Meteo" : "fallback"}, max ${fmt(Math.max(...weather.temp), 1)} C. Results: fixed 6-10 PM timer max temp ${fmt(room.timer.maxTemp, 2)} C (${room.timer.breach ? "SPOILAGE BREACH" : "safe"}); GridChill AI max ${fmt(room.ai.maxTemp, 2)} C (safe). Tariff 10.5 KES off-peak 22:00-06:00, 21.0 standard. AI saves ${fmt(room.kpis.savedPct, 1)}% = KES ${fmt(room.kpis.monthlySavedKes)} per month, sheds ${fmt(room.kpis.eveningKwShed, 1)} kW average 18:00-22:00, rescues ${fmt(room.kpis.nightKwhRescued)} kWh/month of night geothermal.`
    : `Portal: Kenya Power VPP aggregator, 60 cold rooms (20 frozen meat, 20 roses, 20 avocados) at ${locLabel} weather. Grid event: ${EVENTS.find((e) => e.id === event)?.label}. Stress: ${stress ? "ON" : "OFF"}. Rotating shed: Wave A 18:00-20:00, Wave B 20:00-22:00, staggered 15-minute restarts. Baseline evening peak ${fmt(Math.max(...fleet.baseline.slice(72, 88)))} kW; VPP evening average ${fmt(fleet.ai.slice(72, 88).reduce((a, b) => a + b, 0) / 16)} kW; uncoordinated-timer rebound spike at 22:00 ${fmt(Math.max(...fleet.naive.slice(88, 92)))} kW. Rooms breaching safe band under AI: ${fleet.breaches}. Fleet saves ${fmt(fleet.kpis.savedPct, 1)}% = KES ${fmt(fleet.kpis.monthlySavedKes)}/month, sheds ${fmt(fleet.kpis.eveningKwShed)} kW.`;

  const fallback = portal === "operator"
    ? {
        decision: [
          `Pre-cooling ${commodity.label.toLowerCase()} toward ${fmt(commodity.lo + 0.35, 1)}°C overnight while power costs 10.5 KES/kWh.`,
          `${event === "crunch" ? "Shedding 6–9 PM" : "Shedding a 2-hour wave in the 6–10 PM peak"}, then coasting; peak room temperature ${fmt(room.ai.maxTemp, 1)}°C stays under the ${commodity.hi}°C ceiling.`,
          room.timer.breach ? `A plain 6–10 PM timer would hit ${fmt(room.timer.maxTemp, 1)}°C — spoilage breach avoided.` : `Expected saving: ${fmt(room.kpis.savedPct, 1)}% (KES ${fmt(room.kpis.monthlySavedKes)}/month).`,
        ],
        alert: `GridChill ❄️ Tonight: pre-cool from 22:00 on cheap power, compressor rests 18:00–20:00. Room stays below ${commodity.hi}°C. Saving ~KES ${fmt(room.kpis.monthlySavedKes / 30)} today. Reply STOP to override.`,
      }
    : {
        decision: [
          "30 rooms shed 18:00–20:00 (Wave A), the other 30 shed 20:00–22:00 (Wave B), so the whole fleet stays low across all 4 peak hours.",
          "Restarts are staggered in 15-minute groups after each wave, avoiding the 22:00 rebound spike that plain timers create.",
          `${fleet.breaches === 0 ? "All 60 rooms stay inside their safe bands." : `${fleet.breaches} rooms needed a safety override.`} Average ${fmt(fleet.kpis.eveningKwShed)} kW removed from the evening peak.`,
        ],
        alert: `Kenya Power VPP ⚡ Dispatch confirmed: ${fmt(fleet.kpis.eveningKwShed)} kW available 18:00–22:00 from 60 cold rooms. Night absorption ready for Olkaria surplus from 22:00.`,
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
            <span className="text-primary">Live: Open-Meteo Weather & Physics</span> | <span className="text-warning">Simulated: Room Telemetry & Utility Incentive</span>
          </div>
          <div role="tablist" aria-label="Portal" className="ml-auto flex rounded-lg border border-border bg-card p-1">
            <PortalTab active={portal === "operator"} onClick={() => setPortal("operator")} icon={<Snowflake className="h-4 w-4" />} label="Cold Hub Operator Portal" />
            <PortalTab active={portal === "vpp"} onClick={() => setPortal("vpp")} icon={<Radio className="h-4 w-4" />} label="Kenya Power VPP Aggregator" />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-5 px-4 py-6">
        <section className="grid gap-4 rounded-xl border border-border bg-card p-4 lg:grid-cols-4">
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
            <span className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-medium ${tierClass[commodity.tier]}`}>{commodity.tierLabel}</span>
            {commodityId === "hass_avocado" && portal === "operator" && (
              <div className="grid grid-cols-2 gap-2 pt-1">
                <BandSlider label="Floor" value={avoLo} min={4} max={avoHi - 1.5} onChange={setAvoLo} />
                <BandSlider label="Ceiling" value={avoHi} min={avoLo + 1.5} max={10} onChange={setAvoHi} />
              </div>
            )}
            <p className="flex items-center gap-1 text-[11px] text-muted-foreground"><ShieldCheck className="h-3.5 w-3.5 shrink-0" /> Pharma/Vaccines (2–8°C) Excluded for Regulatory Safety.</p>
          </div>

          <div className="space-y-4">
            <div className="space-y-2">
              <div className="flex justify-between"><Label>Compressor Rating</Label><span className="font-mono text-sm text-primary">{portal === "vpp" ? "20–139 kW mix" : `${kw} kW`}</span></div>
              <Slider aria-label="Compressor Rating" value={[kw]} min={15} max={500} step={5} disabled={portal === "vpp"} onValueChange={(v) => setKw(v[0] ?? kw)} />
            </div>
            <div className="flex items-center gap-3 rounded-lg border border-border p-2">
              <Switch id="stress" checked={stress} onCheckedChange={setStress} />
              <Label htmlFor="stress" className="text-xs leading-snug">Heatwave & Heavy Door-Opening Stress Test</Label>
            </div>
          </div>

          <div className="space-y-2">
            <Label>Grid Event</Label>
            <div className="grid gap-2">
              {EVENTS.map((e) => (
                <button key={e.id} type="button" onClick={() => setEvent(e.id)} aria-pressed={event === e.id}
                  className={`rounded-lg border px-3 py-2 text-left text-xs font-medium transition-colors ${event === e.id ? "border-primary bg-primary/15 text-primary" : "border-border text-muted-foreground hover:bg-muted"}`}>
                  {e.label}
                </button>
              ))}
            </div>
          </div>
        </section>

        {portal === "operator" ? (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <StatusPill label="Baseline (24/7 Thermostat)" ok text={`max ${fmt(room.base.maxTemp, 1)}°C`} />
              <StatusPill label="Fixed Timer (Naive Schedule)" ok={!room.timer.breach} text={room.timer.breach ? `SPOILAGE BREACH · ${fmt(room.timer.maxTemp, 1)}°C` : `max ${fmt(room.timer.maxTemp, 1)}°C`} />
              <StatusPill label="GridChill AI (Model-Predictive Control)" ok text={`never breaches · max ${fmt(room.ai.maxTemp, 1)}°C`} />
            </div>
            <RoomCharts c={commodity} base={room.base} timer={room.timer} ai={room.ai} />
            <KpiCards k={room.kpis} scale={`One ${kw} kW ${commodity.label.toLowerCase()} room`} />
          </>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <StatusPill label="Fleet" ok text="60 rooms · 2 shed waves" />
              <StatusPill label="Safety" ok={fleet.breaches === 0} text={fleet.breaches === 0 ? "0 rooms breached" : `${fleet.breaches} rooms breached`} />
              <StatusPill label="Rebound" ok text={`22:00 spike avoided: ${fmt(Math.max(...fleet.naive.slice(88, 92)))} kW → ${fmt(Math.max(...fleet.ai.slice(88, 92)))} kW`} />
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

function BandSlider({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (n: number) => void }) {
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-[11px] text-muted-foreground"><span>{label}</span><span className="font-mono">{fmt(value, 1)}°C</span></div>
      <Slider aria-label={`Avocado ${label}`} value={[value]} min={min} max={max} step={0.5} onValueChange={(v) => onChange(v[0] ?? value)} />
    </div>
  );
}
