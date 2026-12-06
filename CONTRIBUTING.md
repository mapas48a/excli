# Contributing to excli

Thanks for helping. This guide covers setup, the rules the repository enforces, and the two most common contributions: a template and a layer.

## Development setup

Requirements: Bun, Node.js >= 20, and git. The published CLI runs on Node; we develop, test and build it with Bun.

```sh
git clone https://github.com/mapas48a/excli.git
cd excli
bun install
bun run cli --help     # run the CLI from source
bun run test           # unit tests
bun run build          # build packages/cli/dist/index.js
```

Run commands for the CLI package from `packages/cli`:

```sh
cd packages/cli
bun run test            # check:templates + bun test
bun run check:specs     # every AC id in specs/*.md has a test
bun run check:arch      # module import boundaries and cycles
bun run typecheck       # tsc --noEmit
bun run build           # regenerate the template manifest and bundle for Node
bun run e2e -- --pm npm --fast   # scaffold, install, build, boot and test real projects
bun run pack:smoke      # run the packed tarball through npx
```

CI runs the same checks on every pull request, plus the e2e matrix (`npm`, `pnpm`, `bun` on Node 20 and 22) and the landing page build.

Verify behavior against real output. Scaffold into a temporary directory outside the repository, not into the repository:

```sh
bun run cli new /tmp/excli-try --yes --no-install --no-git
```

## Repository layout

```
packages/cli/src/cli/             # argument parsing and command dispatch
packages/cli/src/modules/<name>/  # one module per capability (index.ts is its public API)
                                  # add, agents, catalog, detect, doctor, generate, scaffold, wiring
packages/cli/src/shared/          # small helpers with no module dependencies
packages/cli/specs/<name>.md      # one spec per module
packages/cli/layers/              # base, lang, arch, orm, validation, agents
packages/cli/templates/<id>/      # one folder per template
apps/landing/                     # Astro landing page (own README)
skills/excli/SKILL.md             # agent skill for using excli
```

## TDD and specs with AC ids

Every behavior starts as an acceptance criterion in the module's spec, then a failing test, then the code.

1. Open `packages/cli/specs/<module>.md`. Add or change a criterion with a stable id, for example `3. AC-generate-04: rejects a component name with no letters or numbers.` Ids look like `AC-<module>-NN`.
2. Write a test that fails. Put the id at the start of the test name, in quotes: `test('AC-generate-04: rejects ...', ...)`.
3. Write the smallest code that makes the test pass.
4. Run `bun run check:specs`. It fails when a spec criterion has no test.

Do not delete or renumber an id that tests refer to. Bug fixes get a regression test. Tests use temporary directories, never the repository itself.

## Modular monolith import rules

The CLI is one package split into modules. `bun run check:arch` enforces these rules:

- A module is reachable only through its `index.ts`. Another module must not import `modules/<other>/anything-else.ts`.
- `cli/` imports modules only through their `index.ts`.
- `shared/` must not import from `modules/`.
- No import cycles between modules.
- Use `.js` extensions in relative imports (the code is ESM).
- The built file runs on Node: use `node:` APIs only, never `Bun.*`.

If a rule gets in your way, change the design, not the check.

## Add a template in 5 steps

A template is a named preset: a stack selection plus optional extra files. The folder name is the template id.

1. Copy `packages/cli/templates/_example/` to `packages/cli/templates/<id>/`.
2. Edit `index.ts`. Call `defineTemplate({...})` with the same `id` as the folder, a `name`, a `description` (under 200 characters), `tags`, and a `selection` (`lang`, `arch`, `orm`, `validation`, and `db` when relevant). Invalid stacks are rejected, for example `typeorm` with `js`, or `mongoose` without `mongodb`.
3. Optional: add overlay files under `files/`, keeping the relative paths they should have in the generated project. `{{var}}` placeholders are interpolated.
4. From `packages/cli`, run `bun run build` to regenerate the bundled template manifest.
5. Run `bun run test` and `bun run check:templates`, then try it: `bun run cli new /tmp/excli-try --template <id> --yes --no-install --no-git`.

Folders that start with an underscore are skipped during discovery. See also `packages/cli/templates/README.md`.

## Add a layer

A layer is one option of `lang`, `arch`, `orm` or `validation`. Layers live in `packages/cli/layers/<category>/<name>/`, with a `layer.json` such as `{"layer":"orm-prisma"}`, and any `*.tmpl` files (copied with `{{var}}` interpolation).

1. Write the spec criterion and a failing test first (see above).
2. Add the id to `catalog.layers` in `src/modules/catalog/index.ts`. Add package versions to `src/modules/catalog/versions.ts`. Keep all versions in that map.
3. Create `layers/<category>/<name>/layer.json` and its templates.
4. Teach `src/modules/scaffold/index.ts` the new option: the combination rules in `validateCombo` and the files and dependencies it generates. If it is an ORM or validation library, also check `src/modules/add/index.ts`.
5. Run `bun run test`, `bun run check:specs`, `bun run check:arch`, then `bun run e2e` for a combo that uses it.
6. Update `README.md`, `README.es.md` and `skills/excli/SKILL.md`.

## Commit style

Use [Conventional Commits](https://www.conventionalcommits.org/): `type(scope): summary`, in the imperative, under about 72 characters.

```
feat(cli): add valibot validation layer
fix(cli): keep barrel exports sorted
docs: update the wizard section
ci: run e2e on Node 22
chore: bump dependency versions
```

Types: `feat`, `fix`, `docs`, `test`, `refactor`, `chore`, `ci`. Scopes in use: `cli`, `landing`.

## Pull request flow

1. Create a branch from `main`: `git switch -c feat/my-change`.
2. Commit in small steps using the commit style above.
3. Push the branch and open a pull request against `main`. Describe what changed and why, and how you verified it.
4. Wait for CI to pass. Address review comments with new commits.
5. Merge with a **merge commit**. Do not squash or rebase-merge, so the commit history stays intact.

Do not push directly to `main`.

## License

By contributing, you agree that your contributions are licensed under the MIT license.
