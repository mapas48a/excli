# excli — Product and engineering spec

`excli` is a scaffolding and code-generation CLI for Express.js, in the spirit of `nest` and `npm create vite`.
It removes the manual work of choosing and wiring a stack (language, architecture, ORM, validation, tooling)
and the manual work of creating the same files again and again (controllers, services, routes, ...).
It is built to work well with AI coding agents: every generated project ships agent instructions and a predictable structure.

This document is the contract for all workers. Do not change it without asking the coordinator.

## 1. Repository layout (monorepo, Bun workspaces)

```
excli/
├─ package.json            # root, workspaces: packages/*, apps/*   (owned by coordinator)
├─ README.md / README.es.md
├─ docs/SPEC.md            # this file
├─ packages/cli/           # the npm package "excli"   (CLI worker)
├─ apps/landing/           # Astro landing page        (landing worker)
└─ skills/excli/SKILL.md   # agent skill for using excli (docs worker)
```

Each worker edits ONLY its own directory. Nobody commits; the coordinator commits.

## 2. CLI runtime and packaging requirements

- Language: TypeScript, ESM. Develop, test and build with **Bun** (`bun test`, `bun build`).
- The published artifact MUST run on **Node >= 20** with **npm, pnpm and bun**:
  `npx @mapache47/excli`, `pnpm dlx @mapache47/excli`, `bunx @mapache47/excli`, plus global install. Build to `packages/cli/dist/index.js`
  with a `#!/usr/bin/env node` shebang. The built file must not use `Bun.*` APIs. Use `node:` APIs only at runtime.
- `bin`: `excli` (alias `exc`). `files` includes `dist` and `templates`.
- Templates are plain files on disk under `packages/cli/templates/` (so they can be read, diffed and reviewed). Do not embed them into one giant string.
- Few runtime dependencies (prefer zero or very few: e.g. `@clack/prompts` or `prompts` for the wizard, `picocolors`). No heavy frameworks. Argument parsing may be hand-written or use `mri`/`citty`.
- Package manager detection: from `npm_config_user_agent`, then lockfiles in cwd, then fallback `npm`.
- Every command works non-interactively when flags are given, and with `--yes` uses defaults. If stdin is not a TTY, never prompt: use flags/defaults. Always exit non-zero on failure with a clear message.
- Global flags: `-h/--help`, `-v/--version`, `--dry-run` (print what would be written, write nothing), `--json` where useful for agents (`templates`, `doctor`).

## 3. Commands

### 3.1 `excli new <project-name>` (alias `init`, `create`)
Creates a new Express project in `./<project-name>` (or `.` when name is `.`). Refuse to overwrite a non-empty directory unless `--force`.
Wizard (skipped by flags / `--yes`):

| Flag | Values | Default |
|---|---|---|
| `--lang` | `ts`, `js` | `ts` |
| `--arch` | `mvc`, `mvvm`, `sdd`, `layered` | `mvc` |
| `--orm` | `none`, `prisma`, `drizzle`, `typeorm`, `mongoose` | `none` |
| `--db` | `postgres`, `mysql`, `sqlite`, `mongodb` (validated against orm; sensible default per orm) | per orm |
| `--validation` | `none`, `zod`, `valibot`, `joi`, `class-validator` | `zod` |
| `--pm` | `bun`, `pnpm`, `npm` | detected |
| `--agents` | comma list of `agents-md`, `claude`, `cursor`, `copilot`, or `none` | `agents-md,claude` |
| `--install` / `--no-install` | install dependencies after generating | install |
| `--git` / `--no-git` | `git init` + first commit | git |
| `--template <id>` | skip the wizard and use a named preset | none |
| `--force`, `--yes`, `--dry-run` | | |

Rules:
- Invalid combos are rejected with a helpful message (e.g. `typeorm` + `mongodb` mixes, `class-validator` with `js`).
- Generation is **layered composition**: `base` + `lang` + `arch` + `orm` + `validation` + `agents` layers, merged by a small engine (file copy with `{{var}}` interpolation, plus JSON merge for `package.json`/`tsconfig.json`). Do NOT keep a full copy of every combination on disk.
- Generated project must work out of the box: `<pm> run dev` starts the server with hot reload, `GET /health` returns `{ "status": "ok" }`, `<pm> run build` + `<pm> start` work (for TS), and there is an example resource (`users` or `items`) wired end to end through the chosen architecture, ORM and validation, plus at least one passing test (`vitest` or `bun test`/`node:test`: pick one, keep it consistent) and a typecheck script.
- Dependencies in generated `package.json` use the latest published versions via carets. The engine must not hard-code stale versions: keep versions in a single `versions.ts` map and verify them against the registry in the QA phase.
- After install, print next steps (cd, dev command, generate example).
- ORM layer details: Prisma (schema + client + `db:*` scripts, sqlite default for zero setup), Drizzle (schema + drizzle-kit config, sqlite via better-sqlite3 or libsql default), TypeORM (DataSource + entity, decorators; ts only), Mongoose (model + connection; mongodb). Provide `.env.example` and `docker-compose.yml` for postgres/mysql/mongodb choices.

