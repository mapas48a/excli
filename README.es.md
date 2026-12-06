# excli

> Scaffolding y generación de código para Express.js, al estilo de `nest` y `npm create vite`.

[English](README.md) | Español

`excli` crea un proyecto Express funcional a partir de unas pocas decisiones (lenguaje, arquitectura, ORM, validación, herramientas). Después genera controladores, servicios, rutas y más dentro de ese proyecto. Cada proyecto generado incluye instrucciones para agentes de código con IA.

## Por qué existe

Cada proyecto Express nuevo empezaba igual para el autor. Elegir una estructura de carpetas. Instalar dependencias. Conectar un ORM. Conectar la validación. Configurar TypeScript, tests y scripts. Luego repetir los mismos pasos en el siguiente proyecto, y crear una y otra vez los mismos archivos de controlador, servicio y ruta.

Ese trabajo es repetitivo y fácil de hacer mal. Otros ecosistemas ya lo resolvieron: `nest` para NestJS, `npm create vite` para Vite. Express no tiene una herramienta así.

`excli` hace por Express lo que esas herramientas hacen por sus ecosistemas. Eliges las opciones una vez y obtienes un proyecto funcional y listo para agentes. Después generas componentes nuevos con un solo comando, en lugar de escribir el boilerplate a mano.

## Requisitos

- Node.js >= 20
- Uno de: npm, pnpm, bun

## Instalación

El paquete todavía no está publicado en npm. Mientras tanto, usa uno de los dos métodos de abajo. La forma con `npx` es el uso previsto después de la primera publicación.

### Con `npx` (cuando se publique)

```sh
npx excli new my-api
pnpm dlx excli new my-api
bunx excli new my-api
```

También funcionará la instalación global después de publicar. El binario es `excli`, con el alias `exc`.

### Desde el código fuente

```sh
git clone https://github.com/mapas48a/excli.git
cd excli
bun install
bun run cli --help
bun run cli new my-api
```

Si ejecutas desde el código fuente, usa `bun run cli` en lugar de `excli` en todos los comandos de este documento.

## Inicio rápido

```sh
excli new my-api            # asistente interactivo
cd my-api
npm run dev                 # o pnpm / bun; con recarga en caliente
curl localhost:3000/health  # {"status":"ok"}
excli g resource posts      # controlador + servicio + ruta + modelo + schema + test
```

Modo no interactivo con flags:

```sh
excli new my-api --lang ts --arch mvc --orm prisma --validation zod --pm pnpm --yes
```

Todos los comandos funcionan sin preguntas cuando pasas flags. Con `--yes`, excli usa los valores por defecto. Si stdin no es un TTY, excli nunca pregunta.

## Comandos

### `excli new <project-name>`

Alias: `init`, `create`. Crea el proyecto en `./<project-name>`, o en el directorio actual cuando el nombre es `.`. Se niega a sobrescribir un directorio no vacío salvo que pases `--force`.

| Flag | Valores | Por defecto |
|---|---|---|
| `--lang` | `ts`, `js` | `ts` |
| `--arch` | `mvc`, `mvvm`, `sdd`, `layered` | `mvc` |
| `--orm` | `none`, `prisma`, `drizzle`, `typeorm`, `mongoose` | `none` |
| `--db` | `postgres`, `mysql`, `sqlite`, `mongodb` | según el ORM |
| `--validation` | `none`, `zod`, `valibot`, `joi`, `class-validator` | `zod` |
| `--pm` | `bun`, `pnpm`, `npm` | detectado |
| `--agents` | lista separada por comas de `agents-md`, `claude`, `cursor`, `copilot`, o `none` | `agents-md,claude` |
| `--install` / `--no-install` | instalar dependencias tras generar | instala |
| `--git` / `--no-git` | `git init` y primer commit | git |
| `--template <id>` | omite el asistente y usa un preset con nombre | ninguno |
| `--force`, `--yes`, `--dry-run` | sobrescribir, usar valores por defecto, mostrar sin escribir | desactivado |

`--db` se valida contra `--orm`, y cada ORM tiene un valor por defecto razonable. Las combinaciones inválidas se rechazan con un mensaje que explica el motivo.

