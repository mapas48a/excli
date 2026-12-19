---
name: excli
description: Scaffold and extend Express.js projects with the excli CLI. Use when the user wants to create a new Express/Node API, pick an architecture (mvc, mvvm, sdd, layered), wire an ORM (prisma, drizzle, typeorm, mongoose) or validation (zod, valibot, joi, class-validator), or add a controller, service, route, model, middleware, schema, repository, viewmodel, view, spec, interface, class, resource or test to an existing Express project. Also use when a project has excli.json, when running `excli`, `exc`, `excli g`, `excli new`, `excli add`, `excli doctor` or `excli templates`, or when the user asks to bootstrap, scaffold or generate Express boilerplate.
---

# excli

`excli` scaffolds Express.js projects and generates components inside them. Use it instead of hand-writing project setup or boilerplate files.

Binary: `excli` (alias `exc`). Requires Node >= 20. Works with npm, pnpm and bun.

## When to use

- Create a new Express project: `excli new`.
- Add any component to an Express project: `excli g <type> <name>`.
- Add an ORM, validation library or agent files to an existing excli project: `excli add`.
- Check what excli detects about a project: `excli doctor --json`.
- Build a standalone Bun executable: `excli compile` or `<pm> run compile` in a scaffolded project.

Do not hand-write controllers, services, routes, models, schemas or barrel exports. `excli g` follows the project's language, module system and architecture, and wires the result. Hand-written files drift from that.

## Run it

Pick the first that works:

```sh
excli --version            # installed globally
npx @mapache47/excli --version        # or: pnpm dlx @mapache47/excli / bunx @mapache47/excli (once published)
bun run cli --version      # from a source checkout of the excli repo
```

The package is on npm as `@mapache47/excli` (binary `excli`). To work from the source checkout instead: `git clone https://github.com/mapas48a/excli`, `bun install`, then `bun run cli <args>`.

## Rules for agents

1. Never rely on the wizard. In a terminal, `excli new` prompts for anything you did not pass (name, template, language, architecture, ORM, database, validation, package manager, agents, install, git). Pass every option as a flag and add `--yes`. With no TTY, excli never prompts and the project name is required.
2. Preview first with `--dry-run`. It prints what would be written and writes nothing.
3. Do not use `--force` unless the user asked. Without it, excli refuses to overwrite files or a non-empty target directory.
4. Read machine output with `--json`, not by parsing text.
5. Check the exit code. A non-zero exit means failure; the message says why.

## Discover options

```sh
excli templates --json     # presets and layer options
excli doctor --json        # detected project info and problems
```

- `templates --json`: returns `{ templates: [{ id, name, description, tags, stack: { lang, arch, orm, validation, db? } }], layers: { lang, arch, orm, validation } }`. Use it to find valid ids for `--template` and valid values for each layer. Do not guess ids. Current ids: `api-layered-ts-typeorm`, `mongo-mvc-ts-mongoose`, `rest-mvc-js`, `rest-mvc-ts-prisma`, `rest-mvc-ts-zod`, `rest-mvvm-ts-drizzle`, `rest-sdd-ts-zod`, but the command is the source of truth. A `--template` conflicts with `--lang`, `--arch`, `--orm`, `--validation` or `--db` flags that disagree with it.
- `doctor --json`: run it inside a project before generating. It reports `root`, `hasPackage`, `isExpress`, `lang`, `module`, `arch`, `orm`, `validation`, `pm`, `sourceRoot`, `entry`, `db`, `node`, `bun` and `problems`. It exits non-zero when `problems` is not empty. Fix reported problems first. If the language, architecture or entry is wrong, the generated files will be wrong too.

Inspect the keys of the JSON before you rely on them; do not assume field names.

## Compile a standalone executable

`excli compile` builds the detected Express server entry with Bun (Bun >= 1.5). Scaffolds created with `--compile` add `"compile": "excli compile"` and excli as a dev dependency, so use `<pm> run compile` with npm, pnpm or bun. The default output is `bin/server` (`bin/server.exe` on Windows).

- `--outfile <path>` selects the output path.
- `--no-aot` builds a JIT executable. Use this for cross-compilation.
- `--target <bun-target>` selects a Bun target and requires `--no-aot`.
- `--dry-run` prints the exact commands without running them. Pass additional Bun flags after `--`.
- Prisma projects run `prisma generate` first. For Prisma or Drizzle, apply the schema before first run with `<pm> run db:push`.
- `.env` and relative paths resolve from the current directory, so run the binary from the project directory or set environment variables explicitly.

## Create a project

```sh
excli new my-api --lang ts --arch mvc --orm none --validation zod --pm npm --yes
```

