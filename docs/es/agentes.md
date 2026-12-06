# Salida lista para agentes

Cada proyecto generado incluye instrucciones para agentes de código con IA. La capa `agents` escribe archivos según `--agents` (por defecto `agents-md,claude`).

| Valor | Archivo |
|---|---|
| `agents-md` | `AGENTS.md` (principal, independiente de la herramienta) |
| `claude` | `CLAUDE.md` (apunta a `AGENTS.md`) y `.claude/skills/excli-dev/SKILL.md` |
| `cursor` | `.cursor/rules/*.mdc` |
| `copilot` | `.github/copilot-instructions.md` |

```sh
excli new my-api --agents agents-md,claude,cursor,copilot
excli new my-api --agents none
```

Para un proyecto existente (sin sobrescribir archivos existentes salvo con `--force`):

```sh
excli add agents cursor,copilot
```

## `AGENTS.md`

Contenido real generado (TypeScript, mvc, sin ORM, zod, npm). El contenido está en inglés:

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

El archivo se adapta al proyecto:

- La línea del stack, el mapa de carpetas, el comando del generador (`npx`, `pnpm dlx` o `bunx`, según el gestor guardado en `excli.json`) y los pasos de verificación siguen tus elecciones.
- En JavaScript no existe el tipo `interface`: `AGENTS.md` lo omite y menciona solo `excli g class mailer`.
- Con un ORM, la verificación también cubre `DATABASE_URL`, el script `db:*` y `docker compose up -d`.
- Un proyecto `sdd` lista `specs/` en el mapa de carpetas, indica usar `excli g spec <new-name>` y añade `## SDD workflow`: leer y actualizar el archivo de `specs/`, escribir un test que falle en `src/test/`, implementar, y ejecutar typecheck, build y tests.

## `CLAUDE.md`

Es corto. Apunta a `AGENTS.md` como contrato del proyecto. Indica a Claude Code que use el generador de excli para rutas, recursos y componentes nuevos, que ejecute typecheck y tests antes de terminar, y que revise los diffs generados y verifique la persistencia tras cambios de esquema.

## Cursor y Copilot

`.cursor/rules/*.mdc` y `.github/copilot-instructions.md` usan el mismo contenido que `AGENTS.md`. A los agentes se les indica preferir `excli g` frente a escribir archivos a mano.

## Skill del proyecto generado

`.claude/skills/excli-dev/SKILL.md` (opción `claude`) lleva las mismas instrucciones que `AGENTS.md`.

## Skill de agente para este CLI

El repositorio incluye una skill que enseña a los agentes cuándo y cómo usar excli: [`skills/excli/SKILL.md`](../../skills/excli/SKILL.md).
