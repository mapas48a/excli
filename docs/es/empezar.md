# Empezar

## Requisitos

- Node.js >= 20
- Uno de: npm, pnpm, bun

## Instalación

Sin instalar, con `npx` o el equivalente de tu gestor:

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

El binario es `excli`, con el alias `exc`. Los comandos `excli` de esta documentación asumen instalación global; si no, antepón `npx @mapache47/excli`.

### Desde el código fuente

```sh
git clone https://github.com/mapas48a/excli.git
cd excli
bun install
bun run cli --help
bun run cli new my-api
```

Desde el código fuente, usa `bun run cli` en lugar de `excli`.

## Inicio rápido

```sh
excli new my-api            # asistente interactivo
cd my-api
npm run dev                 # o pnpm / bun; con recarga en caliente
curl localhost:3000/health  # {"status":"ok"}
excli g resource posts      # repositorio, modelo, servicio, schema, controlador, rutas, test
```

Al terminar, excli muestra los siguientes pasos con una pista para tu gestor: `npx @mapache47/excli g resource products` (`pnpm dlx @mapache47/excli ...` con pnpm, `bunx @mapache47/excli ...` con bun).

Modo no interactivo con flags:

```sh
excli new my-api --lang ts --arch mvc --orm prisma --validation zod --pm pnpm --yes
```

## Asistente

Cuando stdin es una terminal y no pasaste `--yes`, `excli new` hace preguntas. Omite las que ya respondiste con un flag. Orden:

1. Nombre del proyecto (Enter para el directorio actual)
2. Id de template (Enter para configuración personalizada)
3. Lenguaje
4. Arquitectura
5. ORM
6. Base de datos (solo si elegiste un ORM)
7. Validación
8. Gestor de paquetes
9. Archivos de agente
10. Instalar dependencias
11. Inicializar git

Si eliges un template, el lenguaje, la arquitectura, el ORM y la validación salen de él. Un flag que lo contradice es un error (`--template rest-mvc-js conflicts with --lang ts`).

Si stdin no es una terminal, excli nunca pregunta y el nombre del proyecto es obligatorio.

## Proyecto generado

- `<pm> run dev` inicia el servidor con recarga en caliente (`tsx watch` en TypeScript).
- `GET /health` devuelve `{ "status": "ok" }`; el recurso de ejemplo `users` está conectado de punta a punta con tu arquitectura, ORM y validación.
- `<pm> run build` y `<pm> start` funcionan (TypeScript).
- `<pm> test` ejecuta el test incluido; `<pm> run typecheck` ejecuta `tsc --noEmit` (TypeScript).

`excli new` escribe `excli.json` con tus elecciones, para que los comandos posteriores sean exactos.

## Siguiente paso

- Todos los flags: [comandos.md](comandos.md)
- Generar componentes: [generador.md](generador.md)