| Flag | Values | Default |
|---|---|---|
| `--lang` | `ts`, `js` | `ts` |
| `--module` | `esm`, `cjs` (JavaScript only; `--cjs` is a shortcut) | `esm` |
| `--arch` | `mvc`, `mvvm`, `sdd`, `layered` | `mvc` |
| `--orm` | `none`, `prisma`, `drizzle`, `typeorm`, `mongoose` | `none` |
| `--db` | `postgres`, `mysql`, `sqlite`, `mongodb` (needs an ORM) | `sqlite` for prisma/drizzle/typeorm, `mongodb` for mongoose |
| `--validation` | `none`, `zod`, `valibot`, `joi`, `class-validator` | `zod` |
| `--pm` | `bun`, `pnpm`, `npm` | detected |
| `--agents` | `agents-md`, `claude`, `cursor`, `copilot` (comma list) or `none` | `agents-md,claude` |
| `--install` / `--no-install` | install dependencies | install |
| `--git` / `--no-git` | `git init` and first commit | git |
| `--template <id>` | named preset | none |
| `--force`, `--yes`, `--dry-run` | | |

Aliases: `init`, `create`. Use `.` as the name to scaffold into the current directory.

Recipes:

```sh
# Preset
excli new my-api --template rest-mvc-ts-zod --yes

# Prisma on SQLite (zero setup)
excli new my-api --lang ts --arch layered --orm prisma --validation zod --yes

# Postgres with Drizzle (writes .env.example and docker-compose.yml)
excli new my-api --orm drizzle --db postgres --yes

# MongoDB with Mongoose
excli new my-api --orm mongoose --db mongodb --yes

# Plain JavaScript (ESM), no ORM, Joi
excli new my-api --lang js --validation joi --yes

# JavaScript CommonJS with Prisma
excli new my-api --lang js --module cjs --orm prisma --yes

# Spec-driven project with all agent files
excli new my-api --arch sdd --agents agents-md,claude,cursor,copilot --yes

# Skip install and git (faster, for tests)
excli new my-api --yes --no-install --no-git
```

Rejected combinations (exit code non-zero, message explains):

- `--orm typeorm` with `--lang js`: `typeorm requires TypeScript`. JavaScript supports `prisma`, `drizzle` and `mongoose`.
- `--validation class-validator` with `--lang js`.
- `--module cjs` or `--cjs` with `--lang ts`.
- `--db` with `--orm none`.
- An unsupported database for the ORM: `typeorm` and `drizzle` with `mongodb`; `mongoose` with anything but `mongodb`.
- `--template <id>` together with a flag that contradicts the template.

`--db` must fit the ORM. When you omit it, excli picks the default for the ORM.

Tests in the generated project need no external database: prisma and drizzle prepare a local test database (`scripts/prepare-test-db.mjs`), typeorm uses `sql.js`, mongoose uses `mongodb-memory-server`. On success, excli prints next steps, ending with `npx @mapache47/excli g resource products` (`pnpm dlx` or `bunx` for those managers).

The new project gets an `excli.json` with the chosen settings (`lang`, `arch`, `orm`, `validation`, `agents`, `pm`, `sourceRoot`, `entry`, and `db` with an ORM). Later commands read it, so keep it.

## Generate components

Run inside the project (any subdirectory works; excli looks upward for `package.json`).

```sh
excli g controller users
excli g service users
excli g route users
excli g resource posts            # repository + model + service + schema + controller + route + test
excli generate service users/profile
excli new component controller --name users
```

All of these name forms work: positional, `--name users`, `-name users`, `-n users`.

Types: `controller`, `service`, `route`, `model`, `middleware`, `schema`, `repository`, `viewmodel`, `view`, `spec`, `interface`, `class`, `resource`, `test`.

Notes:

- Prefer `resource` when adding a whole feature: it creates repository, model, service, schema, controller, routes and a test, mounts the route in `src/app.ts` and exports through barrels. Standalone components are self-contained: `g controller` also creates the repository, service and schema it imports, `g service` also creates its repository, and `g route` creates and mounts the controller chain. `middleware`, `view`, `model`, `repository`, `schema`, `test`, `interface` and `class` create only themselves. Still run the typecheck after generating.
- Names are normalized: files kebab-case, classes PascalCase (`UsersController`), variables camelCase. Pass the plain name (`users`, `user-dto`).
- Output is one folder per component, with an `index.ts` barrel (an `// excli:exports` block). Example: `src/controllers/users/users.controller.ts`. In `sdd`: `src/modules/users/users.controller.ts`.
- Flags: `--dry-run`, `--force`, `--no-barrel`, `--flat` (put the files in the layer folder, no per-component folder), `--path <dir>`, `--no-export` (for `interface` and `class`), `--force-detect` (skip the Express check).
- Routes are mounted in `src/app.ts` and components are exported from their barrels automatically. The edits are idempotent, so running the same command twice is safe.
- If excli prints a hint about a missing marker (such as `// excli:routes`), add the marker line back where the hint says, or make the one-line wiring edit by hand, then continue.
- After generating, run the project's typecheck and tests.

### Interfaces and classes

```sh
excli g interface user-dto        # TypeScript only; JavaScript projects fail with "Interfaces require a TypeScript project"
excli g class mailer              # TypeScript and JavaScript
```

