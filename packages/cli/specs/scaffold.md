# scaffold
Purpose: compose a runnable Express project from independent layers.
Inputs/outputs: project name/options -> generated file plan and writes.
Acceptance criteria:
1. AC-scaffold-01: rejects incompatible language, architecture, ORM, database, and validation options.
2. AC-scaffold-02: generates health and users endpoints for each supported architecture and language.
3. AC-scaffold-03: writes excli.json, ORM/validation artifacts, and agent selection.
Edge cases: refuse nonempty target unless forced; dry run writes nothing.
