# detect
Purpose: infer project settings from package metadata and excli.json.
Inputs/outputs: start directory -> typed Detection.
Acceptance criteria:
1. AC-detect-01: finds nearest package.json and Express dependencies.
2. AC-detect-02: honors excli.json language, architecture, ORM, validation, source root, and entry.
3. AC-detect-03: resolves module style and package manager.
Edge cases: malformed config and absent project metadata produce clear errors or defaults.
