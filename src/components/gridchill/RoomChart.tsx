import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  Legend,
} from "recharts";
import type { Commodity, RoomRun } from "@/lib/sim";
import { STEPS } from "@/lib/sim";
import { fmt, stepLabel } from "./format";

const tick = { fill: "var(--muted-foreground)", fontSize: 12 };
const tooltipStyle = {
  background: "var(--popover)",
  border: "1px solid var(--border)",
  borderRadius: 4,
  color: "var(--foreground)",
  fontSize: 12,
  boxShadow: "none",
};

export function RoomCharts({
  c,
  base,
  timer,
  ai,
}: {
  c: Commodity;
  base: RoomRun;
  timer: RoomRun;
  ai: RoomRun;
}) {
  const data = Array.from({ length: STEPS }, (_, i) => ({
    t: stepLabel(i),
    baseT: base.temp[i],
    timerT: timer.temp[i],
    aiT: ai.temp[i],
    baseK: base.kw[i],
    timerK: timer.kw[i],
    aiK: ai.kw[i],
  }));
  const pad = (c.hi - c.lo) * 0.6;
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <ChartCard
        title="Room temperature (°C)"
        note={`Single unscaled room · one modelled day · safe band ${c.lo}°C to ${c.hi}°C`}
      >
        <ComposedChart data={data}>
          <CartesianGrid stroke="var(--border)" vertical={false} />
          <XAxis dataKey="t" tick={tick} interval={35} />
          <YAxis
            tick={tick}
            domain={[c.lo - pad, c.hi + pad]}
            tickFormatter={(v: number) => fmt(v, 1)}
            width={44}
          />
          <ReferenceArea x1="18:00" x2="21:55" fill="var(--destructive)" fillOpacity={0.07} />
          <ReferenceArea y1={c.lo} y2={c.hi} fill="var(--primary)" fillOpacity={0.06} />
          <ReferenceLine
            y={c.hi}
            stroke="var(--destructive)"
            strokeDasharray="4 4"
            label={{
              value: "Safe ceiling",
              fill: "var(--destructive)",
              fontSize: 11,
              position: "insideTopRight",
            }}
          />
          <ReferenceLine y={c.lo} stroke="var(--info)" strokeDasharray="4 4" />
          <Tooltip contentStyle={tooltipStyle} formatter={(v: number) => `${fmt(v, 2)} °C`} />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          <Line
            isAnimationActive={false}
            name="Baseline (24/7 Thermostat)"
            dataKey="baseT"
            stroke="var(--chart-1)"
            dot={false}
            strokeWidth={2}
          />
          <Line
            isAnimationActive={false}
            name="Fixed Timer (Naive)"
            dataKey="timerT"
            stroke="var(--chart-2)"
            dot={false}
            strokeWidth={2}
          />
          <Line
            isAnimationActive={false}
            name="GridChill AI (MPC)"
            dataKey="aiT"
            stroke="var(--chart-3)"
            dot={false}
            strokeWidth={2}
          />
        </ComposedChart>
      </ChartCard>
      <ChartCard
        title="Compressor power (kW)"
        note="Single unscaled room · one modelled day. Teal: cheaper hours; red: evening peak."
      >
        <ComposedChart data={data}>
          <CartesianGrid stroke="var(--border)" vertical={false} />
          <XAxis dataKey="t" tick={tick} interval={35} />
          <YAxis tick={tick} width={44} />
          <ReferenceArea x1="00:00" x2="05:55" fill="var(--primary)" fillOpacity={0.08} />
          <ReferenceArea x1="22:00" x2="23:55" fill="var(--primary)" fillOpacity={0.08} />
          <ReferenceArea x1="18:00" x2="21:55" fill="var(--destructive)" fillOpacity={0.07} />
          <Tooltip contentStyle={tooltipStyle} formatter={(v: number) => `${fmt(v, 1)} kW`} />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          <Line
            isAnimationActive={false}
            name="Baseline"
            dataKey="baseK"
            stroke="var(--chart-1)"
            dot={false}
            strokeWidth={2}
          />
          <Line
            isAnimationActive={false}
            name="Fixed Timer"
            dataKey="timerK"
            stroke="var(--chart-2)"
            dot={false}
            strokeWidth={2}
          />
          <Area
            isAnimationActive={false}
            name="GridChill AI"
            dataKey="aiK"
            stroke="var(--chart-3)"
            fill="var(--chart-3)"
            fillOpacity={0.12}
            strokeWidth={2}
          />
        </ComposedChart>
      </ChartCard>
    </div>
  );
}

export function FleetChart({
  baseline,
  naive,
  ai,
  title = "Aggregate load of 60 cold rooms (kW)",
  note = "One modelled day · all 60 rooms, 20 per commodity. Guarded 30-minute cooling pauses.",
}: {
  baseline: number[];
  naive: number[];
  ai: number[];
  title?: string;
  note?: string;
}) {
  const data = Array.from({ length: STEPS }, (_, i) => ({
    t: stepLabel(i),
    b: baseline[i],
    n: naive[i],
    a: ai[i],
  }));
  return (
    <ChartCard title={title} note={note}>
      <ComposedChart data={data}>
        <CartesianGrid stroke="var(--border)" vertical={false} />
        <XAxis dataKey="t" tick={tick} interval={23} />
        <YAxis tick={tick} width={54} />
        <ReferenceArea
          x1="18:00"
          x2="19:55"
          fill="var(--warning)"
          fillOpacity={0.08}
          label={{ value: "18–20", fill: "var(--warning)", fontSize: 11, position: "insideTop" }}
        />
        <ReferenceArea
          x1="20:00"
          x2="21:55"
          fill="var(--info)"
          fillOpacity={0.08}
          label={{ value: "20–22", fill: "var(--info)", fontSize: 11, position: "insideTop" }}
        />
        <Tooltip contentStyle={tooltipStyle} formatter={(v: number) => `${fmt(v)} kW`} />
        <Legend wrapperStyle={{ fontSize: 12 }} />
        <Line
          isAnimationActive={false}
          name="Baseline (all thermostats)"
          dataKey="b"
          stroke="var(--chart-1)"
          dot={false}
          strokeWidth={2}
        />
        <Line
          isAnimationActive={false}
          name="Fixed timers (off 6–10 PM)"
          dataKey="n"
          stroke="var(--chart-5)"
          dot={false}
          strokeWidth={2}
        />
        <Area
          isAnimationActive={false}
          name="GridChill (guarded rotating shed)"
          dataKey="a"
          stroke="var(--chart-3)"
          fill="var(--chart-3)"
          fillOpacity={0.12}
          strokeWidth={2}
        />
      </ComposedChart>
    </ChartCard>
  );
}

function ChartCard({
  title,
  note,
  children,
}: {
  title: string;
  note: string;
  children: React.ReactElement;
}) {
  return (
    <section
      className="gc-chart-panel rounded-md border border-border bg-card p-5"
      aria-label={title}
    >
      <h3 className="text-base font-semibold text-foreground">{title}</h3>
      <p className="mb-4 text-sm text-muted-foreground">{note}</p>
      <div
        className="gc-chart-frame h-72"
        role="img"
        aria-label={`${title}. ${note}. Three strategy traces are shown: baseline thermostat, fixed timer and GridChill AI.`}
      >
        <ResponsiveContainer width="100%" height="100%">
          {children}
        </ResponsiveContainer>
      </div>
    </section>
  );
}
