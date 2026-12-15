import { Area, CartesianGrid, ComposedChart, Line, ReferenceArea, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis, Legend } from "recharts";
import type { Commodity, RoomRun } from "@/lib/sim";
import { STEPS } from "@/lib/sim";
import { fmt, stepLabel } from "./format";

const tick = { fill: "var(--muted-foreground)", fontSize: 11 };
const tooltipStyle = { background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8, color: "var(--foreground)" };

export function RoomCharts({ c, base, timer, ai }: { c: Commodity; base: RoomRun; timer: RoomRun; ai: RoomRun }) {
  const data = Array.from({ length: STEPS }, (_, i) => ({
    t: stepLabel(i),
    baseT: base.temp[i], timerT: timer.temp[i], aiT: ai.temp[i],
    baseK: base.kw[i], timerK: timer.kw[i], aiK: ai.kw[i],
  }));
  const pad = (c.hi - c.lo) * 0.6;
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <ChartCard title="Room temperature (°C)" note={`Safe band ${c.lo}°C to ${c.hi}°C`}>
        <ComposedChart data={data}>
          <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" />
          <XAxis dataKey="t" tick={tick} interval={11} />
          <YAxis tick={tick} domain={[c.lo - pad, c.hi + pad]} tickFormatter={(v: number) => fmt(v, 1)} width={44} />
          <ReferenceArea x1="18:00" x2="21:45" fill="var(--destructive)" fillOpacity={0.07} />
          <ReferenceArea y1={c.lo} y2={c.hi} fill="var(--primary)" fillOpacity={0.06} />
          <ReferenceLine y={c.hi} stroke="var(--destructive)" strokeDasharray="4 4" label={{ value: "Safe ceiling", fill: "var(--destructive)", fontSize: 10, position: "insideTopRight" }} />
          <ReferenceLine y={c.lo} stroke="var(--info)" strokeDasharray="4 4" />
          <Tooltip contentStyle={tooltipStyle} formatter={(v: number) => `${fmt(v, 2)} °C`} />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          <Line name="Baseline (24/7 Thermostat)" dataKey="baseT" stroke="var(--chart-1)" dot={false} strokeWidth={1.5} />
          <Line name="Fixed Timer (Naive)" dataKey="timerT" stroke="var(--chart-2)" dot={false} strokeWidth={1.5} />
          <Line name="GridChill AI (MPC)" dataKey="aiT" stroke="var(--chart-3)" dot={false} strokeWidth={2.5} />
        </ComposedChart>
      </ChartCard>
      <ChartCard title="Compressor power (kW)" note="Green band = 10 PM–6 AM off-peak at 10.5 KES/kWh">
        <ComposedChart data={data}>
          <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" />
          <XAxis dataKey="t" tick={tick} interval={11} />
          <YAxis tick={tick} width={44} />
          <ReferenceArea x1="00:00" x2="05:45" fill="var(--primary)" fillOpacity={0.08} />
          <ReferenceArea x1="22:00" x2="23:45" fill="var(--primary)" fillOpacity={0.08} />
          <ReferenceArea x1="18:00" x2="21:45" fill="var(--destructive)" fillOpacity={0.07} />
          <Tooltip contentStyle={tooltipStyle} formatter={(v: number) => `${fmt(v, 1)} kW`} />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          <Line name="Baseline" dataKey="baseK" stroke="var(--chart-1)" dot={false} strokeWidth={1.5} />
          <Line name="Fixed Timer" dataKey="timerK" stroke="var(--chart-2)" dot={false} strokeWidth={1.5} />
          <Area name="GridChill AI" dataKey="aiK" stroke="var(--chart-3)" fill="var(--chart-3)" fillOpacity={0.2} strokeWidth={2} />
        </ComposedChart>
      </ChartCard>
    </div>
  );
}

export function FleetChart({ baseline, naive, ai }: { baseline: number[]; naive: number[]; ai: number[] }) {
  const data = Array.from({ length: STEPS }, (_, i) => ({ t: stepLabel(i), b: baseline[i], n: naive[i], a: ai[i] }));
  return (
    <ChartCard title="Aggregate load of 60 cold rooms (kW)" note="Wave A sheds 6–8 PM, Wave B 8–10 PM; restarts staggered in 15-min groups after each wave">
      <ComposedChart data={data}>
        <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" />
        <XAxis dataKey="t" tick={tick} interval={7} />
        <YAxis tick={tick} width={54} />
        <ReferenceArea x1="18:00" x2="19:45" fill="var(--warning)" fillOpacity={0.08} label={{ value: "Wave A", fill: "var(--warning)", fontSize: 11, position: "insideTop" }} />
        <ReferenceArea x1="20:00" x2="21:45" fill="var(--info)" fillOpacity={0.08} label={{ value: "Wave B", fill: "var(--info)", fontSize: 11, position: "insideTop" }} />
        <Tooltip contentStyle={tooltipStyle} formatter={(v: number) => `${fmt(v)} kW`} />
        <Legend wrapperStyle={{ fontSize: 12 }} />
        <Line name="Baseline (all thermostats)" dataKey="b" stroke="var(--chart-1)" dot={false} strokeWidth={1.5} />
        <Line name="Uncoordinated timers (10 PM rebound spike)" dataKey="n" stroke="var(--chart-5)" dot={false} strokeWidth={1.5} />
        <Area name="GridChill VPP (rotating shed + staggered restart)" dataKey="a" stroke="var(--chart-3)" fill="var(--chart-3)" fillOpacity={0.2} strokeWidth={2} />
      </ComposedChart>
    </ChartCard>
  );
}

function ChartCard({ title, note, children }: { title: string; note: string; children: React.ReactElement }) {
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <h3 className="text-sm font-semibold text-foreground">{title}</h3>
      <p className="mb-3 text-xs text-muted-foreground">{note}</p>
      <div className="h-72"><ResponsiveContainer width="100%" height="100%">{children}</ResponsiveContainer></div>
    </div>
  );
}
