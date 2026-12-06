# excli

> Scaffolding and code generation for Express.js, in the spirit of `nest` and `npm create vite`.

English | [Español](README.es.md)

`excli` creates a working Express project from a few choices (language, architecture, ORM, validation, tooling). It then generates controllers, services, routes and more inside that project. Every generated project ships instructions for AI coding agents.

## Why this exists

Every new Express project started the same way for the author. Pick a folder structure. Install dependencies. Wire an ORM. Wire validation. Set up TypeScript, tests and scripts. Then repeat the same steps for the next project, and create the same controller, service and route files again and again.

That work is repetitive and easy to get wrong. Other ecosystems solved it: `nest` for NestJS, `npm create vite` for Vite. Express has no such tool.

`excli` does for Express what those tools do for their ecosystems. You pick the options once, and you get a working, agent-ready project. Later, you generate new components with one command instead of hand-writing boilerplate.

## Requirements

- Node.js >= 20
- One of: npm, pnpm, bun

## Install

The package is not published to npm yet. Until it is, use one of the two methods below. The `npx` form is the intended usage after the first publish.

### With `npx` (once published)

```sh
npx excli new my-api
pnpm dlx excli new my-api
bunx excli new my-api
```

A global install also works after publishing. The binary is `excli`, with the alias `exc`.

### From source

```sh
git clone https://github.com/mapas48a/excli.git
cd excli
bun install
bun run cli --help
bun run cli new my-api
```

Use `bun run cli` in place of `excli` for every command in this document when you run from source.

## Quick start

```sh
excli new my-api            # interactive wizard
cd my-api
npm run dev                 # or pnpm / bun; hot reload
curl localhost:3000/health  # {"status":"ok"}
excli g resource posts      # controller + service + route + model + schema + test
```

Run non-interactively with flags:

```sh
excli new my-api --lang ts --arch mvc --orm prisma --validation zod --pm pnpm --yes
```

Every command works without prompts when you pass flags. With `--yes`, excli uses defaults. If stdin is not a TTY, excli never prompts.

## Commands

### `excli new <project-name>`

Aliases: `init`, `create`. Creates the project in `./<project-name>`, or in the current directory when the name is `.`. It refuses to overwrite a non-empty directory unless you pass `--force`.

| Flag | Values | Default |
|---|---|---|
| `--lang` | `ts`, `js` | `ts` |
| `--arch` | `mvc`, `mvvm`, `sdd`, `layered` | `mvc` |
| `--orm` | `none`, `prisma`, `drizzle`, `typeorm`, `mongoose` | `none` |
| `--db` | `postgres`, `mysql`, `sqlite`, `mongodb` | per ORM |
| `--validation` | `none`, `zod`, `valibot`, `joi`, `class-validator` | `zod` |
| `--pm` | `bun`, `pnpm`, `npm` | detected |
| `--agents` | comma list of `agents-md`, `claude`, `cursor`, `copilot`, or `none` | `agents-md,claude` |
| `--install` / `--no-install` | install dependencies after generating | install |
| `--git` / `--no-git` | `git init` and a first commit | git |
| `--template <id>` | skip the wizard and use a named preset | none |
| `--force`, `--yes`, `--dry-run` | overwrite, use defaults, print without writing | off |

`--db` is validated against `--orm`, and each ORM has a sensible default. Invalid combinations are rejected with a message that explains why.

The package manager is detected from `npm_config_user_agent`, then from lockfiles in the current directory, and falls back to `npm`.

After install, excli prints next steps. It also writes `excli.json` into the project with your choices, so later commands are exact.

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

Aliases: `list`, `ls`. Lists presets and layer options. Use `--json` for machine-readable output.

Presets are named combinations, for example `rest-mvc-ts-zod`, `rest-mvc-ts-prisma`, `rest-mvvm-ts-drizzle`, `rest-sdd-ts-zod`, `api-layered-ts-typeorm`, `rest-mvc-js` and `mongo-mvc-ts-mongoose`. Run `excli templates` for the authoritative list.

```sh
excli new my-api --template rest-mvc-ts-zod
```

### `excli add <orm|validation|agents> [value]`

Adds a layer to an existing project. It installs dependencies, writes files and updates `excli.json`. It is best effort and never destructive.

```sh
excli add orm prisma
excli add validation zod
excli add agents cursor
```

### `excli doctor`

Reports detected project info and problems: language, package manager, architecture, ORM, validation, entry file, and Node and Bun versions. Use `--json` for machine-readable output.

### Global flags

| Flag | Meaning |
|---|---|
| `-h`, `--help` | Grouped help with examples |
| `-v`, `--version` | Print the version |
| `--dry-run` | Print what would be written; write nothing |
| `--json` | Machine-readable output (`templates`, `doctor`) |

## Architectures

All architectures include `src/app.ts` (a testable app factory), `src/server.ts` (listen), `src/index.ts` (entry and barrel), `src/config/env.ts` and `src/middlewares/{error,notFound}`.

