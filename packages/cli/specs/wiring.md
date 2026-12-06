# wiring
Purpose: safely edit generated marker blocks and exports.
Inputs/outputs: project path and additions -> updated files.
Acceptance criteria:
1. AC-wiring-01: route registration is anchored and idempotent.
2. AC-wiring-02: barrel and entry exports are sorted and idempotent.
3. AC-wiring-03: resolves dist entries to source and supports ESM and CJS.
Edge cases: missing marker yields a useful soft failure.
