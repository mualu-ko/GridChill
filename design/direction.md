# Design direction — Explorable Operations

## Gate 2: house-style check

| Axis | Existing default | Match / decision |
|---|---|---|
| Ground | Warm off-white paper | B1 match; replace with a cool neutral working surface. |
| Type voice | Fraunces display + IBM Plex Sans | B1 match; replace display with Hanken Grotesk, explanatory copy with Newsreader, and use JetBrains Mono only for readings. |
| Layout grammar | Symmetric sections and four equal KPI tiles | C1/C4 match; replace with safety-first hierarchy, one lead estimate and supporting metrics. |
| Accent strategy | Teal as general highlight | Replace with blue for operator controls, amber for model-computed estimates, red only for safety action. |
| Motion | Mostly static | Keep state-change-only motion; no decorative animation. |

## Candidate selection

- Random family roll: **5** (Cinematic and Spatial).
- Candidate A: **World 24 — Explorable Explainer** (family 5). Fits because the simulator is an interactive explanation of thermal storage, temperature constraints and demand shifting. Its signature is the model output as the evidence, not decorative hero art.
- Candidate B: **World 22 — Blueprint** (family 3). Fits the engineering calculations and physical constraints, but its dark drawing-sheet treatment risks making blue the identity rather than the control language.
- Swap test: the explorable-figure direction still works if the product name changes, but the actual temperature and power traces, commodity safe band and simulation controls remain specific to GridChill. The blueprint candidate is a weaker fit for the mixed operator / energy-manager audience.
- **Chosen:** World 24 — Explorable Explainer, adapted for a dense operations tool.
- Ground roll: **3**. World 24 supports light neutral, tinted mid-tone and dark; starting at 3 and wrapping selects **light neutral**.

## Direction card

- **Ground:** cool neutral white with a slightly blue-grey cast; avoids the generic cream/serif dashboard and keeps chart grids legible.
- **Display / controls:** Hanken Grotesk, strong weight and tight tracking for operational headings.
- **Explanatory copy:** Newsreader used sparingly for the one-sentence product explanation, not for dense controls.
- **Numbers:** JetBrains Mono with tabular figures for temperatures, power and model outputs.
- **Layout:** safety banner first; operator controls; one lead financial estimate; supporting engineering metrics; comparison charts; AI decision-support panel.
- **Accent semantics:** blue = user-controlled input; amber = model-derived estimate; red = safety issue; muted slate = baseline comparison.
- **Signature moment:** the current modelled room reading and safety headroom sit beside the safety state, while the temperature trace shows all three control strategies.
- **Variance / motion / density dials:** 4 / 2 / 8. This is a tool used for decisions, so density is high and motion stays restrained.
- **Three refusals:** no equal KPI tile row; no fake telemetry or fabricated room-level fleet list; no generic dark-navy/cyan dashboard skin.

## Responsive rules

At 760px and below, header controls wrap, safety reading moves under the message, and the lead KPI stacks above a one-column supporting-metric list. At 420px, page gutters and chart heights reduce while touch controls remain at least 44px high.
