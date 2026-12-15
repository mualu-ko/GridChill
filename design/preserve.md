# Redesign preservation record

Source reviewed: default branch `main`, commit `0e35023b3e765405a5466e65dceeebcbe76a5b7e`.

## Must survive

- `/` route and TanStack Start root shell.
- Operator / fleet workspace switching.
- Location selector and location-to-default-commodity behaviour.
- Commodity selector and stress-test switch.
- `simulateDashboard`, `simulateFleet`, and the exact `src/lib/gridchill/simulator.ts` physics.
- Baseline thermostat, fixed timer and GridChill strategy outputs.
- Open-Meteo weather query and offline synthetic fallback.
- `Copilot` server function and explicit refresh-only AI request.
- Existing tests, generated route tree, Supabase integration and Lovable-managed files.
- Theme persistence and current user choice.

## Explicitly untouched

- `src/lib/gridchill/simulator.ts` and its tests.
- `src/lib/sim.ts` aggregation adapter.
- `drizzle/` and `supabase/migrations/` (Lovable-managed).
- Generated files, `AGENTS.md`, `.env`, deployment configuration and Git history.

## Data limits preserved

The 60-room fleet is a model aggregation, not connected hardware. No room-level live registry, physical dispatch execution, customer billing or measured customer savings is implied by this redesign.
