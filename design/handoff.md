# GridChill redesign handoff

## Included

- Replaced the warm paper / serif visual default with the adapted Explorable Operations direction.
- Added a safety-first operator banner and clear model-data provenance.
- Promoted monthly bill impact to a lead figure and retained demand shifted, thermal energy banked, ride-through and fixed-timer safety comparison.
- Reworked the header, workspace controls, chart panels, AI decision-support panel and responsive layout.
- Added a real product README and the design-gate records in this folder.

## Preserved

Operator/fleet selection, location and commodity controls, stress testing, simulation functions, weather query and fallback, AI server-function call, chart series and existing simulator/test files.

## Not built or claimed

No physical equipment connection, live room telemetry, room-level fleet registry, executable dispatch, database schema, customer billing or payment integration. The Drizzle schema and Lovable-managed database files were left untouched.

## Verification

NOT RENDERED. Source-level checks only; run the validation commands and inspect desktop/mobile screenshots in the Lovable or local development environment before merging.

## Security follow-up

The repository tree contains a tracked `.env` file. Its contents were deliberately not read or copied. The owner should inspect it privately, remove any real secret from the tracked file, use Lovable Secrets, and rotate any credential that was ever committed. No history rewrite or credential rotation was performed.