El gestor de paquetes se detecta desde `npm_config_user_agent`, luego desde los lockfiles del directorio actual, y si no, usa `npm`.

Tras instalar, excli muestra los siguientes pasos. También escribe `excli.json` en el proyecto con tus elecciones, para que los comandos posteriores sean exactos.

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

Alias: `list`, `ls`. Lista presets y opciones de capas. Usa `--json` para salida legible por máquinas.

Los presets son combinaciones con nombre, por ejemplo `rest-mvc-ts-zod`, `rest-mvc-ts-prisma`, `rest-mvvm-ts-drizzle`, `rest-sdd-ts-zod`, `api-layered-ts-typeorm`, `rest-mvc-js` y `mongo-mvc-ts-mongoose`. Ejecuta `excli templates` para ver la lista oficial.

```sh
excli new my-api --template rest-mvc-ts-zod
```

### `excli add <orm|validation|agents> [value]`

Añade una capa a un proyecto existente. Instala dependencias, escribe archivos y actualiza `excli.json`. Es de mejor esfuerzo y nunca destructivo.

```sh
excli add orm prisma
excli add validation zod
excli add agents cursor
```

### `excli doctor`

Informa de la información detectada del proyecto y de los problemas: lenguaje, gestor de paquetes, arquitectura, ORM, validación, archivo de entrada y versiones de Node y Bun. Usa `--json` para salida legible por máquinas.

### Flags globales

| Flag | Significado |
|---|---|
| `-h`, `--help` | Ayuda agrupada con ejemplos |
| `-v`, `--version` | Muestra la versión |
| `--dry-run` | Muestra lo que se escribiría; no escribe nada |
| `--json` | Salida legible por máquinas (`templates`, `doctor`) |

## Arquitecturas

Todas las arquitecturas incluyen `src/app.ts` (fábrica de la app, testeable), `src/server.ts` (listen), `src/index.ts` (entrada y barrel), `src/config/env.ts` y `src/middlewares/{error,notFound}`.

| `--arch` | Estructura |
|---|---|
| `mvc` | `controllers/`, `models/`, `routes/`, `services/` opcional y delgado. `views/` contiene serializadores JSON. Una carpeta por componente. |
| `mvvm` | `models/` (dominio y persistencia), `viewmodels/` (forma y lógica de la respuesta, uno por recurso), `views/` (presentadores de respuesta), `controllers/` delgados, `routes/`. |
| `sdd` | Desarrollo guiado por especificaciones (Spec-Driven Development). Carpeta `specs/` con una plantilla y un ejemplo (`specs/users.spec.md`: propósito, endpoints, schemas de entrada y salida, criterios de aceptación, casos límite). El código vive en `modules/<feature>/{controller,service,schema,routes,test}`. El `AGENTS.md` generado describe el ciclo: leer la spec, actualizar la spec, escribir un test que falle, implementar, verificar. |
| `layered` | `domain/`, `application/` (casos de uso), `infrastructure/` (db, http), `interfaces/http/` (controladores, rutas). |

## ORM y validación

| `--orm` | Qué obtienes | Notas |
|---|---|---|
| `none` | Sin capa de base de datos | Por defecto |
| `prisma` | Schema, cliente y scripts `db:*` | SQLite por defecto, sin configuración |
| `drizzle` | Schema y configuración de `drizzle-kit` | SQLite con `better-sqlite3` o `libsql` por defecto |
| `typeorm` | DataSource y entidad, con decoradores | Solo TypeScript; no se combina con `mongodb` |
| `mongoose` | Modelo y conexión | MongoDB |

Para las opciones `postgres`, `mysql` y `mongodb`, excli también escribe `.env.example` y `docker-compose.yml`.

| `--validation` | Notas |
|---|---|
| `none` | Sin capa de validación |
| `zod` | Por defecto |
| `valibot` | |
| `joi` | |
| `class-validator` | Solo TypeScript; se rechaza con `--lang js` |

## Proyecto generado

Un proyecto generado debe funcionar desde el primer momento:

