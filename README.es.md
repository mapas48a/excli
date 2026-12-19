# excli

> Scaffolding y generación de código para Express.js, al estilo de `nest` y `npm create vite`.

[English](README.md) | Español

`excli` crea un proyecto Express funcional a partir de unas pocas decisiones (lenguaje, arquitectura, ORM, validación, herramientas). Después genera controladores, servicios, rutas y más dentro de ese proyecto. Cada proyecto generado incluye instrucciones para agentes de código con IA.

## Por qué existe

Cada proyecto Express nuevo empezaba igual para el autor. Elegir una estructura de carpetas. Instalar dependencias. Conectar un ORM. Conectar la validación. Configurar TypeScript, tests y scripts. Luego repetir los mismos pasos en el siguiente proyecto, y crear una y otra vez los mismos archivos de controlador, servicio y ruta.

Ese trabajo es repetitivo y fácil de hacer mal. Otros ecosistemas ya lo resolvieron: `nest` para NestJS, `npm create vite` para Vite. Express no tiene una herramienta así.

`excli` hace por Express lo que esas herramientas hacen por sus ecosistemas. Eliges las opciones una vez y obtienes un proyecto funcional y listo para agentes. Después generas componentes nuevos con un solo comando, en lugar de escribir el boilerplate a mano.

## Estado

Versión `0.2.0`. Landing: https://excli-landing.vercel.app

