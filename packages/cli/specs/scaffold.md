# scaffold
Purpose: compose a runnable Express project from independent layers.
Inputs/outputs: project name/options -> generated file plan and writes.
Acceptance criteria:
1. AC-scaffold-01: rejects incompatible language, architecture, ORM, database, and validation options.
2. AC-scaffold-02: generates health and users endpoints for each supported architecture and language.
3. AC-scaffold-03: writes excli.json, ORM/validation artifacts, and agent selection.
4. AC-scaffold-08: with compile on, adds the `compile` script for `src/server.<ts|js>`, ignores `bin/`, records `"compile": true`, and notes it in AGENTS.md and CLAUDE.md.
5. AC-scaffold-09: with compile off, generated output is byte identical to a project without the option.
6. AC-scaffold-10: `add agents` keeps the compile note on a compile project.
Edge cases: refuse nonempty target unless forced; dry run writes nothing.
