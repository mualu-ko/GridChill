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
- Simulation engine lives in `src/lib/sim.ts` as pure functions (tested in `src/test/sim.test.ts`); UI only renders its output — keeps physics testable and deterministic.
- Weather is fetched client-side from Open-Meteo (`src/lib/weather.ts`) with a synthetic fallback — no key needed, app works offline.
- AI copilot runs through `src/lib/copilot.functions.ts` (Lovable AI Gateway, streamed on server) and only on the "Refresh AI Analysis" click, to avoid spending credits on every control change.
- App is dark-only: tokens in `:root` of `src/styles.css`, `dark` class on `<html>`.
- All AI calls go through the Lovable AI Gateway SDK from server functions (`*.functions.ts` + `*.server.ts`); no provider keys or Supabase Edge Functions — one billing path, and edge functions aren't used on this stack.
- `src/lib/gridchill/` holds a second, separate simulator (`simulator.ts`) with its Claude briefing (`briefing.functions.ts`); the dashboard still renders `src/lib/sim.ts` until the user picks one.