- `<pm> run dev` inicia el servidor con recarga en caliente.
- `GET /health` devuelve `{ "status": "ok" }`.
- `<pm> run build` y `<pm> start` funcionan (TypeScript).
- Un recurso de ejemplo (`users` o `items`) conectado de punta a punta con tu arquitectura, ORM y validación.
- Al menos un test que pasa y un script de typecheck.

Las dependencias usan rangos con caret sobre las últimas versiones publicadas.

La generación es composición por capas: las capas `base`, `lang`, `arch`, `orm`, `validation` y `agents` se combinan con un motor pequeño. La copia de archivos usa interpolación `{{var}}`, y `package.json` y `tsconfig.json` se fusionan como JSON.

## Generación de componentes

Ejecuta estos comandos dentro de un proyecto creado con `excli`.

Tipos: `controller`, `service`, `route`, `model`, `middleware`, `schema`, `repository`, `viewmodel`, `view`, `spec`, `interface`, `class`, `resource`, `test`.

- `schema` es un schema de validación en la librería elegida del proyecto.
- `resource` crea controlador, servicio, ruta, modelo, schema y test de una sola vez.

```sh
excli g controller users
```

crea:

```
src/controllers/users/
├─ users.controller.ts
└─ index.ts            # barrel
```

Cómo se comporta:

- **Detección del proyecto.** excli busca el `package.json` más cercano hacia arriba desde el directorio actual. Detecta Express, TypeScript o JavaScript, el sistema de módulos (ESM o CommonJS), el gestor de paquetes, la raíz de código, la arquitectura, la librería de validación y el ORM. Lee primero `excli.json`; si falta, usa las dependencias y heurísticas de carpetas.
- **Salida coherente.** TypeScript produce `.ts` con tipos. JavaScript ESM produce `.js` ESM. JavaScript CommonJS produce `.js` CommonJS.
- **Una carpeta por componente.** Los nombres se normalizan: kebab-case para archivos, PascalCase para clases (`UsersController`), camelCase para variables. La estructura sigue la arquitectura. Por ejemplo, en `sdd` el resultado es `src/modules/users/users.controller.ts`.
- **Seguro por defecto.** excli nunca sobrescribe un archivo existente salvo que pases `--force`. Muestra los archivos que crea y actualiza. `--dry-run` no escribe nada.
- **Opciones.** `--no-barrel` omite el archivo barrel. `--flat` omite la carpeta del componente. `--force` permite sobrescribir.
- **Conexión automática.** Una ruta se monta en el índice del router. Un controlador se exporta desde el barrel de su carpeta. Un middleware se exporta desde su barrel. Las ediciones son idempotentes: ejecutar dos veces no duplica líneas. Usan ediciones de texto ancladas (por ejemplo comentarios marcadores `// excli:routes` en el proyecto generado). Si falta un marcador, excli muestra una pista y continúa.

## Auto-exportación a la entrada

```sh
excli g interface user-dto
excli g class mailer
```

`interface` es solo para TypeScript. `class` funciona en TypeScript y JavaScript. Ubicaciones por defecto:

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

El contenido describe el stack elegido, el mapa de carpetas, las reglas de nombres, los comandos exactos `excli g ...` para añadir cosas, los comandos de build, test y lint, y el flujo propio de la arquitectura (el ciclo SDD para `sdd`). A los agentes se les indica preferir el generador frente a escribir archivos a mano.

### Skill de agente para este CLI

Este repositorio incluye una skill que enseña a los agentes de código cuándo y cómo usar excli: [`skills/excli/SKILL.md`](skills/excli/SKILL.md).

## Estructura del repositorio

```
excli/
├─ packages/cli/     # el paquete npm "excli"
├─ apps/landing/     # landing page en Astro
├─ skills/excli/     # skill de agente para usar excli
└─ docs/SPEC.md      # especificación de producto e ingeniería
```

## Contribuir

Se aceptan issues y pull requests en <https://github.com/mapas48a/excli>.

```sh
git clone https://github.com/mapas48a/excli.git
cd excli
bun install
bun test
```

Se desarrolla, prueba y compila con Bun. El build publicado funciona en Node >= 20 y usa solo APIs `node:`. Lee [`docs/SPEC.md`](docs/SPEC.md) antes de cambiar comportamientos.

## Licencia

[MIT](LICENSE)
