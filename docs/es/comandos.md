# Comandos

Sin instalación global, antepón `npx @mapache47/excli` a cada `excli`. Ayuda completa de cada comando: `excli <comando> --help`.

## `excli new <project-name>`

Alias: `init`, `create`. Crea el proyecto en `./<project-name>`, o en el directorio actual si el nombre es `.`. Se niega a escribir en un directorio no vacío salvo con `--force`.

| Flag | Valores | Por defecto |
|---|---|---|
| `--lang` | `ts`, `js` | `ts` |
| `--module` | `esm`, `cjs` (solo JavaScript); `--cjs` equivale a `--module cjs` | `esm` |
| `--arch` | `mvc`, `mvvm`, `sdd`, `layered` | `mvc` |
| `--orm` | `none`, `prisma`, `drizzle`, `typeorm`, `mongoose` | `none` |
| `--db` | `postgres`, `mysql`, `sqlite`, `mongodb` | según el ORM |
| `--validation` | `none`, `zod`, `valibot`, `joi`, `class-validator` | `zod` |
| `--pm` | `bun`, `pnpm`, `npm` | detectado |
| `--agents` | lista separada por comas de `agents-md`, `claude`, `cursor`, `copilot`, o `none` | `agents-md,claude` |
| `--install` / `--no-install` | instalar dependencias tras generar | instala |
| `--git` / `--no-git` | `git init` y primer commit | git |
| `--compile` | añade un script `compile` que genera un binario independiente (ver abajo) | desactivado |
| `--template <id>` | usa un preset con nombre | ninguno |
| `--force`, `--yes`, `--dry-run` | sobrescribir, omitir el asistente, mostrar sin escribir | desactivado |

El gestor se detecta desde `npm_config_user_agent`, luego desde los lockfiles del directorio actual, y si no, usa `npm`. Con `--dry-run`, excli muestra `Would write ...` por archivo y no escribe nada. Si falla la instalación o git, excli descarta el proyecto incompleto.

Combinaciones inválidas:

| Combinación | Error |
|---|---|
| `--lang js` con `--orm typeorm` | `typeorm requires TypeScript` |
| `--lang js` con `--validation class-validator` | `class-validator requires TypeScript` |
| `--lang ts` con `--cjs` / `--module cjs` | `CommonJS output is supported only for JavaScript projects` |
| `--orm none` con `--db <x>` | `A database cannot be selected when --orm is none` |
| un ORM con una base no soportada | p. ej. `typeorm does not support database mongodb` |
| `--template <id>` con un flag en conflicto | `--template <id> conflicts with --<flag> <value>` |

`excli.json` guarda `lang`, `arch`, `orm`, `validation`, `agents`, `pm`, `sourceRoot`, `entry` y `db` (si hay ORM).

## Binario independiente

`excli new my-api --compile` añade `"compile": "excli compile"` y excli como dependencia de desarrollo, ignora `bin/` y guarda `"compile": true` en `excli.json`. Se genera con `<pm> run compile`.

- Bun >= 1.5 solo hace falta para compilar. El binario se ejecuta sin Bun.
- AOT compila para la plataforma anfitriona. Usa `--no-aot --target <bun-target>` para compilar de forma cruzada un ejecutable JIT.
- La compilación AOT comprueba los tipos de TypeScript. En JavaScript compila sin comprobar tipos.
- Los `require` nativos o dinámicos pueden necesitar flags extra (ver la documentación de Bun).
- Al ejecutarse, el binario lee variables de entorno reales y `.env` (dotenv), como ya hace la app.
- `.env` y las rutas relativas como `file:./dev.db` se resuelven desde el directorio actual. Ejecuta el binario desde el directorio del proyecto o define las variables de entorno explícitamente.

`excli compile` envuelve el compilador AOT de Bun. Usa `--outfile <ruta>`, `--no-aot` para JIT (necesario con `--target <bun-target>`), `--dry-run` o pasa flags de Bun después de `--`. En proyectos Prisma ejecuta primero `prisma generate`. Ejecuta `<pm> run compile`; aplica el esquema ORM antes del primer inicio con `<pm> run db:push` cuando el scaffold incluya ese script. `.env` y las rutas relativas se resuelven desde el directorio actual.

`excli doctor` informa `compile needs Bun >= 1.5` cuando el proyecto lo usa y Bun falta o es anterior.

## `excli g <type> <name>`

Alias: `generate`, `new component`, `new c`. El nombre puede ir como `--name`, `-name`, `-n` o posicional.

```sh
excli new component controller --name users
excli new component controller -name users
excli g controller users
excli generate service users/profile      # ruta anidada
```

Opciones: `--name`, `--path <path>`, `--flat`, `--no-barrel`, `--no-export`, `--force-detect`, `--force`, `--dry-run`. Detalle en [generador.md](generador.md).

## `excli templates`

Alias: `list`, `ls`. Lista los presets y las capas. `--json` da salida para máquinas: `{ "templates": [{ id, name, description, tags, stack }], "layers": { lang, arch, orm, validation } }`.

Templates actuales: `api-layered-ts-typeorm`, `mongo-mvc-ts-mongoose`, `rest-mvc-js`, `rest-mvc-ts-prisma`, `rest-mvc-ts-zod`, `rest-mvvm-ts-drizzle`, `rest-sdd-ts-zod`. `excli templates` da la lista oficial.

```sh
excli new my-api --template rest-mvc-ts-zod
```

## `excli add <orm|validation|agents> [value]`

Añade una capa a un proyecto Express existente. Flags: `--force`, `--dry-run`, `--no-install`.

| Comando | Comportamiento |
|---|---|
| `excli add orm <prisma\|drizzle\|typeorm\|mongoose>` | Reescribe la capa de API de ejemplo para usar el ORM, actualiza `package.json` y `excli.json`, e instala dependencias (omítelo con `--no-install`). Se niega a ejecutarse sin `--force`. Cada archivo reemplazado se guarda antes como `<file>.excli-bak`. `--dry-run` lista los cambios. |
| `excli add validation <...>` | Siempre rechazado, con una pista para usar `--validation` al crear el proyecto. |
| `excli add agents <lista>` | Escribe los archivos de agente (p. ej. `cursor,copilot`) y los une en `excli.json`. No sobrescribe uno existente sin `--force`. |

`typeorm` requiere TypeScript. `add orm` no reemplaza un ORM: pedir el mismo muestra `Already configured: orm prisma` y no cambia nada; pedir otro falla con `ORM already configured: prisma; scaffold a new project or remove it first`. Úsalo con `orm: none`.

```sh
excli add orm prisma --force
excli add agents cursor,copilot
```

## `excli doctor`

Informa de lo detectado y de los problemas.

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

`--json` añade `root`, `hasPackage`, `module`, `sourceRoot` y `db`, y lista los problemas en un array `problems`. Termina con código distinto de cero si hay problemas. Ejecútalo dentro de un proyecto.

## Flags globales

| Flag | Significado |
|---|---|
| `-h`, `--help` | Ayuda agrupada con ejemplos; cada comando tiene su propia ayuda |
| `-v`, `--version` | Muestra la versión |
| `--dry-run` | Muestra lo que se escribiría; no escribe nada |
| `--json` | Salida legible por máquinas (`templates`, `doctor`) |
