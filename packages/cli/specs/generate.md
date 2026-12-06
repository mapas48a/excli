# generate
Purpose: generate project components and auto-wire safe exports/routes.
Inputs/outputs: type/name/project -> file plan.
Acceptance criteria:
1. AC-generate-01: normalizes nested names and generates folder-per-component output.
2. AC-generate-02: creates interfaces/classes and exports through detected entry.
3. AC-generate-03: route and barrel wiring is idempotent.
Edge cases: reject unsupported component/language combinations and overwrite without force.