### 3.2 Architectures (the `--arch` layer)
All include `src/app.ts` (express app factory, testable), `src/server.ts` (listen), `src/index.ts` (entry/barrel, see 3.4), `src/config/env.ts`, `src/middlewares/{error,notFound}`.

- **mvc**: `controllers/`, `models/`, `routes/`, `services/` (optional thin), `views/` is JSON serializers. Folder-per-component, see 3.3.
- **mvvm**: `models/` (domain + persistence), `viewmodels/` (shape and logic for the API response, one per resource), `views/` (response presenters), `controllers/` (thin: call viewmodel, send view), `routes/`.
- **sdd** (Spec-Driven Development): `specs/` folder with a spec template and the example spec (`specs/users.spec.md`: purpose, endpoints, input/output schemas, acceptance criteria, edge cases), code generated to satisfy the spec, tests derived from acceptance criteria, and an `AGENTS.md` workflow section: "read spec -> update spec -> write failing test -> implement -> verify". Underlying code layout is `modules/<feature>/{controller,service,schema,routes,test}`.
- **layered** (clean-ish): `domain/`, `application/` (use cases), `infrastructure/` (db, http), `interfaces/http/` (controllers, routes).

### 3.3 `excli new component <type> <name>` / `excli generate <type> <name>` (aliases `g`, `new c`)
Both of these forms MUST work, and `-name`, `--name`, `-n` and a positional name are all accepted:

```
excli new component controller --name users
excli new component controller -name users
excli g controller users
excli generate service users/profile      # nested path allowed
```

