<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules
- All room physics uses the unchanged `src/lib/gridchill/simulator.ts`; `src/lib/sim.ts` only adapts output, aggregates declared identical rooms for a cold hub and 20 rooms per commodity for the VPP — preserves exact supplied calculations.
- Weather is fetched client-side from Open-Meteo (`src/lib/weather.ts`) with a synthetic fallback — no key needed, app works offline.
- AI copilot runs through `src/lib/copilot.functions.ts` (Lovable AI Gateway, streamed on server) and only on the "Refresh AI Analysis" click, to avoid spending credits on every control change.
- App defaults to dark and offers a persisted light/dark switch: light tokens in `:root`, dark tokens in `.dark`, and the user's choice in `localStorage`.
- AI calls run only in server functions (`*.functions.ts` + `*.server.ts`), never Supabase Edge Functions. The copilot uses the Lovable AI Gateway SDK; the GridChill briefing (`src/lib/gridchill/briefing.server.ts`) calls Anthropic directly with the `ANTHROPIC_API_KEY` secret — owner chose to bill briefings to their own Anthropic account.
- Dashboard controls and dispatch explanations must reflect only inputs and schedules supported by the exact engine; do not imply extra fleet waves, compressor-rating controls or staggered restarts.
- Financial presentation uses `src/lib/energy-impact.ts` to extrapolate compressor-only model energy and costs; never calibrate the physics or claim whole-facility savings from research benchmarks, because no site measurements validate them.
- Facility-size presets (`HUB_PRESETS` in `src/lib/sim.ts`) apply a linear floor-area multiplier to the unchanged model room so totals land inside published kWh benchmarks; this is size scaling only, never a physics calibration, and the UI must say so. Savings %, temperatures and ride-through are unaffected.
- Operator totals use `aggregateHub` and a declared room count; representative room charts remain separate, and percentage savings, safety and ride-through are not multiplied because these are not additive quantities.
- Research comparison rules live in `src/lib/benchmark-comparison.ts`; compare unrounded baseline output only for matching reference scopes and never rescale a reference to fit results, so the panel remains diagnostic rather than a calibration.
- `Dashboard.tsx` is shared by `/` and `/chat/$threadId`; `DashboardSessionProvider` keeps controls and separate chat messages in memory across navigation, never browser storage, because the owner chose temporary conversations forgotten on reload.
- The floating guide uses AI Elements and `dashboard-chat.functions.ts` / `dashboard-chat.server.ts` with the owner's Anthropic key; capture `dashboardContext` on each Send from displayed cards and traces, because replies must reflect current settings without conflating grouped and unscaled room data.
- Period labels distinguish 30-day extrapolated charges/energy, daily 5-minute charts, and time-specific thermal energy/ride-through; the reported simulation day follows warm-up, because estimates must not imply measured or yearly results.
- Sonnet 5.5 helper and briefing calls use `thinking.type: between_tools`, because up-front reasoning can consume the answer budget without producing visible text.
- The dashboard guide returns a validated scope decision and answer; out-of-scope decisions receive a fixed app-only exit and malformed decisions fail closed, to avoid displaying unchecked general-purpose replies.
- Ground general and technical guide explanations in a server-side app reference plus current screen data; keep concepts natural and allow a larger guide answer budget than the short briefing, because technical questions need formulas rather than repeated KPI summaries.
- Integrate all displayed electrical energy, costs, operator savings and utility margins with `timelineImpact` from the same 288 chart samples; never use separately rounded engine cost totals, because cards and graphs must reconcile before display rounding.
- Utility values use explicit scenario rates and net avoided thermal margin plus additional night sales, never fixed hero targets or claimed measured utility profits; battery CapEx needs its own disclosed cost basis.
- Use `localGuideAnswer` on provider, missing-key and transport failures, labelled as local rather than AI; keep its app-only exit and capture the same current context, so unavailable AI still gives honest screen explanations.
- Quick size scenarios derive fixed linear factors from synthetic-weather baseline electrical peaks; forecasts never reset those factors to hit targets. Operator site and 60-room mixed-fleet nominal peaks use their declared room scopes.
