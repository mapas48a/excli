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

Do not hand-write controllers, services, routes, models, schemas or barrel exports. `excli g` follows the project's language, module system and architecture, and wires the result. Hand-written files drift from that.

## Run it

Pick the first that works:

```sh
excli --version            # installed globally
npx excli --version        # or: pnpm dlx excli / bunx excli (once published)
bun run cli --version      # from a source checkout of the excli repo
```

If the package is not published yet, use the source checkout: `git clone https://github.com/mapas48a/excli`, `bun install`, then `bun run cli <args>`.

## Rules for agents

1. Never rely on prompts. Pass every option as a flag and add `--yes`. With no TTY, excli never prompts, but flags make the result explicit.
2. Preview first with `--dry-run`. It prints what would be written and writes nothing.
3. Do not use `--force` unless the user asked. Without it, excli refuses to overwrite files or a non-empty target directory.
4. Read machine output with `--json`, not by parsing text.
5. Check the exit code. A non-zero exit means failure; the message says why.

## Discover options

```sh
excli templates --json     # presets and layer options
excli doctor --json        # detected project info and problems
```

- `templates --json`: use it to find valid preset ids for `--template` and the valid values for each layer. Do not guess preset names. Known examples include `rest-mvc-ts-zod`, `rest-mvc-ts-prisma`, `rest-mvvm-ts-drizzle`, `rest-sdd-ts-zod`, `api-layered-ts-typeorm`, `rest-mvc-js` and `mongo-mvc-ts-mongoose`, but the command is the source of truth.
- `doctor --json`: run it inside a project before generating. It reports language, package manager, architecture, ORM, validation, entry file, Node and Bun versions, and problems. Fix reported problems first. If the language, architecture or entry is wrong, the generated files will be wrong too.

Inspect the keys of the JSON before you rely on them; do not assume field names.

## Create a project

```sh
excli new my-api --lang ts --arch mvc --orm none --validation zod --pm npm --yes
```

| Flag | Values | Default |
|---|---|---|
| `--lang` | `ts`, `js` | `ts` |
| `--arch` | `mvc`, `mvvm`, `sdd`, `layered` | `mvc` |
| `--orm` | `none`, `prisma`, `drizzle`, `typeorm`, `mongoose` | `none` |
| `--db` | `postgres`, `mysql`, `sqlite`, `mongodb` | per ORM |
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

# Plain JavaScript, no ORM, Joi
excli new my-api --lang js --validation joi --yes

# Spec-driven project with all agent files
excli new my-api --arch sdd --agents agents-md,claude,cursor,copilot --yes

# Skip install and git (faster, for tests)
excli new my-api --yes --no-install --no-git
```

Rejected combinations (the error explains them):

- `typeorm` with `mongodb`. Use `mongoose` for MongoDB.
- `class-validator` with `--lang js`.
- `typeorm` with `--lang js` (TypeScript only).

`--db` must fit the ORM. When you omit it, excli picks a default for the ORM.

The new project gets an `excli.json` with the chosen settings. Later commands read it, so keep it.

## Generate components

Run inside the project (any subdirectory works; excli looks upward for `package.json`).

```sh
excli g controller users
excli g service users
excli g route users
excli g resource posts            # controller + service + route + model + schema + test
excli generate service users/profile
excli new component controller --name users
```

All of these name forms work: positional, `--name users`, `-name users`, `-n users`.

Types: `controller`, `service`, `route`, `model`, `middleware`, `schema`, `repository`, `viewmodel`, `view`, `spec`, `interface`, `class`, `resource`, `test`.

Notes:

- Prefer `resource` when adding a whole feature. Use single types to fill gaps.
- Names are normalized: files kebab-case, classes PascalCase (`UsersController`), variables camelCase. Pass the plain name (`users`, `user-dto`).
- Output is one folder per component, with an `index.ts` barrel. Example: `src/controllers/users/users.controller.ts`. In `sdd`: `src/modules/users/users.controller.ts`.
- Flags: `--dry-run`, `--force`, `--no-barrel`, `--flat` (no folder), `--path <dir>` (for `interface` and `class`), `--no-export`.
- Routes are mounted, and controllers and middleware are exported from their barrels, automatically. The edits are idempotent, so running the same command twice is safe.
- If excli prints a hint about a missing marker (such as `// excli:routes`), add the marker line back where the hint says, or make the one-line wiring edit by hand, then continue.
- After generating, run the project's typecheck and tests.

### Interfaces and classes

```sh
excli g interface user-dto        # TypeScript only
excli g class mailer              # TypeScript and JavaScript
```

Defaults: `src/interfaces/<name>/<name>.interface.ts` and `src/classes/<name>/<name>.class.ts`. excli appends `export * from './...'` to the project entry, inside a sorted `// excli:exports` block. It resolves the entry from `excli.json` `entry`, then `package.json` `exports["."]` / `module` / `main` (mapped from `dist/` back to `src/`), then `src/index.ts` or `src/index.js`, and otherwise creates `src/index.ts`. Use `--no-export` to skip the export line.

## Add a layer to an existing project

```sh
excli add orm prisma
excli add validation zod
excli add agents cursor
```

Best effort and non-destructive. It installs dependencies, writes files and updates `excli.json`. Review `git diff` afterward.

## Spec-driven workflow (`--arch sdd`)

In an `sdd` project, specs come first. Code lives in `src/modules/<feature>/{controller,service,schema,routes,test}`, and specs live in `specs/<feature>.spec.md` (purpose, endpoints, input and output schemas, acceptance criteria, edge cases).

For every change:

1. Read the spec: `specs/<feature>.spec.md`.
2. Update the spec to describe the new behavior. Add acceptance criteria.
3. Write a failing test derived from the acceptance criteria.
4. Implement the code. Create files with `excli g ...`, then fill them in.
5. Verify: run tests, typecheck and build until they pass.

Start a new feature with `excli g spec <feature>` and `excli g resource <feature>`, then follow the loop. Never implement before the spec and a failing test exist.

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
| Wrong architecture layout | `excli.json` `arch` decides it. Check that file instead of guessing. |
| Command not found | Use `npx excli`, or `bun run cli` from a source checkout. |
| Node version error | Needs Node >= 20. |

When unsure, run `excli --help` or `excli <command> --help`, and use `--dry-run` to preview.