Types: `controller`, `service`, `route`, `model`, `middleware`, `schema` (validation schema, in the project's chosen library), `repository`, `viewmodel`, `view`, `spec`, `interface`, `class`, `resource` (controller + service + route + model + schema + test in one go), `test`.

Behavior:
- **Project detection** (`detect.ts`, unit tested): find the nearest `package.json` upward from cwd; determine: is it an Express project (`express` in deps), TS or JS (`tsconfig.json`, `typescript` dep, existing `.ts` files in `src`), module system (`type: module` => ESM imports with `.js` extension rules when `moduleResolution` is NodeNext, else CommonJS `require`/`module.exports` for JS), package manager, source root (`src` default, `sourceRoot` from `excli.json` if present), architecture (from `excli.json`, falling back to folder heuristics), validation lib and ORM (from `excli.json` or deps). `excli new` writes `excli.json` with the chosen settings so later commands are exact.
- Generated output matches detected language and style (TS => `.ts` with types, JS ESM => `.js` ESM, JS CJS => `.js` CommonJS).
- **Folder per component**: `excli g controller users` creates `src/controllers/users/users.controller.ts` (+ `index.ts` barrel in that folder). Name is normalized to kebab-case for files, PascalCase for classes (`UsersController`), camelCase for variables. Layout for each type follows the architecture (e.g. in `sdd`, `src/modules/users/users.controller.ts`).
- Never overwrite an existing file unless `--force`. Print created / updated files. `--dry-run` supported. `--no-barrel`, `--flat` (no folder) options.
- **Auto-wiring**: after generating, register the component where it makes sense and is safe: a route gets mounted in the router index; a controller is exported from its folder barrel; middleware is exported from its barrel. Wiring edits must be idempotent (running twice does not duplicate lines) and must be done by anchored text edits (e.g. `// excli:routes` marker comments placed in the generated project), failing soft with a printed hint if the marker is missing.

### 3.4 Interfaces and classes with auto-export to the entry
`excli g interface user-dto` and `excli g class mailer` (TS only for `interface`; `class` works in TS and JS) generate the file in the right place (default `src/interfaces/<name>/<name>.interface.ts`, `src/classes/<name>/<name>.class.ts`, override with `--path`) and **append an `export * from './...'` line to the project entry**:
- Entry resolution order: `excli.json` `entry` -> `package.json` `exports["."]` / `module` / `main` (when it points to `dist/...`, map back to the matching source file under the source root, e.g. `dist/index.js` -> `src/index.ts`) -> `src/index.ts` / `src/index.js` -> create `src/index.ts`.
- Use the correct import specifier style for the module system (`./x.js` for NodeNext ESM TS, extensionless otherwise, `require` re-export for CJS).
- Export is idempotent and keeps lines sorted inside an `// excli:exports` block (create the block if missing). `--no-export` disables it.

### 3.5 Other commands
- `excli templates` (alias `list`, `ls`): list available presets and layer options; `--json` for agents. Presets are named combos, e.g. `rest-mvc-ts-zod`, `rest-mvc-ts-prisma`, `rest-mvvm-ts-drizzle`, `rest-sdd-ts-zod`, `api-layered-ts-typeorm`, `rest-mvc-js`, `mongo-mvc-ts-mongoose`. A test must verify every preset resolves to existing layer directories.
- `excli add <orm|validation|agents> [value]`: add a layer to an existing project (installs deps, writes files, updates `excli.json`). Best effort, never destructive.
- `excli doctor`: report detected project info (language, pm, arch, orm, validation, entry, Node/Bun versions) and problems. `--json`.
- `excli --help` prints a Nest-style grouped help with examples.

## 4. Agent-friendly generated projects
Layer `agents` writes, based on `--agents`:
- `AGENTS.md` (primary, tool-agnostic), `CLAUDE.md` (points to AGENTS.md and adds Claude specifics), `.cursor/rules/*.mdc`, `.github/copilot-instructions.md`.
- Content describes: the chosen stack, folder map, naming rules, the exact `excli g ...` commands to add things (agents should prefer the generator over hand-writing files), commands to build/test/lint, and architecture-specific workflow (SDD loop for `sdd`).
- Also add a project-local skill: `.claude/skills/excli-dev/SKILL.md` when `claude` is selected.

## 5. Quality bar and testing
- Unit tests (`bun test`) for: arg parsing, detection, name normalization, entry resolution, barrel editing, idempotent wiring, combo validation, template existence.
- E2E smoke script `packages/cli/scripts/e2e.ts`: for a list of combos, scaffold into a fresh temp dir (outside the repo), install with the chosen pm, typecheck, build, boot the server, `curl /health` and the example resource, run the generated tests, then run several `excli g ...` commands and re-typecheck. It must be runnable by anyone (`bun run e2e -- --combo rest-mvc-ts-zod --pm pnpm`) and print a pass/fail table.
- All verification uses clean directories under a temp dir and fresh shell sessions: no leaked env, no reliance on repo-local node_modules of the CLI itself (install the packed tarball: `bun pm pack` / `npm pack`, then run it through `npx`/`pnpm dlx`/`bunx`-equivalent in a clean temp dir).

## 6. Landing page (`apps/landing`)
Astro (static output), TypeScript, no heavy UI framework (Astro components + a bit of vanilla JS or one small island). Must present everything the CLI offers: the problem (why it exists), install/run commands (npx/pnpm/bunx tabs), the wizard, the architecture options (mvc, mvvm, sdd, layered with folder trees), ORMs, validation libs, component generation (`excli g ...` with before/after file trees), auto-export to entry, TS/JS detection, agent-ready output (AGENTS.md, CLAUDE.md, cursor rules, skill), templates list, FAQ, and a footer link to the GitHub repo. Strong, distinctive visual design (not a generic template), dark/light, responsive, accessible, Lighthouse-friendly. A terminal-style animated demo is expected. Must build with `bun run build` and `pnpm build` and `npm run build`.

## 7. Docs and skill
- `README.md` (English) and `README.es.md`. Must include a "Why this exists" section: the author found it annoying to always prepare the stack by hand (pick structure, install dependencies, wire ORM and validation, repeat) for every new Express project, so `excli` does what `nest` and `vite` do for their ecosystems: pick options once, get a working, agent-ready project. Plus: install/usage, commands reference, architectures, ORM/validation matrix, component generation, entry auto-export, agent files, requirements, contributing, license (MIT).
- `skills/excli/SKILL.md`: an agent skill (frontmatter `name`, `description`) teaching agents when and how to use `excli`: scaffold new projects, prefer `excli g` over hand-written files, flags for non-interactive use, how to read `excli templates --json` and `excli doctor --json`, SDD workflow, common errors.
