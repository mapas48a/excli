# excli landing page

Static Astro site for excli. TypeScript strict, no UI framework, a few small vanilla scripts.

## Commands

| Command | What it does |
| --- | --- |
| `bun run dev` | Dev server |
| `bun run check:quality` | Readability gate (see below) |
| `bun run check` | `astro check`, strict TypeScript |
| `bun run build` | Runs `check:quality`, then builds to `dist/` |
| `bun run preview` | Serves `dist/` |

`pnpm` and `npm` work the same way (`npm run build`).

## Structure

```
src/
  pages/index.astro        only composes components
  layouts/BaseLayout.astro head, meta, fonts, global CSS, script entry
  components/<Name>/       <Name>.astro (markup) + <Name>.css (styles), one folder each
  data/*.ts                all copy and data, typed (types.ts holds shared shapes)
  scripts/*.ts             client behaviour, one concern per file
  styles/                  tokens.css, base.css, layout.css
  assets/logos/            svgl logos, see its README
public/                    favicon.svg, og.png
scripts/check-quality.mjs  readability gate
```

Sections: Header, Hero, Install, Why, Architectures, Stack, Generator, AutoExport, Agents,
Templates, Faq, Cta, Footer. Atoms: Logo, BrandLogo, Terminal, FileTree, CodeBlock, Tabs,
SectionHeading, TreeArt.

## Add a section

1. Put the copy in `src/data/<topic>.ts` and type it (reuse `Heading` from `types.ts`).
2. Create `src/components/<Name>/<Name>.astro` and `<Name>.css`. Import the CSS in the component.
3. Reuse `SectionHeading` for the title so the branch marker from the page trunk appears.
4. Add the component to `src/pages/index.astro` and a link to `src/data/nav.ts` if needed.
5. Run `bun run check:quality && bun run check`.

## Styles and tokens

- `tokens.css` ports the Express website tokens (source repo and commit in its header).
  Colors use `light-dark()`, so the system theme and the `data-theme` override share one rule.
- `base.css` holds the reset and element defaults. `layout.css` holds the container, the
  page "trunk" line, `.section`, `.split` and `.button`.
- Component CSS uses a BEM-style prefix (`.arch__item`), so selectors stay flat and
  specificity never fights.
- Flat 2D only: solid fills, 1-2px borders, hard offset shadows, no gradients or blur.

## Scripts (progressive enhancement)

Each script only upgrades markup that already works without it.
`theme.ts` toggles the theme (`theme-init.ts` runs inline before paint). `tabs.ts` handles install
tabs. `copy.ts` reveals copy buttons. `terminal.ts` plays the hero demo (skipped with reduced
motion). `faq.ts` adds deep links to the native `<details name="faq">` accordion.

## Quality gate

`scripts/check-quality.mjs` fails with `file:line` when a source file has more than 150 lines or
a line has more than 110 characters, when markup has an inline `style=` or a `<style>` block,
when CSS uses `!important`, when TypeScript uses `any`, or when a component folder lacks its `.css`.

`pnpm-workspace.yaml` here only approves the esbuild and sharp install scripts for pnpm 10+.
