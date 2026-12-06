# add
Purpose: add an ORM, validation library, or agent layer without overwriting project files.
Inputs/outputs: layer type/value -> best-effort dependency/config updates.
Acceptance criteria:
1. AC-add-01: updates excli.json and installs selected dependencies without destroying files.
Edge cases: invalid project or layer reports clear actionable failure.
