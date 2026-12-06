import { existsSync, readFileSync } from "node:fs";
import { dirname, join, normalize, relative, resolve, sep } from "node:path";
import { formatGeneratedFile } from "../../shared/format.js";
import { kebab } from "../../shared/naming.js";
import type { Detection } from "../detect/index.js";
import {
  addExport,
  exportSpecifier,
  routeWiring,
  resolveEntry,
} from "../wiring/index.js";
import { addSddExport } from "./barrel.js";
import { componentBody } from "./bodies/index.js";
import { dependencyTypes, resourceTypes, validTypes } from "./components.js";
import { ormResourceArtifacts } from "./orm-artifacts.js";
import {
  componentPath,
  folders,
  importPath,
  isCjs,
  moduleKind,
  safeCamel,
  safePascal,
} from "./paths.js";
import type { GenerateOptions, GenerationPlan } from "./types.js";
import { validatePlan } from "./validate.js";

export async function planGeneration(
  type: string,
  name: string,
  d: Detection,
  options: GenerateOptions,
): Promise<GenerationPlan> {
  if (!validTypes.includes(type))
    throw new Error(`Unsupported component type: ${type}`);
  if (d.hasPackage === false)
    throw new Error(
      "No package.json found in this directory or any parent directory.",
    );
  if (!d.isExpress && !options.forceDetect)
    throw new Error(
      "No Express project detected (express is not a dependency). Use --force-detect to override detection.",
    );
  if (type === "interface" && d.lang !== "ts")
    throw new Error("Interfaces require a TypeScript project.");
  const lang = d.lang,
    ext = lang === "ts" ? "ts" : "js",
    parts = name.replace(/\\/g, "/").split("/").filter(Boolean).map(kebab),
    requestedPath = options.path?.replace(/\\/g, "/");
  if (!parts.length || parts.some((x) => !x))
    throw new Error("Component name must contain letters or numbers.");
  const normalized = parts.join("/"),
    stem = parts.at(-1)!,
    primaryTypes = type === "resource" ? resourceTypes(d.arch) : [type],
    dependencies = type === "resource" ? [] : dependencyTypes(type, d.arch),
    types = [...dependencies, ...primaryTypes];
  const plan = new Map<string, string>(),
    anchoredEdits = new Set<string>(),
    ormArtifacts = new Set<string>(),
    hints: string[] = [];
  const componentNeedsOrmArtifact = [
    "controller",
    "service",
    "route",
    "repository",
    "viewmodel",
    "view",
    "model",
    "schema",
  ].includes(type);
  if (d.orm !== "none" && (type === "resource" || componentNeedsOrmArtifact))
    for (const [path, content] of ormResourceArtifacts(normalized, d)) {
      plan.set(path, content);
      anchoredEdits.add(path);
      ormArtifacts.add(path);
    }
  for (const currentType of types) {
    const defaultFile = componentPath(
      d.arch,
      currentType,
      normalized,
      d.sourceRoot,
      lang,
    );
    const isPrimary = type === "resource" || currentType === type;
    const relativeFile =
      requestedPath && isPrimary && ["interface", "class"].includes(currentType)
        ? requestedPath.endsWith(`.${ext}`)
          ? normalize(requestedPath)
          : join(normalize(requestedPath), `${stem}.${currentType}.${ext}`)
        : options.flat &&
            isPrimary &&
            currentType !== "test" &&
            currentType !== "spec"
          ? join(
              d.sourceRoot,
              folders[currentType] || "components",
              `${stem}.${currentType}.${ext}`,
            )
          : defaultFile;
    if (!isPrimary && existsSync(resolve(d.root, relativeFile))) continue;
    const actual = resolve(d.root, relativeFile),
      sibling =
        currentType === "class"
          ? "interface"
          : currentType === "interface"
            ? "class"
            : "";
    const siblingFile = sibling
      ? join(
          d.root,
          componentPath(d.arch, sibling, normalized, d.sourceRoot, lang),
        )
      : "";
    const symbol =
      sibling && existsSync(siblingFile)
        ? `${safePascal(stem)}${currentType === "class" ? "Class" : "Interface"}`
        : undefined;
    const routeFile = resolve(
        d.root,
        componentPath(d.arch, "route", normalized, d.sourceRoot, lang),
      ),
      routeAvailable = existsSync(routeFile) || plan.has(routeFile);
    const body = componentBody(
      currentType,
      normalized,
      d,
      actual,
      symbol,
      routeAvailable,
    );
    plan.set(actual, body);
    if (
      !["spec", "test"].includes(currentType) &&
      !options.noBarrel &&
      !options.flat
    ) {
      const barrel = join(dirname(actual), `index.${ext}`),
        current =
          plan.get(barrel) ||
          (existsSync(barrel)
            ? readFileSync(barrel, "utf8")
            : "// excli:exports\n");
      if (d.arch === "sdd" && currentType === "test") continue;
      if (d.arch === "sdd")
        plan.set(
          barrel,
          addSddExport(
            current,
            currentType,
            exportSpecifier(barrel, actual, lang, moduleKind(d), true),
            moduleKind(d),
          ),
        );
      else
        plan.set(
          barrel,
          addExport(
            current,
            exportSpecifier(barrel, actual, lang, moduleKind(d), true),
            moduleKind(d),
          ),
        );
      anchoredEdits.add(barrel);
    }
    if (currentType === "route") {
      const app = join(d.root, d.sourceRoot, `app.${ext}`);
      if (!existsSync(app))
        hints.push(
          `Could not auto-mount route: ${relative(d.root, app).split(sep).join("/")} was not found.`,
        );
      else {
        const importPath = exportSpecifier(
            app,
            actual,
            lang,
            moduleKind(d),
            true,
          ),
          router = `${safeCamel(stem)}Router`,
          mount = `/${normalized}`;
        const updated = routeWiring(
          readFileSync(app, "utf8"),
          isCjs(d)
            ? `const { ${router} } = require('${importPath}');`
            : `import { ${router} } from '${importPath}';`,
          `app.use('${mount}', ${router});`,
        );
        if (updated) {
          plan.set(app, updated);
          anchoredEdits.add(app);
        } else
          hints.push(
            `Could not auto-mount route: ${relative(d.root, app).split(sep).join("/")} has no // excli:routes marker.`,
          );
      }
    }
  }
  const primary =
    type === "resource"
      ? undefined
      : requestedPath && ["interface", "class"].includes(type)
        ? resolve(
            d.root,
            requestedPath.endsWith(`.${ext}`)
              ? requestedPath
              : join(requestedPath, `${stem}.${type}.${ext}`),
          )
        : resolve(
            d.root,
            componentPath(d.arch, type, normalized, d.sourceRoot, lang),
          );
  if (
    (type === "interface" || type === "class") &&
    !options.noExport &&
    primary
  ) {
    const pkgPath = join(d.root, "package.json"),
      pkg = existsSync(pkgPath)
        ? (JSON.parse(readFileSync(pkgPath, "utf8")) as Record<string, unknown>)
        : {};
    const tsconfigPath = join(d.root, "tsconfig.json"),
      tsconfig = existsSync(tsconfigPath)
        ? (JSON.parse(readFileSync(tsconfigPath, "utf8")) as Record<
            string,
            unknown
          >)
        : {};
    const entry = resolveEntry(pkg, d.sourceRoot, lang, d.entry, tsconfig);
    const entryPath = join(d.root, entry),
      current =
        plan.get(entryPath) ||
        (existsSync(entryPath)
          ? readFileSync(entryPath, "utf8")
          : "// excli:exports\n");
    plan.set(
      entryPath,
      addExport(
        current,
        exportSpecifier(entryPath, primary, lang, moduleKind(d), true),
        moduleKind(d),
      ),
    );
    anchoredEdits.add(entryPath);
  }
  for (const [path, content] of plan) {
    if (existsSync(path) && !anchoredEdits.has(path) && !options.force)
      throw new Error(
        `Refusing to overwrite ${relative(d.root, path).split(sep).join("/")}; use --force`,
      );
  }
  const formatted = new Map<string, string>();
  for (const [path, rawContent] of plan) {
    formatted.set(path, await formatGeneratedFile(path, rawContent));
  }
  validatePlan(formatted, anchoredEdits, d);
  return { files: formatted, anchoredEdits, ormArtifacts, hints };
}
