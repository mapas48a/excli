# excli

> Scaffolding and code generation for Express.js, in the spirit of `nest` and `npm create vite`.

English | [Español](README.es.md)

`excli` creates a working Express project from a few choices (language, architecture, ORM, validation, tooling). It then generates controllers, services, routes and more inside that project. Every generated project ships instructions for AI coding agents.

## Why this exists

Every new Express project started the same way for the author. Pick a folder structure. Install dependencies. Wire an ORM. Wire validation. Set up TypeScript, tests and scripts. Then repeat the same steps for the next project, and create the same controller, service and route files again and again.

That work is repetitive and easy to get wrong. Other ecosystems solved it: `nest` for NestJS, `npm create vite` for Vite. Express has no such tool.

`excli` does for Express what those tools do for their ecosystems. You pick the options once, and you get a working, agent-ready project. Later, you generate new components with one command instead of hand-writing boilerplate.

## Status

Landing: https://excli-landing.vercel.app

Version `0.2.0`, published on npm as [`@mapache47/excli`](https://www.npmjs.com/package/@mapache47/excli). Run it with `npx @mapache47/excli new my-api` (or `pnpm dlx` / `bunx`). The unscoped name `excli` is not available on npm because it is too similar to an existing package, so the package is scoped. The binary is still called `excli`.

## Requirements

- Node.js >= 20
- One of: npm, pnpm, bun

## Install

Use `npx` (or your package manager's equivalent) with no install, or install globally. You can also run from source.

### With `npx`

```sh
npx @mapache47/excli new my-api
pnpm dlx @mapache47/excli new my-api
bunx @mapache47/excli new my-api
```

Global install, then use the short binary:

```sh
npm i -g @mapache47/excli   # or: pnpm add -g / bun add -g
excli new my-api
```

The binary is `excli`, with the alias `exc`. The `excli` commands in the rest of this document assume a global install; otherwise prefix them with `npx @mapache47/excli`.

### From source

```sh
git clone https://github.com/mapas48a/excli.git
cd excli
bun install
bun run cli --help
bun run cli new my-api
```

Use `bun run cli` in place of `excli` for every command in this document when you run from source. See [CONTRIBUTING.md](CONTRIBUTING.md) for the development setup.

## Quick start

```sh
excli new my-api            # interactive wizard
cd my-api
npm run dev                 # or pnpm / bun; hot reload
curl localhost:3000/health  # {"status":"ok"}
excli g resource posts      # repository, model, service, schema, controller, routes, test
```

When excli finishes, it prints next steps, including a hint for your package manager: `npx @mapache47/excli g resource products` (`pnpm dlx @mapache47/excli ...` with pnpm, `bunx @mapache47/excli ...` with bun).

Run non-interactively with flags:

```sh
excli new my-api --lang ts --arch mvc --orm prisma --validation zod --pm pnpm --yes
```

### Wizard

When stdin is a terminal and you did not pass `--yes`, `excli new` asks questions. It skips every question you already answered with a flag. The order is: project name (Enter for the current directory), template id (Enter for a custom setup), language, architecture, ORM, database (only when you chose an ORM), validation, package manager, agent files, install dependencies, initialize git, add a standalone binary script (default no; not asked if you passed `--compile`).

If you pick a template, the language, architecture, ORM and validation come from it. A flag that conflicts with the template is an error (`--template rest-mvc-js conflicts with --lang ts`).

If stdin is not a terminal, excli never prompts and the project name is required.

## Commands

### `excli new <project-name>`

Aliases: `init`, `create`. Creates the project in `./<project-name>`, or in the current directory when the name is `.`. It refuses to write into a non-empty directory unless you pass `--force`.

| Flag | Values | Default |
|---|---|---|
| `--lang` | `ts`, `js` | `ts` |
| `--module` | `esm`, `cjs` (JavaScript only); `--cjs` is a shortcut for `--module cjs` | `esm` |
| `--arch` | `mvc`, `mvvm`, `sdd`, `layered` | `mvc` |
| `--orm` | `none`, `prisma`, `drizzle`, `typeorm`, `mongoose` | `none` |
| `--db` | `postgres`, `mysql`, `sqlite`, `mongodb` | per ORM (see below) |
| `--validation` | `none`, `zod`, `valibot`, `joi`, `class-validator` | `zod` |
| `--pm` | `bun`, `pnpm`, `npm` | detected |
| `--agents` | comma list of `agents-md`, `claude`, `cursor`, `copilot`, or `none` | `agents-md,claude` |
| `--install` / `--no-install` | install dependencies after generating | install |
| `--git` / `--no-git` | `git init` and a first commit | git |
| `--compile` | add a `compile` script that builds a standalone binary (see below) | off |
| `--template <id>` | use a named preset (see `excli templates`) | none |
| `--force`, `--yes`, `--dry-run` | overwrite, skip the wizard, print without writing | off |

The package manager is detected from `npm_config_user_agent`, then from lockfiles in the current directory, and falls back to `npm`. With `--dry-run`, excli prints `Would write ...` for every file and writes nothing. If the install or the git step fails, excli discards the incomplete project.

Invalid combinations are rejected with a message:

| Combination | Error |
|---|---|
| `--lang js` with `--orm typeorm` | `typeorm requires TypeScript` |
| `--lang js` with `--validation class-validator` | `class-validator requires TypeScript` |
| `--lang ts` with `--cjs` / `--module cjs` | `CommonJS output is supported only for JavaScript projects` |
| `--orm none` with `--db <x>` | `A database cannot be selected when --orm is none` |
| an ORM with an unsupported database | for example `typeorm does not support database mongodb` |
| `--template <id>` with a conflicting flag | `--template <id> conflicts with --<flag> <value>` |

`excli new` writes `excli.json` with your choices (`lang`, `arch`, `orm`, `validation`, `agents`, `pm`, `sourceRoot`, `entry`, plus `db` when you chose an ORM), so later commands are exact.

### Standalone binary

`excli new my-api --compile` adds the script `"compile": "excli compile"`, adds excli as a dev dependency, ignores `bin/` and records `"compile": true` in `excli.json`. Build it with `<pm> run compile`.

- Bun >= 1.5 is needed only to build. The binary runs without Bun.
- AOT builds for the host platform. Use `--no-aot --target <bun-target>` to cross-compile a JIT executable.
- AOT compilation type checks TypeScript. It builds JavaScript without type checking.
- Native or dynamic requires may need extra flags (see the Bun docs).
- At run time the binary reads real environment variables and `.env` (dotenv), as the app already does.
- `.env` and relative paths such as `file:./dev.db` resolve from the current directory. Run the binary from the project directory, or set the environment variables explicitly.

`excli compile` wraps Bun’s AOT compiler. Use `--outfile <path>`, `--no-aot` for JIT (required with cross-compilation `--target <bun-target>`), `--dry-run`, or pass Bun flags after `--`. Prisma projects run `prisma generate` first. Run `<pm> run compile`; apply ORM schema before first run with `<pm> run db:push` when the scaffold provides that script. `.env` and relative paths resolve from the current directory.

`excli doctor` reports `compile needs Bun >= 1.5` when the project uses it and Bun is missing or older.

### `excli new component <type> <name>`

Aliases: `excli generate <type> <name>`, `excli g <type> <name>`, `excli new c ...`.

Both forms work, and the name can be given as `--name`, `-name`, `-n` or as a positional argument:

```sh
excli new component controller --name users
excli new component controller -name users
excli g controller users
excli generate service users/profile      # nested path
```

See [Component generation](#component-generation).

### `excli templates`

Aliases: `list`, `ls`. Lists templates (presets) and the layer options. Use `--json` for machine-readable output: `{ "templates": [{ id, name, description, tags, stack }], "layers": { lang, arch, orm, validation } }`.

Current templates: `api-layered-ts-typeorm`, `mongo-mvc-ts-mongoose`, `rest-mvc-js`, `rest-mvc-ts-prisma`, `rest-mvc-ts-zod`, `rest-mvvm-ts-drizzle`, `rest-sdd-ts-zod`. Run `excli templates` for the authoritative list.

```sh
excli new my-api --template rest-mvc-ts-zod
```

Templates are folders under `packages/cli/templates/<id>/index.ts`, discovered automatically. See [Adding a template](CONTRIBUTING.md#add-a-template-in-5-steps).

### `excli add <orm|validation|agents> [value]`

Adds a layer to an existing Express project.

| Command | Behavior |
|---|---|
| `excli add orm <prisma\|drizzle\|typeorm\|mongoose>` | Rewrites the example API layer (app, server, routes, models, controllers, repository) to use the ORM, updates `package.json` and `excli.json`, then installs dependencies (skip with `--no-install`). Because it rewrites files, it refuses to run without `--force`. Every file it replaces is first saved next to it as `<file>.excli-bak`. `--dry-run` lists the files. |
| `excli add validation <none\|zod\|valibot\|joi\|class-validator>` | Always refused, with a hint to scaffold with `--validation`. Adding a library cannot wire the existing controller, and `none` cannot remove the configured layer. Run `excli new <name> --validation none` to start without validation. |
| `excli add agents <list>` | Writes the agent files (for example `cursor,copilot`) and merges them into `excli.json`. It refuses to overwrite an existing agent file without `--force`. |

The same language rules apply: `typeorm` needs TypeScript. `add orm` also refuses to replace an ORM. Asking for the ORM the project already uses prints `Already configured: orm prisma` and changes nothing. Asking for a different one fails with `ORM already configured: prisma; scaffold a new project or remove it first`. Run it on a project without an ORM (`orm: none`).

```sh
excli add orm prisma --force
excli add agents cursor,copilot
```

### `excli doctor`

Reports detected project info and problems. Text output:

```
Express project: yes
Language: ts
Package manager: pnpm
Architecture: mvc
ORM: none
Validation: zod
Entry: src/index.ts
Node: v22.12.0
Bun: 1.2.0
Problems: none
```

`--json` adds `root`, `hasPackage`, `module`, `sourceRoot` and `db`, and lists problems in a `problems` array. It exits non-zero when it finds problems. Run it from inside a project.

### Global flags

| Flag | Meaning |
|---|---|
| `-h`, `--help` | Grouped help with examples. Every command has its own full help: `excli new --help`, `excli g --help`, `excli add --help`, `excli doctor --help`, `excli templates --help` |
| `-v`, `--version` | Print the version |
| `--dry-run` | Print what would be written; write nothing |
| `--json` | Machine-readable output (`templates`, `doctor`) |

## Architectures

Every architecture includes `src/app.ts` (a testable app factory), `src/server.ts` (listen), `src/index.ts` (entry and barrel), `src/config/env.ts`, `src/middlewares/{error,notFound}`, an example `users` repository and one test in `src/test/`. In `mvc`, `mvvm` and `sdd` the repository is `src/db/users.repository.ts`; `layered` keeps it in `infrastructure/repositories/`. The trees below come from real output of `excli new <name> --arch <arch> --yes` (TypeScript, no ORM, zod). Empty `.gitkeep` files are omitted.

### `mvc`

```
src/
├─ app.ts
├─ index.ts
├─ server.ts
├─ config/env.ts
├─ controllers/users/users.controller.ts
├─ db/users.repository.ts
├─ middlewares/{error,notFound}.ts
├─ models/users/users.model.ts
├─ routes/users/{users.routes.ts,user.schema.ts}
├─ services/users/users.service.ts
├─ test/app.test.ts
└─ views/                          # JSON serializers go here
```

### `mvvm`

```
src/
├─ app.ts  index.ts  server.ts
├─ config/env.ts
├─ controllers/users/users.controller.ts
├─ db/users.repository.ts
├─ middlewares/{error,notFound}.ts
├─ models/users/users.model.ts
├─ routes/users/{users.routes.ts,user.schema.ts}
├─ test/app.test.ts
├─ viewmodels/users/users.viewmodel.ts
└─ views/users/users.view.ts
```

### `sdd`

Spec-Driven Development. The project root also gets `spec.md`, `WORKFLOW.md` and `specs/users.spec.md`.

```
specs/users.spec.md
spec.md
WORKFLOW.md
src/
├─ app.ts  index.ts  server.ts
├─ config/env.ts
├─ db/users.repository.ts
├─ middlewares/{error,notFound}.ts
├─ modules/users/
│  ├─ users.controller.ts
│  ├─ users.routes.ts
│  ├─ users.service.ts
│  └─ user.schema.ts
└─ test/app.test.ts
```

The generated `AGENTS.md` describes the loop: read spec, update spec, write failing test, implement, verify.

### `layered`

```
src/
├─ app.ts  index.ts  server.ts
├─ application/list-users.ts
├─ config/env.ts
├─ domain/                                  # empty, ready for your entities
├─ infrastructure/repositories/users.repository.ts
├─ interfaces/http/
│  ├─ controllers/users.controller.ts
│  └─ routes/{users.routes.ts,user.schema.ts}
├─ middlewares/{error,notFound}.ts
└─ test/app.test.ts
```

With an ORM, the database client goes in `infrastructure/db/` (for example `infrastructure/db/client.ts`).

## ORM and validation

| `--orm` | What you get | Supported `--db` | Default `--db` |
|---|---|---|---|
| `none` | In-memory example repository | none (a `--db` is rejected) | none |
| `prisma` | Schema, `prisma.config.ts`, client, `scripts/prepare-test-db.mjs` | `postgres`, `mysql`, `sqlite`, `mongodb` | `sqlite` |
| `drizzle` | Schema, `drizzle.config.ts` (`drizzle-kit`) | `postgres`, `mysql`, `sqlite` | `sqlite` |
| `typeorm` | DataSource and entity with decorators | `postgres`, `mysql`, `sqlite` | `sqlite` |
| `mongoose` | Model and connection | `mongodb` | `mongodb` |

- Every ORM project gets `.env.example` with `DATABASE_URL`. `postgres`, `mysql` and `mongodb` choices also get `docker-compose.yml`.
- `prisma` and `drizzle` create the schema before `dev` and `start` through `predev` and `prestart` scripts (`prisma db push`, `drizzle-kit push`). Prisma also runs `prisma generate` before `build` and `typecheck`.
- **JavaScript** supports `prisma`, `drizzle` and `mongoose`, in ESM and CommonJS. `typeorm` is TypeScript only and is rejected with `--lang js`.
- **Tests** run with `node:test` through `tsx` (TypeScript) or `node --test` and need no external database: `prisma` and `drizzle` prepare a local test database (`scripts/prepare-test-db.mjs`; override with `TEST_DATABASE_URL`), and Prisma runs the tests through `scripts/run-tests.mjs`, `typeorm` uses an in-process `sql.js` database, and `mongoose` starts `mongodb-memory-server`.

| `--validation` | Notes |
|---|---|
| `none` | No validation layer |
| `zod` | Default |
| `valibot` | |
| `joi` | |
| `class-validator` | TypeScript only; rejected with `--lang js`. Adds `class-transformer` and `reflect-metadata`. |

## Generated project

A generated project works out of the box:

- `<pm> run dev` starts the server with hot reload (`tsx watch` for TypeScript).
- `GET /health` returns `{ "status": "ok" }`, and the example `users` resource is wired end to end through your architecture, ORM and validation.
- `<pm> run build` and `<pm> start` work (TypeScript).
- `<pm> test` runs the included test, and `<pm> run typecheck` runs `tsc --noEmit` (TypeScript).

Dependencies use caret ranges on the latest published versions, kept in one `versions.ts` map in the CLI.

Generation is layered composition. `base`, `lang`, `arch`, `orm`, `validation` and `agents` layers are merged by a small engine, and templates can add overlay files on top. The layers live in `packages/cli/layers/`.

### JavaScript module systems

With `--lang js`, `--module esm` (default) produces ESM with `import`. `--module cjs` (or `--cjs`) produces CommonJS with `require` and `module.exports`. Later `excli g` commands detect which one the project uses.

## Component generation

Run these commands inside a project created by `excli`.

Types: `controller`, `service`, `route`, `model`, `middleware`, `schema`, `repository`, `viewmodel`, `view`, `spec`, `interface`, `class`, `resource`, `test`.

- `schema` is a validation schema in the project's chosen library.
- `resource` creates repository, model, service, schema, controller, routes and a test in one go, and mounts the routes in `src/app.ts`. Use it to add a whole feature.
- **Standalone components are self-contained.** `excli g controller products` also creates the repository, service and schema the controller imports, so the project still typechecks. `excli g service users/profile` also creates the repository it uses. `excli g route things` also creates and mounts the controller chain. Pure files such as `middleware`, `view`, `model`, `repository`, `schema`, `test`, `interface` and `class` create only themselves. `excli g spec billing` creates `specs/billing.spec.md`; it refuses an existing name without `--force`, so in an `sdd` project (which already has `specs/users.spec.md`) use a new name.

```sh
excli g controller products
excli new component controller --name orders
excli g resource posts
```

`excli g resource posts` in an `mvc` project prints:

```
Created src/repositories/posts/posts.repository.ts
Created src/repositories/posts/index.ts
Created src/models/posts/posts.model.ts
Created src/models/posts/index.ts
Created src/services/posts/posts.service.ts
Created src/services/posts/index.ts
Created src/schemas/posts/posts.schema.ts
Created src/schemas/posts/index.ts
Created src/controllers/posts/posts.controller.ts
Created src/controllers/posts/index.ts
Created src/routes/posts/posts.routes.ts
Created src/routes/posts/index.ts
Updated src/app.ts
Created src/test/posts.test.ts
```

Every component folder gets an `index.ts` barrel. A barrel holds an `// excli:exports` block:

```ts
// src/controllers/products/index.ts
// excli:exports
export * from './products.controller.js';
```

In `src/app.ts`, the route wiring adds an import and a mount line above the `// excli:routes` marker:

```ts
import { postsRouter } from './routes/posts/posts.routes.js';
app.use('/posts', postsRouter);
// excli:routes
```

How it behaves:

- **Project detection.** excli finds the nearest `package.json` upward from the current directory. It detects Express, TypeScript or JavaScript, the module system (ESM or CommonJS), the package manager, the source root, the architecture, the validation library and the ORM. It reads `excli.json` first, then falls back to dependencies and folder heuristics. Outside an Express project it stops with `No Express project detected`; `--force-detect` overrides that.
- **Matching output.** TypeScript produces `.ts` with types. JavaScript ESM produces `.js` ESM. JavaScript CommonJS produces `.js` CommonJS.
- **Folder per component.** Names are normalized: kebab-case for files, PascalCase for classes (`UsersController`), camelCase for variables. Nested names such as `users/profile` are allowed. The layout follows the architecture. For example, in `sdd` the output is `src/modules/users/users.controller.ts`.
- **Safe by default.** excli never overwrites an existing file unless you pass `--force`. It prints the files it creates and updates. `--dry-run` prints `Would write ...` and writes nothing.
- **Options.** `--no-barrel` skips the barrel file. `--flat` puts files in the layer folder with no per-component folder (`excli g service users/profile --flat` writes `src/services/profile.service.ts`). `--force` allows overwriting. `--path <dir>` overrides the location. `--no-export` skips the entry export for `interface` and `class`. `--force-detect` skips the Express check.
- **Auto-wiring.** Routes are mounted in `src/app.ts`, and components are exported from their folder barrels. Edits are idempotent, so running twice does not duplicate lines. They use anchored text edits (`// excli:routes` and `// excli:exports` markers in the generated project). If `src/app.ts` is missing, excli prints a `Hint:` line and continues.

## Entry auto-export

```sh
excli g interface user-dto
excli g class mailer
```

`interface` is TypeScript only: in a JavaScript project `excli g interface` fails with `Interfaces require a TypeScript project`, and the generated `AGENTS.md` does not list it. `class` works in TypeScript and JavaScript. Default locations (in `sdd` projects they go under `src/modules/<name>/`):

- `src/interfaces/<name>/<name>.interface.ts`
- `src/classes/<name>/<name>.class.ts`

Use `--path` to override. excli then appends an `export * from './...'` line to the project entry. The entry is resolved in this order:

1. `entry` in `excli.json`
2. `package.json` `exports["."]`, `module` or `main`. When it points to `dist/...`, excli maps it back to the matching source file (`dist/index.js` becomes `src/index.ts`).
3. `src/index.ts` or `src/index.js`
4. A new `src/index.ts`

The import specifier follows the module system: `./x.js` for NodeNext ESM TypeScript, extensionless otherwise, and a `require` re-export for CommonJS.

The export is idempotent and keeps lines sorted inside an `// excli:exports` block. excli creates the block if it is missing. Use `--no-export` to disable it.

## Agent-ready output

The `agents` layer writes files based on `--agents`:

| Value | File |
|---|---|
| `agents-md` | `AGENTS.md` (primary, tool-agnostic) |
| `claude` | `CLAUDE.md` (points to `AGENTS.md`, adds Claude specifics) and `.claude/skills/excli-dev/SKILL.md` |
| `cursor` | `.cursor/rules/*.mdc` |
| `copilot` | `.github/copilot-instructions.md` |

Real generated `AGENTS.md` (TypeScript, mvc, no ORM, zod, npm):

```md
# Project instructions

Stack: Express ts, mvc, none, zod.

## Folder map

- src/
- src/config/
- src/controllers/
- src/controllers/users/
- src/db/
- src/middlewares/
- src/models/
- src/models/users/
- src/routes/
- src/routes/users/
- src/services/
- src/services/users/
- src/test/
- src/views/
  Tests live in src/test/.

## Naming

Use lowercase kebab-case for names and paths. Resources use plural collection names, for example users or billing/invoices.

## Generation

Use npx @mapache47/excli g resource users for a complete route, controller, schema, test, and repository wiring. Available types: controller, service, route, model, middleware, schema, repository, viewmodel, view, spec, interface, class, resource, test. Use npx @mapache47/excli g interface user-dto and npx @mapache47/excli g class mailer for standalone types; they are exported from the package entry. Use npx @mapache47/excli g spec users for the specification.

## Verify changes

Run npm run typecheck, npm run build, and npm test. The example repository is in memory; persistence resets on restart.

Keep secrets out of source control; set PORT and database credentials in .env.
```

The file adapts to the project:

- The stack line, folder map, generator command (`npx`, `pnpm dlx` or `bunx`, from the package manager stored in `excli.json`) and verify steps follow your choices.
- **TypeScript vs JavaScript.** A JavaScript project has no `interface` type, so its `AGENTS.md` omits it and mentions only `excli g class mailer`.
- With an ORM, the verify step also covers `DATABASE_URL`, the `db:*` script and `docker compose up -d`.
- An `sdd` project lists `specs/` in the folder map, says to use `excli g spec <new-name>`, and adds an `## SDD workflow` section: read and update the matching file in `specs/`, write a failing test in `src/test/`, implement, then run typecheck, build and tests.

`CLAUDE.md` is short. It points to `AGENTS.md` as the project contract, tells Claude Code to use the excli generator for new routes, resources and components, to run typecheck and tests before finishing, and to inspect generated diffs and verify persistence after schema changes. The `.claude/skills/excli-dev/SKILL.md` skill carries the same project instructions as `AGENTS.md`. Cursor and Copilot files use the same content. Agents are told to prefer `excli g` over hand-writing files.

### Agent skill for this CLI

This repository includes a skill that teaches coding agents when and how to use excli: [`skills/excli/SKILL.md`](skills/excli/SKILL.md).

## Project structure

The repository is a Bun workspace. The CLI is a **modular monolith**: one package split into modules. Each module is reachable only through its `index.ts`, and `bun run check:arch` enforces that.

```
excli/
├─ packages/cli/                 # the npm package "excli"
│  ├─ src/
│  │  ├─ cli/                    # argument parsing and command dispatch
│  │  ├─ modules/
│  │  │  ├─ add/                 # excli add (orm, validation, agents)
│  │  │  ├─ agents/              # AGENTS.md, CLAUDE.md, cursor and copilot files
│  │  │  ├─ catalog/             # layers, templates, dependency versions
│  │  │  ├─ detect/              # project detection
│  │  │  ├─ doctor/              # excli doctor
│  │  │  ├─ generate/            # excli g and excli new component
│  │  │  ├─ scaffold/            # excli new
│  │  │  └─ wiring/              # idempotent app.ts and barrel edits
│  │  └─ shared/                 # small helpers with no module dependencies
│  ├─ specs/                     # one spec per module, with AC ids
│  ├─ layers/                    # base, lang, arch, orm, validation, agents
│  └─ templates/                 # one folder per template: templates/<id>/index.ts
├─ apps/landing/                 # Astro landing page
├─ skills/excli/                 # agent skill for using excli
├─ docs/SPEC.md                  # product and engineering spec
└─ CONTRIBUTING.md
```

## Landing

`apps/landing` is the project's landing page, a static [Astro](https://astro.build) site. Run it from the repository root with `bun run --cwd apps/landing dev`, or build it with `bun run --cwd apps/landing build`. Its own [README](apps/landing/README.md) lists the commands and structure.

## Contributing

Spanish documentation by topic: [docs/es](docs/es/README.md).

Read [CONTRIBUTING.md](CONTRIBUTING.md). It covers the development setup with Bun, the TDD and spec rules, the module import rules, how to add a template or a layer, commit style and the pull request flow.

```sh
git clone https://github.com/mapas48a/excli.git
cd excli
bun install
bun run test
```

## License

[MIT](LICENSE)
