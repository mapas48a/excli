import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { versions } from "./versions.js";
import { generatedTemplates } from "./templates.generated.js";
export { versions };
export { defineTemplate } from "./template.js";
export type TemplateSelection = {
  lang: "ts" | "js";
  arch: "mvc" | "mvvm" | "sdd" | "layered";
  orm: "none" | "prisma" | "drizzle" | "typeorm" | "mongoose";
  validation: "none" | "zod" | "valibot" | "joi" | "class-validator";
  db?: "postgres" | "mysql" | "sqlite" | "mongodb";
};
export type Template = {
  id: string;
  name: string;
  description: string;
  tags: string[];
  selection: TemplateSelection;
};
export const catalog = {
  templates: generatedTemplates,
  presets: generatedTemplates.map((x) => x.id),
  versions,
  layers: {
    lang: ["ts", "js"],
    arch: ["mvc", "mvvm", "sdd", "layered"],
    orm: ["none", "prisma", "drizzle", "typeorm", "mongoose"],
    validation: ["none", "zod", "valibot", "joi", "class-validator"],
  },
} as const;
const here = dirname(fileURLToPath(import.meta.url));
const templateRoot =
  [join(here, "../../../templates"), join(here, "../templates")].find(
    existsSync,
  ) || join(here, "../templates");
const layersRoot =
  [join(here, "../../../layers"), join(here, "../layers")].find(existsSync) ||
  join(here, "../layers");
export function validateTemplate(value: Template, folder = value.id): void {
  if (!value || value.id !== folder)
    throw new Error(`Template id must match folder: ${folder}`);
  if (!value.name?.trim()) throw new Error(`Template ${folder} needs a name`);
  if (!value.description?.trim() || value.description.length >= 200)
    throw new Error(
      `Template ${folder} needs a description under 200 characters`,
    );
  if (
    !Array.isArray(value.tags) ||
    !value.tags.every((x) => typeof x === "string")
  )
    throw new Error(`Template ${folder} needs string tags`);
  const s = value.selection;
  if (!s) throw new Error(`Template ${folder} needs a selection`);
  if (
    !catalog.layers.lang.includes(s.lang) ||
    !catalog.layers.arch.includes(s.arch) ||
    !catalog.layers.orm.includes(s.orm) ||
    !catalog.layers.validation.includes(s.validation)
  )
    throw new Error(`Template ${folder} has an unsupported selection`);
  if (s.orm === "typeorm" && s.lang === "js")
    throw new Error("typeorm requires TypeScript");
  if (s.validation === "class-validator" && s.lang === "js")
    throw new Error("class-validator requires TypeScript");
  if (s.orm === "mongoose" && s.db !== "mongodb")
    throw new Error("mongoose requires mongodb");
  if (s.orm === "drizzle" && s.db === "mongodb")
    throw new Error("drizzle does not support mongodb");
}
export async function discoverTemplates(
  root = templateRoot,
): Promise<Template[]> {
  const found: Template[] = [];
  for (const entry of readdirSync(root, { withFileTypes: true })
    .filter((x) => x.isDirectory() && !x.name.startsWith("_"))
    .sort((a, b) => a.name.localeCompare(b.name))) {
    const index = join(root, entry.name, "index.ts");
    if (!existsSync(index)) continue;
    const module = (await import(
      `${pathToFileURL(index).href}?discover=${Date.now()}`
    )) as { default: Template };
    validateTemplate(module.default, entry.name);
    found.push(module.default);
  }
  return found;
}
export function layerPath(id: string): string {
  const [category, name] = id.includes("-") ? id.split(/-(.+)/, 2) : [id, ""];
  if (!["base", "agents"].includes(category))
    return join(layersRoot, category, name);
  return join(layersRoot, category);
}
export function resolvePreset(id: string): string[] | undefined {
  const preset = catalog.templates.find((x) => x.id === id);
  if (!preset) return;
  const s = preset.selection,
    ids = [
      "base",
      `lang-${s.lang}`,
      `arch-${s.arch}`,
      `orm-${s.orm}`,
      `validation-${s.validation}`,
    ];
  return ids.every((x) => existsSync(layerPath(x))) ? ids : undefined;
}
export function listLayers(): typeof catalog.layers {
  return catalog.layers;
}
export function loadLayer(
  id: string,
  vars: Record<string, string> = {},
): Map<string, string> {
  const dir = layerPath(id);
  if (!existsSync(dir)) throw new Error(`Unknown layer: ${id}`);
  const out = new Map<string, string>();
  for (const entry of readdirSync(dir, { recursive: true })) {
    const rel = String(entry);
    if (!rel.endsWith(".tmpl")) continue;
    const body = readFileSync(join(dir, rel), "utf8").replace(
      /\{\{(\w+)\}\}/g,
      (_, k: string) => vars[k] || "",
    );
    out.set(rel.slice(0, -5), body);
  }
  return out;
}
export function templateFiles(
  id: string,
  vars: Record<string, string> = {},
): Map<string, string> {
  const dir = join(templateRoot, id, "files");
  const out = new Map<string, string>();
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir, { recursive: true })) {
    const rel = String(entry),
      path = join(dir, rel);
    if (!existsSync(path)) continue;
    out.set(
      rel,
      readFileSync(path, "utf8").replace(
        /\{\{(\w+)\}\}/g,
        (_, k: string) => vars[k] || "",
      ),
    );
  }
  return out;
}
