# Contribuir

Guía resumida. La fuente completa (en inglés) es [CONTRIBUTING.md](../../CONTRIBUTING.md).

## Entorno de desarrollo

Requisitos: Bun, Node.js >= 20 y git. El CLI publicado corre en Node; se desarrolla, prueba y compila con Bun.

```sh
git clone https://github.com/mapas48a/excli.git
cd excli
bun install
bun run cli --help     # ejecuta el CLI desde el código fuente
bun run test           # tests unitarios
bun run build          # genera packages/cli/dist/index.js
```

Comandos del paquete, desde `packages/cli`:

```sh
bun run test            # check:templates + bun test
bun run check:specs     # cada id AC de specs/*.md tiene un test
bun run check:arch      # límites de imports entre módulos y ciclos
bun run typecheck       # tsc --noEmit
bun run build           # regenera el manifiesto de templates y empaqueta para Node
bun run e2e -- --pm npm --fast   # crea, instala, compila, arranca y prueba proyectos reales
bun run pack:smoke      # ejecuta el tarball empaquetado con npx
```

CI ejecuta lo mismo en cada pull request, más la matriz e2e (`npm`, `pnpm`, `bun` en Node 20 y 22) y el build de la landing.

Verifica el comportamiento con salida real. Genera en un directorio temporal fuera del repositorio:

```sh
bun run cli new /tmp/excli-try --yes --no-install --no-git
```

## Estructura del repositorio

```
packages/cli/src/cli/             # parseo de argumentos y despacho de comandos
packages/cli/src/modules/<name>/  # un módulo por capacidad (index.ts es su API pública)
                                  # add, agents, catalog, detect, doctor, generate, scaffold, wiring
packages/cli/src/shared/          # helpers pequeños sin dependencias de módulos
packages/cli/specs/<name>.md      # una spec por módulo
packages/cli/layers/              # base, lang, arch, orm, validation, agents
packages/cli/templates/<id>/      # una carpeta por template
apps/landing/                     # landing en Astro (con su README)
skills/excli/SKILL.md             # skill de agente para usar excli
```

## Flujo SDD / TDD

Cada comportamiento empieza como criterio de aceptación en la spec del módulo, luego un test que falla, luego el código.

1. Abre `packages/cli/specs/<módulo>.md`. Añade o cambia un criterio con id estable, p. ej. `3. AC-generate-04: rejects a component name with no letters or numbers.` Los ids tienen la forma `AC-<módulo>-NN`.
2. Escribe un test que falle, con el id al inicio del nombre entre comillas: `test('AC-generate-04: rejects ...', ...)`.
3. Escribe el código mínimo que lo haga pasar.
4. Ejecuta `bun run check:specs`; falla si un criterio no tiene test.

No borres ni renumeres un id que usen los tests. Cada bug fix lleva un test de regresión. Los tests usan directorios temporales, nunca el repositorio.

## Reglas de imports (monolito modular)

`bun run check:arch` impone estas reglas:

- Un módulo es accesible solo por su `index.ts`; otro módulo no importa `modules/<otro>/cualquier-otro.ts`.
- `cli/` importa módulos solo por su `index.ts`.
- `shared/` no importa de `modules/`.
- Sin ciclos de imports entre módulos.
- Extensión `.js` en imports relativos (el código es ESM).
- El archivo compilado corre en Node: solo APIs `node:`, nunca `Bun.*`.

Si una regla estorba, cambia el diseño, no la comprobación.

## Añadir un template

Un template es un preset con nombre: una selección de stack más archivos opcionales. El nombre de la carpeta es el id: `packages/cli/templates/<id>/index.ts`, descubierto automáticamente.

1. Copia `packages/cli/templates/_example/` a `packages/cli/templates/<id>/`.
2. Edita `index.ts` y llama a `defineTemplate({...})` con el mismo `id` que la carpeta, `name`, `description` (menos de 200 caracteres), `tags` y `selection` (`lang`, `arch`, `orm`, `validation` y `db` si aplica). Los stacks inválidos se rechazan (p. ej. `typeorm` con `js`, o `mongoose` sin `mongodb`).
3. Opcional: añade archivos extra en `files/`, con las rutas relativas que tendrán en el proyecto generado. Los marcadores `{{var}}` se interpolan.
4. Desde `packages/cli`, ejecuta `bun run build` para regenerar el manifiesto de templates.
5. Ejecuta `bun run test` y `bun run check:templates`, y pruébalo: `bun run cli new /tmp/excli-try --template <id> --yes --no-install --no-git`.

Ejemplo mínimo (`_example/index.ts`):

```ts
import { defineTemplate } from '../../src/modules/catalog/template.js';
const template = defineTemplate({ id: '_example', name: 'Example template', description: 'Copy this folder to start contributing a project template.', tags: ['example'], selection: { lang: 'ts', arch: 'mvc', orm: 'none', validation: 'none' } });
export default template;
```

Las carpetas que empiezan con guion bajo se omiten en el descubrimiento. Ver también `packages/cli/templates/README.md`.

## Añadir una capa

Una capa es una opción de `lang`, `arch`, `orm` o `validation`, en `packages/cli/layers/<categoría>/<nombre>/`, con un `layer.json` como `{"layer":"orm-prisma"}` y archivos `*.tmpl` (con interpolación `{{var}}`).

1. Escribe el criterio de spec y un test que falle.
2. Añade el id a `catalog.layers` en `src/modules/catalog/index.ts` y las versiones en `src/modules/catalog/versions.ts`.
3. Crea `layers/<categoría>/<nombre>/layer.json` y sus templates.
4. Enseña la opción a `src/modules/scaffold/index.ts` (`validateCombo`, archivos y dependencias). Si es ORM o validación, revisa también `src/modules/add/index.ts`.
5. Ejecuta `bun run test`, `bun run check:specs`, `bun run check:arch` y `bun run e2e` con una combinación que la use.
6. Actualiza `README.md`, `README.es.md` y `skills/excli/SKILL.md`.

## Commits y pull requests

[Conventional Commits](https://www.conventionalcommits.org/): `type(scope): summary`, en imperativo, menos de ~72 caracteres. Tipos: `feat`, `fix`, `docs`, `test`, `refactor`, `chore`, `ci`. Scopes: `cli`, `landing`.

```
feat(cli): add valibot validation layer
fix(cli): keep barrel exports sorted
docs: update the wizard section
```

1. Crea una rama desde `main`: `git switch -c feat/my-change`.
2. Haz commits pequeños.
3. Sube la rama y abre un pull request contra `main`: qué cambió, por qué y cómo lo verificaste.
4. Espera a que pase CI y responde a la revisión con nuevos commits.
5. Merge con **merge commit**; sin squash ni rebase-merge.

No hagas push directo a `main`. Al contribuir aceptas la licencia MIT.