Publicado en npm como [`@mapache47/excli`](https://www.npmjs.com/package/@mapache47/excli). Úsalo con `npx @mapache47/excli new my-api` (o `pnpm dlx` / `bunx`). El nombre `excli` sin scope no está disponible en npm por ser muy parecido a otro paquete, por eso lleva scope. El binario se sigue llamando `excli`.

## Requisitos

- Node.js >= 20
- Uno de: npm, pnpm, bun

## Instalación

Usa `npx` (o el equivalente de tu gestor) sin instalar, instala globalmente, o ejecuta desde el código fuente.

### Con `npx`

```sh
npx @mapache47/excli new my-api
pnpm dlx @mapache47/excli new my-api
bunx @mapache47/excli new my-api
```

Instalación global y luego el binario corto:

```sh
npm i -g @mapache47/excli   # o: pnpm add -g / bun add -g
excli new my-api
```

El binario es `excli`, con el alias `exc`. Los comandos `excli` del resto del documento asumen instalación global; si no, antepón `npx @mapache47/excli`.

### Desde el código fuente

```sh
git clone https://github.com/mapas48a/excli.git
cd excli
bun install
bun run cli --help
bun run cli new my-api
```

Si ejecutas desde el código fuente, usa `bun run cli` en lugar de `excli` en todos los comandos de este documento. Consulta [CONTRIBUTING.md](CONTRIBUTING.md) para el entorno de desarrollo.

## Inicio rápido

```sh
excli new my-api            # asistente interactivo
cd my-api
npm run dev                 # o pnpm / bun; con recarga en caliente
curl localhost:3000/health  # {"status":"ok"}
excli g resource posts      # repositorio, modelo, servicio, schema, controlador, rutas, test
```

Al terminar, excli muestra los siguientes pasos, con una pista para tu gestor de paquetes: `npx @mapache47/excli g resource products` (`pnpm dlx @mapache47/excli ...` con pnpm, `bunx @mapache47/excli ...` con bun).

Modo no interactivo con flags:

```sh
excli new my-api --lang ts --arch mvc --orm prisma --validation zod --pm pnpm --yes
```

### Asistente

Cuando stdin es una terminal y no pasaste `--yes`, `excli new` hace preguntas. Omite las que ya respondiste con un flag. El orden es: nombre del proyecto (Enter para el directorio actual), id de template (Enter para configuración personalizada), lenguaje, arquitectura, ORM, base de datos (solo si elegiste un ORM), validación, gestor de paquetes, archivos de agente, instalar dependencias, inicializar git, añadir un script de binario independiente (por defecto no; no se pregunta si pasaste `--compile`).

Si eliges un template, el lenguaje, la arquitectura, el ORM y la validación salen de él. Un flag que contradice al template es un error (`--template rest-mvc-js conflicts with --lang ts`).

Si stdin no es una terminal, excli nunca pregunta y el nombre del proyecto es obligatorio.

## Comandos

### `excli new <project-name>`

Alias: `init`, `create`. Crea el proyecto en `./<project-name>`, o en el directorio actual cuando el nombre es `.`. Se niega a escribir en un directorio no vacío salvo que pases `--force`.

| Flag | Valores | Por defecto |
|---|---|---|
| `--lang` | `ts`, `js` | `ts` |
| `--module` | `esm`, `cjs` (solo JavaScript); `--cjs` equivale a `--module cjs` | `esm` |
| `--arch` | `mvc`, `mvvm`, `sdd`, `layered` | `mvc` |
| `--orm` | `none`, `prisma`, `drizzle`, `typeorm`, `mongoose` | `none` |
| `--db` | `postgres`, `mysql`, `sqlite`, `mongodb` | según el ORM (ver abajo) |
| `--validation` | `none`, `zod`, `valibot`, `joi`, `class-validator` | `zod` |
| `--pm` | `bun`, `pnpm`, `npm` | detectado |
| `--agents` | lista separada por comas de `agents-md`, `claude`, `cursor`, `copilot`, o `none` | `agents-md,claude` |
| `--install` / `--no-install` | instalar dependencias tras generar | instala |
| `--git` / `--no-git` | `git init` y primer commit | git |
| `--compile` | añade un script `compile` que genera un binario independiente (ver abajo) | desactivado |
| `--template <id>` | usa un preset con nombre (ver `excli templates`) | ninguno |
| `--force`, `--yes`, `--dry-run` | sobrescribir, omitir el asistente, mostrar sin escribir | desactivado |

El gestor de paquetes se detecta desde `npm_config_user_agent`, luego desde los lockfiles del directorio actual, y si no, usa `npm`. Con `--dry-run`, excli muestra `Would write ...` por cada archivo y no escribe nada. Si falla la instalación o el paso de git, excli descarta el proyecto incompleto.

Las combinaciones inválidas se rechazan con un mensaje:

| Combinación | Error |
|---|---|
| `--lang js` con `--orm typeorm` | `typeorm requires TypeScript` |
| `--lang js` con `--validation class-validator` | `class-validator requires TypeScript` |
| `--lang ts` con `--cjs` / `--module cjs` | `CommonJS output is supported only for JavaScript projects` |
| `--orm none` con `--db <x>` | `A database cannot be selected when --orm is none` |
| un ORM con una base de datos no soportada | por ejemplo `typeorm does not support database mongodb` |
| `--template <id>` con un flag en conflicto | `--template <id> conflicts with --<flag> <value>` |

`excli new` escribe `excli.json` con tus elecciones (`lang`, `arch`, `orm`, `validation`, `agents`, `pm`, `sourceRoot`, `entry`, y `db` cuando elegiste un ORM), para que los comandos posteriores sean exactos.

### Binario independiente

`excli new my-api --compile` añade el script `"compile": "excli compile"`, añade excli como dependencia de desarrollo, ignora `bin/` y guarda `"compile": true` en `excli.json`. Se genera con `<pm> run compile`.

- Bun >= 1.5 solo hace falta para compilar. El binario se ejecuta sin Bun.
- AOT compila para la plataforma anfitriona. Usa `--no-aot --target <bun-target>` para compilar de forma cruzada un ejecutable JIT.
- La compilación AOT comprueba los tipos de TypeScript. En JavaScript compila sin comprobar tipos.
- Los `require` nativos o dinámicos pueden necesitar flags extra (ver la documentación de Bun).
- Al ejecutarse, el binario lee variables de entorno reales y `.env` (dotenv), como ya hace la app.
- `.env` y las rutas relativas como `file:./dev.db` se resuelven desde el directorio actual. Ejecuta el binario desde el directorio del proyecto o define las variables de entorno explícitamente.

`excli compile` envuelve el compilador AOT de Bun. Usa `--outfile <ruta>`, `--no-aot` para JIT (necesario con `--target <bun-target>`), `--dry-run` o pasa flags de Bun después de `--`. En proyectos Prisma ejecuta primero `prisma generate`. Ejecuta `<pm> run compile`; aplica el esquema ORM antes del primer inicio con `<pm> run db:push` cuando el scaffold incluya ese script. `.env` y las rutas relativas se resuelven desde el directorio actual.

`excli doctor` informa `compile needs Bun >= 1.5` cuando el proyecto lo usa y Bun falta o es anterior.

### `excli new component <type> <name>`

Alias: `excli generate <type> <name>`, `excli g <type> <name>`, `excli new c ...`.

Funcionan ambas formas, y el nombre se acepta como `--name`, `-name`, `-n` o como argumento posicional:

```sh
excli new component controller --name users
excli new component controller -name users
excli g controller users
excli generate service users/profile      # ruta anidada
```

Consulta [Generación de componentes](#generación-de-componentes).

### `excli templates`

Alias: `list`, `ls`. Lista los templates (presets) y las opciones de capas. Usa `--json` para salida legible por máquinas: `{ "templates": [{ id, name, description, tags, stack }], "layers": { lang, arch, orm, validation } }`.

Templates actuales: `api-layered-ts-typeorm`, `mongo-mvc-ts-mongoose`, `rest-mvc-js`, `rest-mvc-ts-prisma`, `rest-mvc-ts-zod`, `rest-mvvm-ts-drizzle`, `rest-sdd-ts-zod`. Ejecuta `excli templates` para ver la lista oficial.

```sh
excli new my-api --template rest-mvc-ts-zod
```

Los templates son carpetas en `packages/cli/templates/<id>/index.ts`, descubiertas automáticamente. Consulta [Añadir un template](CONTRIBUTING.md#add-a-template-in-5-steps) (en inglés).

### `excli add <orm|validation|agents> [value]`

Añade una capa a un proyecto Express existente.

| Comando | Comportamiento |
|---|---|
| `excli add orm <prisma\|drizzle\|typeorm\|mongoose>` | Reescribe la capa de API de ejemplo (app, server, rutas, modelos, controladores, repositorio) para usar el ORM, actualiza `package.json` y `excli.json`, e instala dependencias (omítelo con `--no-install`). Como reescribe archivos, se niega a ejecutarse sin `--force`. Cada archivo que reemplaza se guarda antes junto a él como `<file>.excli-bak`. `--dry-run` lista los archivos. |
| `excli add validation <none\|zod\|valibot\|joi\|class-validator>` | Siempre rechazado, con una pista para crear el proyecto con `--validation`. Añadir una librería no puede conectar el controlador existente, y `none` no puede quitar la capa configurada. Usa `excli new <name> --validation none` para empezar sin validación. |
| `excli add agents <lista>` | Escribe los archivos de agente (por ejemplo `cursor,copilot`) y los une en `excli.json`. Se niega a sobrescribir un archivo de agente existente sin `--force`. |

Rigen las mismas reglas de lenguaje: `typeorm` requiere TypeScript. `add orm` tampoco reemplaza un ORM. Pedir el ORM que el proyecto ya usa muestra `Already configured: orm prisma` y no cambia nada. Pedir uno distinto falla con `ORM already configured: prisma; scaffold a new project or remove it first`. Úsalo en un proyecto sin ORM (`orm: none`).

```sh
excli add orm prisma --force
excli add agents cursor,copilot
```

### `excli doctor`

Informa de la información detectada del proyecto y de los problemas. Salida de texto:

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

`--json` añade `root`, `hasPackage`, `module`, `sourceRoot` y `db`, y lista los problemas en un array `problems`. Termina con código distinto de cero si encuentra problemas. Ejecútalo dentro de un proyecto.

### Flags globales

| Flag | Significado |
|---|---|
| `-h`, `--help` | Ayuda agrupada con ejemplos. Cada comando tiene su ayuda completa: `excli new --help`, `excli g --help`, `excli add --help`, `excli doctor --help`, `excli templates --help` |
| `-v`, `--version` | Muestra la versión |
| `--dry-run` | Muestra lo que se escribiría; no escribe nada |
| `--json` | Salida legible por máquinas (`templates`, `doctor`) |

## Arquitecturas

Todas las arquitecturas incluyen `src/app.ts` (fábrica de la app, testeable), `src/server.ts` (listen), `src/index.ts` (entrada y barrel), `src/config/env.ts`, `src/middlewares/{error,notFound}`, un repositorio de ejemplo de `users` y un test en `src/test/`. En `mvc`, `mvvm` y `sdd` el repositorio es `src/db/users.repository.ts`; `layered` lo guarda en `infrastructure/repositories/`. Los árboles de abajo salen de la salida real de `excli new <name> --arch <arch> --yes` (TypeScript, sin ORM, zod). Se omiten los `.gitkeep` vacíos.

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
└─ views/                          # aquí van los serializadores JSON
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

Desarrollo guiado por especificaciones (Spec-Driven Development). La raíz del proyecto también recibe `spec.md`, `WORKFLOW.md` y `specs/users.spec.md`.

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

### `layered`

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

Con un ORM, el cliente de base de datos va en `infrastructure/db/` (por ejemplo `infrastructure/db/client.ts`).

## ORM y validación

| `--orm` | Qué obtienes | `--db` soportados | `--db` por defecto |
|---|---|---|---|
| `none` | Repositorio de ejemplo en memoria | ninguno (un `--db` se rechaza) | ninguno |
| `prisma` | Schema, `prisma.config.ts`, cliente, `scripts/prepare-test-db.mjs` | `postgres`, `mysql`, `sqlite`, `mongodb` | `sqlite` |
| `drizzle` | Schema, `drizzle.config.ts` (`drizzle-kit`) | `postgres`, `mysql`, `sqlite` | `sqlite` |
| `typeorm` | DataSource y entidad con decoradores | `postgres`, `mysql`, `sqlite` | `sqlite` |
| `mongoose` | Modelo y conexión | `mongodb` | `mongodb` |

- Cada proyecto con ORM recibe `.env.example` con `DATABASE_URL`. Las opciones `postgres`, `mysql` y `mongodb` también reciben `docker-compose.yml`.
- `prisma` y `drizzle` crean el schema antes de `dev` y `start` con scripts `predev` y `prestart` (`prisma db push`, `drizzle-kit push`). Prisma también ejecuta `prisma generate` antes de `build` y `typecheck`.
- **JavaScript** soporta `prisma`, `drizzle` y `mongoose`, en ESM y CommonJS. `typeorm` es solo TypeScript y se rechaza con `--lang js`.
- **Tests**: se ejecutan con `node:test` mediante `tsx` (TypeScript) o `node --test` y no necesitan una base de datos externa: `prisma` y `drizzle` preparan una base de pruebas local (`scripts/prepare-test-db.mjs`; cámbiala con `TEST_DATABASE_URL`), y Prisma ejecuta los tests con `scripts/run-tests.mjs`, `typeorm` usa una base `sql.js` en proceso, y `mongoose` arranca `mongodb-memory-server`.

| `--validation` | Notas |
|---|---|
| `none` | Sin capa de validación |
| `zod` | Por defecto |
| `valibot` | |
| `joi` | |
| `class-validator` | Solo TypeScript; se rechaza con `--lang js`. Añade `class-transformer` y `reflect-metadata`. |

## Proyecto generado

Un proyecto generado funciona desde el primer momento:

- `<pm> run dev` inicia el servidor con recarga en caliente (`tsx watch` en TypeScript).
- `GET /health` devuelve `{ "status": "ok" }`, y el recurso de ejemplo `users` está conectado de punta a punta con tu arquitectura, ORM y validación.
- `<pm> run build` y `<pm> start` funcionan (TypeScript).
- `<pm> test` ejecuta el test incluido, y `<pm> run typecheck` ejecuta `tsc --noEmit` (TypeScript).

Las dependencias usan rangos con caret sobre las últimas versiones publicadas, guardadas en un único mapa `versions.ts` del CLI.

La generación es composición por capas. Las capas `base`, `lang`, `arch`, `orm`, `validation` y `agents` se combinan con un motor pequeño, y los templates pueden añadir archivos encima. Las capas viven en `packages/cli/layers/`.

### Sistemas de módulos en JavaScript

Con `--lang js`, `--module esm` (por defecto) produce ESM con `import`. `--module cjs` (o `--cjs`) produce CommonJS con `require` y `module.exports`. Los comandos `excli g` posteriores detectan cuál usa el proyecto.

## Generación de componentes

Ejecuta estos comandos dentro de un proyecto creado con `excli`.

Tipos: `controller`, `service`, `route`, `model`, `middleware`, `schema`, `repository`, `viewmodel`, `view`, `spec`, `interface`, `class`, `resource`, `test`.

- `schema` es un schema de validación en la librería elegida del proyecto.
- `resource` crea repositorio, modelo, servicio, schema, controlador, rutas y un test de una sola vez, y monta las rutas en `src/app.ts`. Úsalo para añadir una funcionalidad completa.
- **Los componentes sueltos son autosuficientes.** `excli g controller products` también crea el repositorio, el servicio y el schema que importa el controlador, así que el proyecto sigue pasando el typecheck. `excli g service users/profile` también crea el repositorio que usa. `excli g route things` también crea y monta la cadena del controlador. Los archivos simples como `middleware`, `view`, `model`, `repository`, `schema`, `test`, `interface` y `class` crean solo lo suyo. `excli g spec billing` crea `specs/billing.spec.md`; se niega a sobrescribir un nombre existente sin `--force`, así que en un proyecto `sdd` (que ya tiene `specs/users.spec.md`) usa un nombre nuevo.

```sh
excli g controller products
excli new component controller --name orders
excli g resource posts
```

`excli g resource posts` en un proyecto `mvc` muestra:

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

Cada carpeta de componente recibe un barrel `index.ts` con un bloque `// excli:exports`:

```ts
// src/controllers/products/index.ts
// excli:exports
export * from './products.controller.js';
```

En `src/app.ts`, la conexión de rutas añade un import y una línea de montaje sobre el marcador `// excli:routes`:

```ts
import { postsRouter } from './routes/posts/posts.routes.js';
app.use('/posts', postsRouter);
// excli:routes
```

Cómo se comporta:

- **Detección del proyecto.** excli busca el `package.json` más cercano hacia arriba desde el directorio actual. Detecta Express, TypeScript o JavaScript, el sistema de módulos (ESM o CommonJS), el gestor de paquetes, la raíz de código, la arquitectura, la librería de validación y el ORM. Lee primero `excli.json`; si falta, usa las dependencias y heurísticas de carpetas. Fuera de un proyecto Express se detiene con `No Express project detected`; `--force-detect` lo ignora.
- **Salida coherente.** TypeScript produce `.ts` con tipos. JavaScript ESM produce `.js` ESM. JavaScript CommonJS produce `.js` CommonJS.
- **Una carpeta por componente.** Los nombres se normalizan: kebab-case para archivos, PascalCase para clases (`UsersController`), camelCase para variables. Se permiten nombres anidados como `users/profile`. La estructura sigue la arquitectura. Por ejemplo, en `sdd` el resultado es `src/modules/users/users.controller.ts`.
- **Seguro por defecto.** excli nunca sobrescribe un archivo existente salvo que pases `--force`. Muestra los archivos que crea y actualiza. `--dry-run` muestra `Would write ...` y no escribe nada.
- **Opciones.** `--no-barrel` omite el barrel. `--flat` pone los archivos en la carpeta de la capa, sin carpeta por componente (`excli g service users/profile --flat` escribe `src/services/profile.service.ts`). `--force` permite sobrescribir. `--path <dir>` cambia la ubicación. `--no-export` omite la exportación a la entrada para `interface` y `class`. `--force-detect` omite la comprobación de Express.
- **Conexión automática.** Las rutas se montan en `src/app.ts`, y los componentes se exportan desde los barrels de su carpeta. Las ediciones son idempotentes: ejecutar dos veces no duplica líneas. Usan ediciones de texto ancladas (marcadores `// excli:routes` y `// excli:exports` en el proyecto generado). Si falta `src/app.ts`, excli muestra una línea `Hint:` y continúa.

## Auto-exportación a la entrada

```sh
excli g interface user-dto
excli g class mailer
```

`interface` es solo para TypeScript: en un proyecto JavaScript `excli g interface` falla con `Interfaces require a TypeScript project`, y el `AGENTS.md` generado no lo lista. `class` funciona en TypeScript y JavaScript. Ubicaciones por defecto (en proyectos `sdd` van bajo `src/modules/<name>/`):

- `src/interfaces/<name>/<name>.interface.ts`
- `src/classes/<name>/<name>.class.ts`

Usa `--path` para cambiarlas. Después excli añade una línea `export * from './...'` a la entrada del proyecto. La entrada se resuelve en este orden:

1. `entry` en `excli.json`
2. `exports["."]`, `module` o `main` de `package.json`. Si apunta a `dist/...`, excli lo traduce al archivo fuente correspondiente (`dist/index.js` pasa a `src/index.ts`).
3. `src/index.ts` o `src/index.js`
4. Un `src/index.ts` nuevo

El especificador de importación sigue el sistema de módulos: `./x.js` para TypeScript ESM con NodeNext, sin extensión en los demás casos, y un re-export con `require` para CommonJS.

La exportación es idempotente y mantiene las líneas ordenadas dentro de un bloque `// excli:exports`. excli crea el bloque si falta. Usa `--no-export` para desactivarlo.

## Salida lista para agentes

La capa `agents` escribe archivos según `--agents`:

| Valor | Archivo |
|---|---|
| `agents-md` | `AGENTS.md` (principal, independiente de la herramienta) |
| `claude` | `CLAUDE.md` (apunta a `AGENTS.md` y añade detalles de Claude) y `.claude/skills/excli-dev/SKILL.md` |
| `cursor` | `.cursor/rules/*.mdc` |
| `copilot` | `.github/copilot-instructions.md` |

`AGENTS.md` real generado (TypeScript, mvc, sin ORM, zod, npm):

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

El contenido está en inglés y se adapta al proyecto:

- La línea del stack, el mapa de carpetas, el comando del generador (`npx`, `pnpm dlx` o `bunx`, según el gestor guardado en `excli.json`) y los pasos de verificación siguen tus elecciones.
- **TypeScript frente a JavaScript.** Un proyecto JavaScript no tiene el tipo `interface`, así que su `AGENTS.md` lo omite y menciona solo `excli g class mailer`.
- Con un ORM, la verificación también cubre `DATABASE_URL`, el script `db:*` y `docker compose up -d`.
- Un proyecto `sdd` lista `specs/` en el mapa de carpetas, indica usar `excli g spec <new-name>` y añade una sección `## SDD workflow`: leer y actualizar el archivo correspondiente en `specs/`, escribir un test que falle en `src/test/`, implementar, y ejecutar typecheck, build y tests.

`CLAUDE.md` es corto. Apunta a `AGENTS.md` como contrato del proyecto, indica a Claude Code que use el generador de excli para rutas, recursos y componentes nuevos, que ejecute typecheck y tests antes de terminar, y que revise los diffs generados y verifique la persistencia tras cambios de esquema. La skill `.claude/skills/excli-dev/SKILL.md` lleva las mismas instrucciones del proyecto que `AGENTS.md`. Los archivos de Cursor y Copilot usan el mismo contenido. A los agentes se les indica preferir `excli g` frente a escribir archivos a mano.

### Skill de agente para este CLI

Este repositorio incluye una skill que enseña a los agentes de código cuándo y cómo usar excli: [`skills/excli/SKILL.md`](skills/excli/SKILL.md).

## Estructura del proyecto

El repositorio es un workspace de Bun. El CLI es un **monolito modular**: un solo paquete dividido en módulos. Cada módulo es accesible solo a través de su `index.ts`, y `bun run check:arch` lo verifica.

```
excli/
├─ packages/cli/                 # el paquete npm "excli"
│  ├─ src/
│  │  ├─ cli/                    # parseo de argumentos y despacho de comandos
│  │  ├─ modules/
│  │  │  ├─ add/                 # excli add (orm, validation, agents)
│  │  │  ├─ agents/              # AGENTS.md, CLAUDE.md, archivos de cursor y copilot
│  │  │  ├─ catalog/             # layers, templates, versiones de dependencias
│  │  │  ├─ detect/              # detección del proyecto
│  │  │  ├─ doctor/              # excli doctor
│  │  │  ├─ generate/            # excli g y excli new component
│  │  │  ├─ scaffold/            # excli new
│  │  │  └─ wiring/              # ediciones idempotentes de app.ts y barrels
│  │  └─ shared/                 # helpers pequeños sin dependencias de módulos
│  ├─ specs/                     # una spec por módulo, con ids AC
│  ├─ layers/                    # base, lang, arch, orm, validation, agents
│  └─ templates/                 # una carpeta por template: templates/<id>/index.ts
├─ apps/landing/                 # landing page en Astro
├─ skills/excli/                 # skill de agente para usar excli
├─ docs/SPEC.md                  # especificación de producto e ingeniería
└─ CONTRIBUTING.md
```

## Landing

`apps/landing` es la landing page del proyecto, un sitio estático en [Astro](https://astro.build). Ejecútala desde la raíz del repositorio con `bun run --cwd apps/landing dev`, o constrúyela con `bun run --cwd apps/landing build`. Su [README](apps/landing/README.md) lista los comandos y la estructura.

## Contribuir

Documentación en español por temas: [docs/es](docs/es/README.md).

Lee [CONTRIBUTING.md](CONTRIBUTING.md) (en inglés). Cubre el entorno de desarrollo con Bun, las reglas de TDD y specs, las reglas de imports entre módulos, cómo añadir un template o una capa, el estilo de commits y el flujo de pull requests.

```sh
git clone https://github.com/mapas48a/excli.git
cd excli
bun install
bun run test
```

## Licencia

[MIT](LICENSE)
