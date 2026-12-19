import { agentFiles } from "../agents/index.js";
import { versions } from "../catalog/index.js";
import { buildOrmLayerFiles, type ScaffoldOptions } from "../scaffold/index.js";
export type AddKind = "orm" | "validation" | "agents";
export type AddPlan = {
  config: Record<string, unknown>;
  manifest: {
    dependencies: Record<string, string>;
    devDependencies: Record<string, string>;
    [key: string]: unknown;
  };
  files: Map<string, string>;
};
const values: Record<AddKind, string[]> = {
  orm: ["none", "prisma", "drizzle", "typeorm", "mongoose"],
  validation: ["none", "zod", "valibot", "joi", "class-validator"],
  agents: ["agents-md", "claude", "cursor", "copilot", "none"],
};
function packageVersion(name: string): string {
  const item = Object.entries(versions).find(([key]) => key === name);
  if (!item) throw new Error(`No version is configured for ${name}`);
  return item[1];
}
export function configAfterAdd(
  config: Record<string, unknown>,
  kind: string,
  value: string,
): Record<string, unknown> {
  if (!Object.hasOwn(values, kind))
    throw new Error(`Unsupported layer type: ${kind}`);
  if (kind === "agents") {
    const current = String(config.agents || "")
        .split(",")
        .map((x) => x.trim())
        .filter((x) => x && x !== "none"),
      next = value
        .split(",")
        .map((x) => x.trim())
        .filter((x) => x && x !== "none");
    return {
      ...config,
      agents:
        value === "none"
          ? "none"
          : [...new Set([...current, ...next])].join(","),
    };
  }
  return { ...config, [kind]: value };
}
function validationFile(lib: string, lang: string, cjs: boolean): string {
  const ext = lang === "ts" ? "ts" : "js";
  if (lib === "zod")
    return cjs
      ? `const {z}=require('zod');module.exports={userSchema:z.object({name:z.string()})};\n`
      : `import {z} from 'zod';export const userSchema=z.object({name:z.string()});\n`;
  if (lib === "valibot")
    return cjs
      ? `const v=require('valibot');module.exports={userSchema:v.object({name:v.string()})};\n`
      : `import * as v from 'valibot';export const userSchema=v.object({name:v.string()});\n`;
  if (lib === "joi")
    return cjs
      ? `const Joi=require('joi');module.exports={userSchema:Joi.object({name:Joi.string().required()})};\n`
      : `import Joi from 'joi';export const userSchema=Joi.object({name:Joi.string().required()});\n`;
  return `export const userSchema={};\n`;
}
export function planAdd(input: {
  config: Record<string, unknown>;
  manifest: Record<string, unknown>;
  kind: AddKind;
  value: string;
  module?: "esm" | "cjs";
  force?: boolean;
  folderMap?: string;
}): AddPlan {
  const { kind, value } = input;
  const selected = kind === "agents" ? value.split(",") : [value];
  if (
    kind === "agents"
      ? !selected.length ||
        selected.some((x) => !values.agents.includes(x)) ||
        (selected.includes("none") && selected.length > 1)
      : !values[kind].includes(value)
  )
    throw new Error(`Unknown ${kind}: ${value}`);
  const configuredOrm = String(input.config.orm || "none");
  if (kind === "orm" && configuredOrm !== "none" && configuredOrm !== value)
    throw new Error(
      `ORM already configured: ${configuredOrm}; scaffold a new project or remove it first`,
    );
  if (kind === "orm" && !input.force)
    throw new Error(
      `Adding an ORM rewrites the example repository and server wiring; rerun with --force to apply the full ${value} layer.`,
    );
  const config = configAfterAdd(input.config, kind, value);
  const lang = String(config.lang || "ts"),
    previousDb = String(config.db || ""),
    defaults: Record<string, string> = {
      prisma: "sqlite",
      drizzle: "sqlite",
      typeorm: "sqlite",
      mongoose: "mongodb",
    };
  const db =
    kind === "orm" && value !== "none"
      ? previousDb || defaults[value] || ""
      : previousDb;
  if (kind === "orm" && value === "typeorm" && lang === "js")
    throw new Error("typeorm requires TypeScript");
  if (kind === "validation" && value === "class-validator" && lang === "js")
    throw new Error("class-validator requires TypeScript");
  if (kind === "orm" && value !== "none") {
    const allowed: Record<string, string[]> = {
      prisma: ["postgres", "mysql", "sqlite", "mongodb"],
      drizzle: ["postgres", "mysql", "sqlite"],
      typeorm: ["postgres", "mysql", "sqlite"],
      mongoose: ["mongodb"],
    };
    if (!allowed[value]?.includes(db))
      throw new Error(`${value} does not support database ${db}`);
  }
  const finalConfig =
    kind === "orm" && value !== "none" ? { ...config, db } : config;
  const manifest = {
    ...input.manifest,
    dependencies: {
      ...((input.manifest.dependencies || {}) as Record<string, string>),
    },
    devDependencies: {
      ...((input.manifest.devDependencies || {}) as Record<string, string>),
    },
  } as AddPlan["manifest"];
  const deps = manifest.dependencies,
    dev = manifest.devDependencies,
    files = new Map<string, string>(),
    arch = String(config.arch || "mvc"),
    orm = String(finalConfig.orm || "none"),
    validation = String(finalConfig.validation || "none");
  if (kind === "validation" && value !== "none") {
    deps[value] = packageVersion(value);
    files.set(
      `src/schemas/user.schema.${lang === "ts" ? "ts" : "js"}`,
      validationFile(value, lang, input.module === "cjs"),
    );
  }
  if (kind === "orm" && value !== "none") {
    const options: ScaffoldOptions = {
      lang: lang as ScaffoldOptions["lang"],
      arch: String(config.arch || "mvc") as ScaffoldOptions["arch"],
      orm: value as ScaffoldOptions["orm"],
      db,
      validation: String(
        config.validation || "none",
      ) as ScaffoldOptions["validation"],
      pm: "npm",
      agents: ["none"],
      cjs: input.module === "cjs",
      force: true,
      dryRun: false,
      install: false,
      git: false,
    };
    const generated = buildOrmLayerFiles(options),
      newPackage = JSON.parse(generated.get("package.json") || "{}") as Record<
        string,
        Record<string, string>
      >;
    Object.assign(deps, newPackage.dependencies || {});
    Object.assign(dev, newPackage.devDependencies || {});
    const scripts = {
      ...((manifest.scripts || {}) as Record<string, string>),
      ...(newPackage.scripts || {}),
    };
    manifest.scripts = scripts;
    generated.delete("package.json");
    for (const [path, content] of generated) files.set(path, content);
    files.set("excli.json", JSON.stringify({ ...config, db }, null, 2) + "\n");
  }
  if (kind === "validation" && value === "class-validator") {
    deps["class-transformer"] = packageVersion("class-transformer");
    deps["reflect-metadata"] = packageVersion("reflect-metadata");
  }
  if (kind === "agents")
    for (const [path, content] of agentFiles(
      selected,
      arch,
      lang,
      orm,
      validation,
      "npm",
      input.folderMap,
      input.config.compile === true
        ? String(input.config.pm || "npm")
        : undefined,
    ))
      files.set(path, content);
  return { config: finalConfig, manifest, files };
}
