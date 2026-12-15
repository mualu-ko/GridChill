# GridChill

**AI-assisted thermal energy management for commercial cold rooms in Kenya.**

GridChill models cold rooms as controllable thermal assets: it explores when cooling can be accumulated during lower-cost hours and when compressor demand may be reduced during the evening peak, while checking each strategy against commodity temperature constraints.

> **Prototype boundary:** room telemetry, fleet membership and dispatch are simulated. The application does not connect to or control physical refrigeration equipment. Financial and energy figures are model estimates, not measured customer outcomes.

## What is in the prototype

- Cold-room operator view with location and commodity selection.
- Three-way comparison: baseline thermostat, fixed timer and GridChill model-predictive control.
- Temperature and compressor-power traces from the thermal simulator.
- Estimated bill impact, evening demand shifted, overnight thermal energy and ride-through metrics.
- Illustrative 60-room fleet aggregation (20 model rooms per commodity).
- Open-Meteo weather input with a synthetic fallback when weather is unavailable.
- AI dispatch explanation on explicit operator request, with a fixed-rule explanation available without an AI response.
- Stress-test scenario for heatwave and heavy door opening.

## Important modelling boundaries

- Electrical energy (kWh electric) and stored thermal energy (kWh thermal) are different quantities.
- The fleet view aggregates repeated model rooms; it is not a device registry or live virtual power plant.
- AI text is decision support only. It does not execute a dispatch command or override safety constraints.
- Pharmaceutical and vaccine storage profiles are excluded from this prototype.
- Database schema work is intentionally not part of this UI redesign. The current Drizzle schema remains an empty placeholder under the Lovable-managed project rules.

## Development

The project uses React 19, TypeScript, Vite, TanStack Start, Tailwind CSS v4, Recharts, TanStack Query and Vitest.

```bash
npm install
npm run dev
```

## Validation commands

```bash
npm run lint
npm run test
npm run build
```

## Architecture map

- `src/routes/index.tsx` — operator and fleet workspaces, filters and simulation orchestration.
- `src/lib/gridchill/simulator.ts` — source-of-truth room physics and control strategies; preserve its calculations.
- `src/lib/sim.ts` — presentation adapter and 60-room illustrative aggregation.
- `src/lib/gridchill/weather.ts` / `src/lib/weather.ts` — weather data and fallback handling.
- `src/lib/copilot.functions.ts` — server-side AI copilot request.
- `src/components/gridchill/` — dashboard metrics, charts, copilot and theme controls.
- `design/` — redesign brief, preservation record, design decision and verification handoff.

## Configuration and secrets

Use the Lovable-managed Secrets interface for server-side credentials. Do not place secret values in browser code or commit them to Git. Review the repository's tracked environment-file status before using real credentials.
