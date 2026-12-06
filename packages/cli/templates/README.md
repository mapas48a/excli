# Contributing a template

1. Copy `_example/` to a new folder named with the template id.
2. Edit `index.ts` with `defineTemplate({...})` from the catalog helper, providing the matching id, name, description, tags, and a valid stack selection.
3. Add optional overlay files under `files/`, keeping their relative paths in the generated project.
4. Run `bun run build` to regenerate the bundled template manifest.
5. Run `bun run test` and `bun run check:templates` before opening a change.

The folder name is the template id. Discovery skips underscore-prefixed folders.