| `--arch` | Layout |
|---|---|
| `mvc` | `controllers/`, `models/`, `routes/`, optional thin `services/`. `views/` holds JSON serializers. Folder per component. |
| `mvvm` | `models/` (domain and persistence), `viewmodels/` (response shape and logic, one per resource), `views/` (response presenters), thin `controllers/`, `routes/`. |
| `sdd` | Spec-Driven Development. A `specs/` folder with a spec template and an example (`specs/users.spec.md`: purpose, endpoints, input and output schemas, acceptance criteria, edge cases). Code lives in `modules/<feature>/{controller,service,schema,routes,test}`. The generated `AGENTS.md` describes the loop: read spec, update spec, write failing test, implement, verify. |
| `layered` | `domain/`, `application/` (use cases), `infrastructure/` (db, http), `interfaces/http/` (controllers, routes). |

## ORM and validation

| `--orm` | What you get | Notes |
|---|---|---|
| `none` | No database layer | Default |
| `prisma` | Schema, client and `db:*` scripts | SQLite default for zero setup |
| `drizzle` | Schema and `drizzle-kit` config | SQLite via `better-sqlite3` or `libsql` by default |
| `typeorm` | DataSource and entity, with decorators | TypeScript only; not combined with `mongodb` |
| `mongoose` | Model and connection | MongoDB |

For `postgres`, `mysql` and `mongodb` choices, excli also writes `.env.example` and `docker-compose.yml`.

| `--validation` | Notes |
|---|---|
| `none` | No validation layer |
| `zod` | Default |
| `valibot` | |
| `joi` | |
| `class-validator` | TypeScript only; rejected with `--lang js` |

## Generated project

A generated project is meant to work out of the box:

- `<pm> run dev` starts the server with hot reload.
- `GET /health` returns `{ "status": "ok" }`.
- `<pm> run build` and `<pm> start` work (TypeScript).
- An example resource (`users` or `items`) is wired end to end through your architecture, ORM and validation.
- At least one passing test and a typecheck script are included.

Dependencies use caret ranges on the latest published versions.

Generation is layered composition: `base`, `lang`, `arch`, `orm`, `validation` and `agents` layers are merged by a small engine. File copy uses `{{var}}` interpolation, and `package.json` and `tsconfig.json` are JSON-merged.

## Component generation

Run these commands inside a project created by `excli`.

Types: `controller`, `service`, `route`, `model`, `middleware`, `schema`, `repository`, `viewmodel`, `view`, `spec`, `interface`, `class`, `resource`, `test`.

- `schema` is a validation schema in the project's chosen library.
- `resource` creates controller, service, route, model, schema and test in one go.

```sh
excli g controller users
```

creates:

```
src/controllers/users/
├─ users.controller.ts
└─ index.ts            # barrel
```

How it behaves:

- **Project detection.** excli finds the nearest `package.json` upward from the current directory. It detects Express, TypeScript or JavaScript, the module system (ESM or CommonJS), the package manager, the source root, the architecture, the validation library and the ORM. It reads `excli.json` first, then falls back to dependencies and folder heuristics.
- **Matching output.** TypeScript produces `.ts` with types. JavaScript ESM produces `.js` ESM. JavaScript CommonJS produces `.js` CommonJS.
- **Folder per component.** Names are normalized: kebab-case for files, PascalCase for classes (`UsersController`), camelCase for variables. The layout follows the architecture. For example, in `sdd` the output is `src/modules/users/users.controller.ts`.
- **Safe by default.** excli never overwrites an existing file unless you pass `--force`. It prints the files it creates and updates. `--dry-run` writes nothing.
- **Options.** `--no-barrel` skips the barrel file. `--flat` skips the component folder. `--force` allows overwriting.
- **Auto-wiring.** A route is mounted in the router index. A controller is exported from its folder barrel. Middleware is exported from its barrel. Edits are idempotent, so running twice does not duplicate lines. They use anchored text edits (for example `// excli:routes` marker comments in the generated project). If a marker is missing, excli prints a hint and continues.

## Entry auto-export

```sh
excli g interface user-dto
excli g class mailer
```

`interface` is TypeScript only. `class` works in TypeScript and JavaScript. Default locations:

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

The content describes the chosen stack, the folder map, naming rules, the exact `excli g ...` commands to add things, the build, test and lint commands, and the architecture-specific workflow (the SDD loop for `sdd`). Agents are told to prefer the generator over hand-writing files.

### Agent skill for this CLI

This repository includes a skill that teaches coding agents when and how to use excli: [`skills/excli/SKILL.md`](skills/excli/SKILL.md).

## Repository layout

```
excli/
├─ packages/cli/     # the npm package "excli"
├─ apps/landing/     # Astro landing page
├─ skills/excli/     # agent skill for using excli
└─ docs/SPEC.md      # product and engineering spec
```

## Contributing

Issues and pull requests are welcome at <https://github.com/mapas48a/excli>.

```sh
git clone https://github.com/mapas48a/excli.git
cd excli
bun install
bun test
```

Develop, test and build with Bun. The published build runs on Node >= 20 and uses `node:` APIs only. Read [`docs/SPEC.md`](docs/SPEC.md) before you change behavior.

## License

[MIT](LICENSE)
