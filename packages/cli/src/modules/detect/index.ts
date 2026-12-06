import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { resolveEntry } from "../wiring/index.js";
export type Detection = {
  root: string;
  hasPackage: boolean;
  isExpress: boolean;
  lang: "ts" | "js";
  module: "esm" | "cjs";
  arch: string;
  orm: string;
  validation: string;
  pm: "npm" | "pnpm" | "bun";
  sourceRoot: string;
  entry: string;
  db: string;
};
type Json = Record<string, unknown>;
const object = (v: unknown): Json =>
  v && typeof v === "object" ? (v as Json) : {};
function readJson(path: string): Json {
  try {
    let text = readFileSync(path, "utf8");
    if (path.endsWith("tsconfig.json"))
      text = text.replace(/^\s*\/\/.*$/gm, "").replace(/,\s*([}\]])/g, "$1");
    return object(JSON.parse(text));
  } catch (e) {
    throw new Error(
      `Cannot read ${path}: ${e instanceof Error ? e.message : String(e)}`,
    );
  }
}
function entryValue(pkg: Json): string | undefined {
  const exp = object(pkg.exports);
  const dot = exp["."];
  if (typeof dot === "string") return dot;
  const dotObj = object(dot);
  return (
    (typeof dotObj.import === "string"
      ? dotObj.import
      : typeof dotObj.default === "string"
        ? dotObj.default
        : undefined) ||
    (typeof pkg.module === "string"
      ? pkg.module
      : typeof pkg.main === "string"
        ? pkg.main
        : undefined)
  );
}
export function detect(start = process.cwd()): Detection {
  const startDir = resolve(start);
  let dir = startDir,
    pkgPath = "";
  while (true) {
    const p = join(dir, "package.json");
    if (existsSync(p)) {
      pkgPath = p;
      break;
    }
    const up = dirname(dir);
    if (up === dir) break;
    dir = up;
  }
  const hasPackage = Boolean(pkgPath);
  if (!hasPackage) dir = startDir;
  const pkg = pkgPath ? readJson(pkgPath) : {},
    deps = { ...object(pkg.dependencies), ...object(pkg.devDependencies) },
    cfg = existsSync(join(dir, "excli.json"))
      ? readJson(join(dir, "excli.json"))
      : {};
  const ts =
    existsSync(join(dir, "tsconfig.json")) ||
    Boolean(deps.typescript) ||
    (existsSync(join(dir, "src")) &&
      readdirSync(join(dir, "src"), { recursive: true }).some((x) =>
        String(x).endsWith(".ts"),
      ));
  const mod = pkg.type === "module" ? "esm" : "cjs",
    sourceRoot = typeof cfg.sourceRoot === "string" ? cfg.sourceRoot : "src";
  const tsconfig = existsSync(join(dir, "tsconfig.json"))
    ? readJson(join(dir, "tsconfig.json"))
    : {};
  const entry = resolveEntry(
    pkg,
    sourceRoot,
    ts ? "ts" : "js",
    typeof cfg.entry === "string" ? cfg.entry : undefined,
    tsconfig,
  );
  const ua = process.env.npm_config_user_agent || "";
  const pmFromLock = (folder: string): Detection["pm"] | undefined =>
    existsSync(join(folder, "bun.lock")) ||
    existsSync(join(folder, "bun.lockb"))
      ? "bun"
      : existsSync(join(folder, "pnpm-lock.yaml"))
        ? "pnpm"
        : existsSync(join(folder, "package-lock.json")) ||
            existsSync(join(folder, "yarn.lock"))
          ? "npm"
          : undefined;
  const configuredPm =
    cfg.pm === "npm" || cfg.pm === "pnpm" || cfg.pm === "bun"
      ? cfg.pm
      : undefined;
  const pm: Detection["pm"] =
    configuredPm ||
    pmFromLock(startDir) ||
    pmFromLock(dir) ||
    (ua.startsWith("pnpm") ? "pnpm" : ua.startsWith("bun") ? "bun" : "npm");
  return {
    root: dir,
    hasPackage,
    isExpress: Boolean(deps.express),
    lang: ts ? "ts" : "js",
    module: mod,
    arch: String(cfg.arch || "unknown"),
    orm: String(
      cfg.orm ||
        (deps.mongoose
          ? "mongoose"
          : deps.typeorm
            ? "typeorm"
            : deps["drizzle-orm"]
              ? "drizzle"
              : deps.prisma
                ? "prisma"
                : "none"),
    ),
    validation: String(
      cfg.validation ||
        (deps.zod
          ? "zod"
          : deps.valibot
            ? "valibot"
            : deps.joi
              ? "joi"
              : deps["class-validator"]
                ? "class-validator"
                : "none"),
    ),
    pm,
    sourceRoot,
    entry,
    db: String(cfg.db || ""),
  };
}
