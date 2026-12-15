# Source-level critique before redesign

**Evidence level:** source inspection only. No browser render or screenshot was available during this pass; visual scores below are provisional and are not screenshot findings.

| Area | Score (0–2) | Evidence / cost |
|---|---:|---|
| Safety hierarchy | 1 | Safety appeared as status text alongside other strategy labels; a breach could be missed before the KPI row. |
| KPI hierarchy | 0 | Four equal KPI cards gave estimated bill impact, demand shift, thermal storage and safety the same weight. |
| Data provenance | 1 | A paragraph disclosed simulation, but the disclosure was separated from the primary safety and financial outputs. |
| Chart semantics | 1 | Temperature and compressor power were separated correctly, but series legends and chart descriptions could be clearer. |
| Responsive structure | 1 | Tailwind grids existed, but the header and equal KPI tiles had no explicit mobile decision hierarchy. |
| AI boundary | 1 | AI refresh was explicit and server-side, but the interface could state more clearly that AI output does not execute dispatch. |

## Three highest-cost defects

1. Safety status competed with routine information. Fix: a dedicated safety banner before metrics and charts, with text, icon and role semantics.
2. Equal KPI cards hid the primary financial estimate. Fix: one lead model estimate with three supporting operational measures and an explicit simulation label.
3. Simulation disclosure was too easy to separate from the numbers. Fix: a persistent provenance label and per-metric estimate wording.

## Keep

Keep the actual thermal traces, three-strategy comparison, commodity-specific safe band, weather fallback, explicit AI refresh and simulator-derived values. Do not replace them with decorative mock data.
