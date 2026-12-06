# Generador de componentes

Ejecuta estos comandos dentro de un proyecto creado con `excli`. Sin instalación global, antepón `npx @mapache47/excli` (o `pnpm dlx` / `bunx`).

```sh
excli g <type> <name> [opciones]
```

## Tipos

`controller`, `service`, `route`, `model`, `middleware`, `schema`, `repository`, `viewmodel`, `view`, `spec`, `interface`, `class`, `resource`, `test`.

- `schema`: schema de validación en la librería elegida del proyecto.
- `resource`: crea repositorio, modelo, servicio, schema, controlador, rutas y un test de una vez, y monta las rutas en `src/app.ts`. Úsalo para una funcionalidad completa.
- **Los componentes sueltos son autosuficientes.** `excli g controller products` también crea el repositorio, el servicio y el schema que importa, para que el proyecto siga pasando el typecheck. `excli g service users/profile` crea además el repositorio que usa. `excli g route things` crea y monta la cadena del controlador.
- `middleware`, `view`, `model`, `repository`, `schema`, `test`, `interface` y `class` crean solo lo suyo.
- `excli g spec billing` crea `specs/billing.spec.md`. Se niega a sobrescribir un nombre existente sin `--force`; en un proyecto `sdd` (que ya tiene `specs/users.spec.md`) usa un nombre nuevo.
- `interface` es solo TypeScript: en JavaScript falla con `Interfaces require a TypeScript project`. `class` funciona en ambos.

## Opciones

| Opción | Efecto |
|---|---|
| `--name`, `-name`, `-n <name>` | Nombre del componente (también posicional) |
| `--path <path>` | Ubicación de salida para interfaces y clases |
| `--flat` | Archivos en la carpeta de la capa, sin carpeta por componente |
| `--no-barrel` | No crea el barrel `index.ts` |
| `--no-export` | No exporta `interface`/`class` desde la entrada del paquete |
| `--force-detect` | Continúa aunque no se detecte Express |
| `--force` | Permite sobrescribir archivos |
| `--dry-run` | Muestra `Would write ...`; no escribe nada |

`--flat` en `excli g service users/profile --flat` escribe `src/services/profile.service.ts`.

## Ejemplos

```sh
excli g controller products
excli new component controller --name orders
excli g resource posts
excli g resource billing/invoices --dry-run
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

## Conexión automática

Cada carpeta de componente recibe un barrel `index.ts` con un bloque `// excli:exports`:

```ts
// src/controllers/products/index.ts
// excli:exports
export * from './products.controller.js';
```

En `src/app.ts`, las rutas añaden un import y una línea de montaje sobre el marcador `// excli:routes`:

```ts
import { postsRouter } from './routes/posts/posts.routes.js';
app.use('/posts', postsRouter);
// excli:routes
```

Las ediciones son idempotentes (ejecutar dos veces no duplica líneas) y usan ediciones de texto ancladas con esos marcadores. Si falta `src/app.ts`, excli muestra una línea `Hint:` y continúa.

## Auto-exportación a la entrada

```sh
excli g interface user-dto
excli g class mailer
```

Ubicaciones por defecto (en `sdd`, bajo `src/modules/<name>/`):

- `src/interfaces/<name>/<name>.interface.ts`
- `src/classes/<name>/<name>.class.ts`

excli añade una línea `export * from './...'` a la entrada del proyecto. La entrada se resuelve en este orden:

1. `entry` en `excli.json`
2. `exports["."]`, `module` o `main` de `package.json`; si apunta a `dist/...`, se traduce al fuente (`dist/index.js` pasa a `src/index.ts`)
3. `src/index.ts` o `src/index.js`
4. Un `src/index.ts` nuevo

El especificador sigue el sistema de módulos: `./x.js` en TypeScript ESM con NodeNext, sin extensión en los demás casos, y un re-export con `require` en CommonJS. La exportación es idempotente, mantiene las líneas ordenadas dentro de `// excli:exports` y crea el bloque si falta.

## Comportamiento por defecto seguro

- **Detección.** Busca el `package.json` más cercano hacia arriba. Detecta Express, TS/JS, ESM/CommonJS, gestor, raíz de código, arquitectura, validación y ORM. Lee primero `excli.json`; si falta, usa dependencias y heurísticas de carpetas. Fuera de un proyecto Express se detiene con `No Express project detected` (`--force-detect` lo ignora).
- **Salida coherente.** TypeScript produce `.ts`; JavaScript ESM produce `.js` ESM; JavaScript CommonJS produce `.js` CommonJS.
- **Nombres.** kebab-case para archivos, PascalCase para clases (`UsersController`), camelCase para variables. Se permiten nombres anidados como `users/profile`. La estructura sigue la arquitectura (en `sdd`: `src/modules/users/users.controller.ts`).
- **Sin sobrescribir.** Nunca reemplaza un archivo existente sin `--force`. Muestra lo que crea y actualiza.