Defaults: `src/interfaces/<name>/<name>.interface.ts` and `src/classes/<name>/<name>.class.ts` (in `sdd` projects they go under `src/modules/<name>/`). A JavaScript project's `AGENTS.md` does not list `interface`. excli appends `export * from './...'` to the project entry, inside a sorted `// excli:exports` block. It resolves the entry from `excli.json` `entry`, then `package.json` `exports["."]` / `module` / `main` (mapped from `dist/` back to `src/`), then `src/index.ts` or `src/index.js`, and otherwise creates `src/index.ts`. Use `--no-export` to skip the export line.

## Add a layer to an existing project

```sh
excli add orm prisma --force
excli add agents cursor
```

- `add orm <prisma|drizzle|typeorm|mongoose>` works only on a project with no ORM (`orm: none`). If an ORM is configured, the same ORM prints `Already configured: orm <name>` and exits 0; a different one fails with `ORM already configured: <name>; scaffold a new project or remove it first`. It rewrites the example API layer (app, server, routes, models, controllers, repository), updates `package.json` and `excli.json`, and installs dependencies (skip with `--no-install`). It refuses without `--force`, and saves every file it replaces as `<file>.excli-bak` (review the backups, then delete them). Preview with `--dry-run`. Do not run it on a project with hand-written code in those files.
- `add validation <lib>` is always refused, including `none`: it cannot wire the existing controller or remove the configured layer. Choose validation at `excli new --validation` (use `--validation none` for no validation).
- `add agents <list>` (for example `cursor,copilot`) writes the agent files and merges them into `excli.json`. It refuses to overwrite an existing agent file without `--force`.
- `typeorm` needs TypeScript. Review `git diff` afterward.

## Spec-driven workflow (`--arch sdd`)

In an `sdd` project, specs come first. Code lives in `src/modules/<feature>/{controller,service,schema,routes,test}`, and specs live in `specs/`. The starter spec is `specs/users.spec.md`; `spec.md` and `WORKFLOW.md` at the project root describe the workflow; `excli g spec <feature>` creates `specs/<feature>.spec.md`; it needs a new name, because it refuses to overwrite an existing spec such as `users` without `--force`. A spec covers purpose, endpoints, input and output schemas, acceptance criteria and edge cases.

For every change:

1. Read the spec: the feature's file in `specs/`.
2. Update the spec to describe the new behavior. Add acceptance criteria.
3. Write a failing test derived from the acceptance criteria.
4. Implement the code. Create files with `excli g ...`, then fill them in.
5. Verify: run tests, typecheck and build until they pass.

Start a new feature with `excli g spec <feature>` (creates `specs/<feature>.spec.md`; pick a name that has no spec yet) and `excli g resource <feature>`, then follow the loop. Never implement before the spec and a failing test exist.

## Generated project facts

- `<pm> run dev` starts the server with hot reload. `GET /health` returns `{ "status": "ok" }`.
- `<pm> run build` then `<pm> start` for TypeScript.
- Entry files: `src/app.ts` (app factory), `src/server.ts` (listen), `src/index.ts` (entry and barrel), `src/config/env.ts`, `src/middlewares/{error,notFound}`.
- Agent files, depending on `--agents`: `AGENTS.md`, `CLAUDE.md`, `.cursor/rules/*.mdc`, `.github/copilot-instructions.md`, `.claude/skills/excli-dev/SKILL.md`. Read `AGENTS.md` in the project; it lists the exact commands for that stack.

## Troubleshooting

| Symptom | Cause and fix |
|---|---|
| Refuses to write: target not empty | Pick another name, or pass `--force` only if the user agreed. |
| Combination rejected | Read the message. Change `--orm`, `--db`, `--validation` or `--lang` to a valid combo. |
| "Not an Express project" or wrong language detected | Run `excli doctor --json`. Run from inside the project. Check `express` is in dependencies and `excli.json` is correct. |
| File already exists | excli never overwrites. Review the file; use `--force` only when told to. |
| Wiring hint printed, marker missing | The `// excli:routes` or `// excli:exports` marker was removed. Restore it, rerun, or edit one line by hand. |
| Import path errors (`.js` extension) | NodeNext ESM TypeScript needs `./x.js` specifiers. excli follows the project's module system; confirm with `doctor`, and do not hand-edit specifiers to a different style. |
| `add validation <lib>` or `add validation none` refused | By design. Scaffold with `--validation`, or add the library and schema by hand with `excli g schema <name>`. |
| `add orm` refuses | Without `--force`: it rewrites files, so rerun with `--force` after checking `--dry-run`. With `ORM already configured`: the project already has an ORM; scaffold a new project instead. |
| `g interface` fails in a JavaScript project | Interfaces are TypeScript only. Use `g class`, or JSDoc types. |
| Wrong architecture layout | `excli.json` `arch` decides it. Check that file instead of guessing. |
| Command not found | Use `npx @mapache47/excli`, or `bun run cli` from a source checkout. |
| Node version error | Needs Node >= 20. |

When unsure, run `excli --help` or `excli <command> --help` (`new`, `g`, `add`, `doctor` and `templates` each have full help), and use `--dry-run` to preview.
