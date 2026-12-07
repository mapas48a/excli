# Arquitecturas, ORM y validación

Todas las arquitecturas incluyen `src/app.ts` (fábrica de la app, testeable), `src/server.ts` (listen), `src/index.ts` (entrada y barrel), `src/config/env.ts`, `src/middlewares/{error,notFound}`, un repositorio de ejemplo de `users` y un test en `src/test/`. En `mvc`, `mvvm` y `sdd` el repositorio es `src/db/users.repository.ts`; `layered` lo guarda en `infrastructure/repositories/`.

Los árboles salen de `excli new <name> --arch <arch> --yes` (TypeScript, sin ORM, zod). Se omiten los `.gitkeep`.

## `mvc` (por defecto)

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
└─ views/                          # aquí van los serializadores JSON
```

## `mvvm`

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

## `sdd`

Spec-Driven Development. La raíz también recibe `spec.md`, `WORKFLOW.md` y `specs/users.spec.md`.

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

El `AGENTS.md` generado describe el ciclo: leer la spec, actualizar la spec, escribir un test que falle, implementar, verificar.

## `layered`

```
src/
├─ app.ts  index.ts  server.ts
├─ application/list-users.ts
├─ config/env.ts
├─ domain/                                  # vacío, listo para tus entidades
├─ infrastructure/repositories/users.repository.ts
├─ interfaces/http/
│  ├─ controllers/users.controller.ts
│  └─ routes/{users.routes.ts,user.schema.ts}
├─ middlewares/{error,notFound}.ts
└─ test/app.test.ts
```

Con un ORM, el cliente de base de datos va en `infrastructure/db/` (p. ej. `infrastructure/db/client.ts`).

## ORM

| `--orm` | Qué obtienes | `--db` soportados | `--db` por defecto |
|---|---|---|---|
| `none` | Repositorio de ejemplo en memoria | ninguno (un `--db` se rechaza) | ninguno |
| `prisma` | Schema, `prisma.config.ts`, cliente, `scripts/prepare-test-db.mjs` | `postgres`, `mysql`, `sqlite`, `mongodb` | `sqlite` |
| `drizzle` | Schema, `drizzle.config.ts` (`drizzle-kit`) | `postgres`, `mysql`, `sqlite` | `sqlite` |
| `typeorm` | DataSource y entidad con decoradores | `postgres`, `mysql`, `sqlite` | `sqlite` |
| `mongoose` | Modelo y conexión | `mongodb` | `mongodb` |

- Cada proyecto con ORM recibe `.env.example` con `DATABASE_URL`. Las opciones `postgres`, `mysql` y `mongodb` también reciben `docker-compose.yml`.
- `prisma` y `drizzle` crean el schema antes de `dev` y `start` con `predev` y `prestart` (`prisma db push`, `drizzle-kit push`). Prisma también ejecuta `prisma generate` antes de `build` y `typecheck`.
- **JavaScript** soporta `prisma`, `drizzle` y `mongoose`, en ESM y CommonJS. `typeorm` es solo TypeScript.
- **Tests**: `node:test` mediante `tsx` (TypeScript) o `node --test`, sin base de datos externa. `prisma` y `drizzle` preparan una base local (`scripts/prepare-test-db.mjs`; cámbiala con `TEST_DATABASE_URL`) y Prisma usa `scripts/run-tests.mjs`; `typeorm` usa `sql.js` en proceso; `mongoose` arranca `mongodb-memory-server`.

## Validación

| `--validation` | Notas |
|---|---|
| `none` | Sin capa de validación |
| `zod` | Por defecto |
| `valibot` | |
| `joi` | |
| `class-validator` | Solo TypeScript. Añade `class-transformer` y `reflect-metadata`. |

`excli add validation` siempre se rechaza: elige la validación al crear el proyecto (`excli new <name> --validation none` para no usar ninguna).

## Módulos en JavaScript

Con `--lang js`, `--module esm` (por defecto) produce ESM con `import`; `--module cjs` (o `--cjs`) produce CommonJS con `require` y `module.exports`. Los comandos `excli g` detectan cuál usa el proyecto.

## Cómo se genera

Composición por capas: `base`, `lang`, `arch`, `orm`, `validation` y `agents` se combinan con un motor pequeño, y los templates pueden añadir archivos encima. Las capas viven en `packages/cli/layers/`. Las dependencias usan rangos con caret y se guardan en un único mapa `versions.ts`.
