import { dirname, join, relative, sep } from "node:path";
import { camel, kebab, pascal } from "../../shared/naming.js";
import type { Detection } from "../detect/index.js";

export const folders: Record<string, string> = {
  controller: "controllers",
  service: "services",
  route: "routes",
  model: "models",
  middleware: "middlewares",
  schema: "schemas",
  repository: "repositories",
  viewmodel: "viewmodels",
  view: "views",
  interface: "interfaces",
  class: "classes",
};
export const isCjs = (d: Detection) => d.lang === "js" && d.module === "cjs";
export const moduleKind = (d: Detection): "esm" | "cjs" =>
  isCjs(d) ? "cjs" : "esm";
export function componentPath(
  arch: string,
  type: string,
  name: string,
  sourceRoot: string,
  lang: "ts" | "js",
): string {
  const parts = name.split("/").map(kebab).filter(Boolean),
    stem = parts.at(-1) || "component";
  if (type === "test")
    return join(
      sourceRoot,
      "test",
      ...parts.slice(0, -1),
      `${stem}.test.${lang}`,
    );
  if (type === "spec")
    return join("specs", `${parts.join("-") || stem}.spec.md`);
  if (type === "schema") {
    if (arch === "layered") {
      const schemaStem = stem.replace(/s$/i, "") || stem;
      return join(
        sourceRoot,
        "interfaces/http/routes",
        ...parts.slice(0, -1),
        `${schemaStem}.schema.${lang}`,
      );
    }
    const folder = arch === "sdd" ? "modules" : "schemas";
    return join(sourceRoot, folder, ...parts, `${stem}.schema.${lang}`);
  }
  if (arch === "layered") {
    const layerFolder: Record<string, string> = {
      controller: "interfaces/http/controllers",
      route: "interfaces/http/routes",
      model: "domain/models",
      service: "application/use-cases",
      repository: "infrastructure/repositories",
      viewmodel: "application/viewmodels",
      view: "interfaces/http/views",
      middleware: "interfaces/http/middlewares",
    };
    const suffix = type === "route" ? "routes" : type;
    return join(
      sourceRoot,
      layerFolder[type] || "interfaces/http",
      ...parts.slice(0, -1),
      `${stem}.${suffix}.${lang}`,
    );
  }
  let layerFolder: string;
  if (arch === "sdd") layerFolder = "modules";
  else layerFolder = folders[type] || "components";
  const suffix = type === "route" ? "routes" : type;
  return join(sourceRoot, layerFolder, ...parts, `${stem}.${suffix}.${lang}`);
}
export function safePascal(name: string): string {
  const value = pascal(name);
  return /^\d/.test(value) ? `_${value}` : value;
}
export function safeCamel(name: string): string {
  const value = camel(name);
  return /^\d/.test(value) ? `_${value}` : value;
}
export function sourceFilePath(
  d: Detection,
  name: string,
  type: string,
): string {
  return join(d.root, componentPath(d.arch, type, name, d.sourceRoot, d.lang));
}
export function databasePath(d: Detection, ...parts: string[]): string {
  const infra = d.arch === "layered" || d.orm === "typeorm";
  return join(
    d.root,
    d.sourceRoot,
    ...(infra ? ["infrastructure", "db"] : ["db"]),
    ...parts,
  );
}
export function importPath(from: string, to: string, d: Detection): string {
  const raw = relative(dirname(from), to)
    .split(sep)
    .join("/")
    .replace(/\.(ts|js|mjs)$/, "");
  const spec = raw.startsWith(".") ? raw : `./${raw}`;
  return d.lang === "ts" || d.module === "esm" ? `${spec}.js` : spec;
}
