import { createHash } from "node:crypto";
import {
  cpSync,
  mkdirSync,
  readFileSync,
  rmSync,
  statSync,
  symlinkSync,
} from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import type { PackageManager } from "./matrix.js";

export type InstallFn = (
  pm: PackageManager,
  args: string[],
  cwd: string,
) => Promise<string>;

export type DependencyCacheOptions = {
  cacheRoot: string;
  install: InstallFn;
  memo?: Map<string, Promise<string>>;
  production?: boolean;
};

export function exists(path: string): boolean {
  try {
    statSync(path);
    return true;
  } catch {
    return false;
  }
}

export function packageHash(
  project: string,
  pm: PackageManager,
  production = false,
): string {
  const pkg = JSON.parse(
    readFileSync(join(project, "package.json"), "utf8"),
  ) as Record<string, unknown>;
  const input = JSON.stringify({
    dependencies: pkg.dependencies,
    devDependencies: production ? undefined : pkg.devDependencies,
    pm,
    lockfile:
      pm === "pnpm"
        ? readFileSync(join(project, "pnpm-workspace.yaml"), "utf8")
        : "default",
    production,
  });
  return createHash("sha256").update(input).digest("hex");
}

export function cachedPackagesAreComplete(
  project: string,
  cache: string,
): boolean {
  const pkg = JSON.parse(
    readFileSync(join(project, "package.json"), "utf8"),
  ) as {
    dependencies?: Record<string, string>;
    devDependencies?: Record<string, string>;
  };
  const required = [
    ...Object.keys(pkg.dependencies || {}),
    ...Object.keys(pkg.devDependencies || {}),
  ];
  if (
    !required.every((name) =>
      exists(join(cache, "node_modules", ...name.split("/"), "package.json")),
    )
  )
    return false;
  const schemaFile = join(project, "prisma/schema.prisma");
  if (exists(schemaFile)) {
    const schema = readFileSync(schemaFile, "utf8");
    if (
      schema.includes('output = "../src/generated/prisma"') &&
      !exists(join(cache, "src/generated/prisma/client.ts"))
    )
      return false;
  }
  return true;
}

/**
 * Installs the project's dependencies once into a content-addressed cache
 * directory (keyed by dependency set and package manager) and returns it.
 * Shared by the e2e runner and the static generator matrix test.
 */
export async function cachedNodeModules(
  project: string,
  pm: PackageManager,
  options: DependencyCacheOptions,
): Promise<string> {
  const production = options.production ?? false;
  const key = packageHash(project, pm, production);
  const memo = options.memo;
  const prior = memo?.get(key);
  if (prior) return prior;
  const preparing = (async () => {
    const cache = join(options.cacheRoot, key);
    mkdirSync(cache, { recursive: true });
    if (cachedPackagesAreComplete(project, cache)) return cache;
    rmSync(join(cache, "node_modules"), { recursive: true, force: true });
    cpSync(join(project, "package.json"), join(cache, "package.json"));
    const workspace = join(project, "pnpm-workspace.yaml");
    if (exists(workspace))
      cpSync(workspace, join(cache, "pnpm-workspace.yaml"));
    const prismaFolder = join(project, "prisma");
    if (exists(prismaFolder))
      cpSync(prismaFolder, join(cache, "prisma"), { recursive: true });
    const prismaConfig = join(project, "prisma.config.ts");
    if (exists(prismaConfig))
      cpSync(prismaConfig, join(cache, "prisma.config.ts"));
    const args =
      pm === "npm"
        ? production
          ? ["install", "--omit=dev", "--no-audit", "--no-fund"]
          : ["install", "--no-audit", "--no-fund"]
        : pm === "pnpm"
          ? production
            ? ["install", "--prod", "--no-frozen-lockfile"]
            : ["install", "--no-frozen-lockfile"]
          : production
            ? ["install", "--production"]
            : ["install"];
    await options.install(pm, args, cache);
    return cache;
  })();
  memo?.set(key, preparing);
  return preparing;
}

/**
 * Makes a cached node_modules (and generated Prisma client) available to a project.
 * Hard links by default (run.ts); `link` symlinks instead, for read-only typechecks
 * where the cache lives on another filesystem.
 */
export function installCachedNodeModules(
  project: string,
  cache: string,
  options: { link?: boolean } = {},
): void {
  const source = join(cache, "node_modules");
  const target = join(project, "node_modules");
  rmSync(target, { recursive: true, force: true });
  mkdirSync(project, { recursive: true });
  if (options.link) symlinkSync(source, target, "dir");
  else {
    const child = spawnSync("cp", ["-al", source, target], {
      cwd: project,
      encoding: "utf8",
    });
    if (child.status !== 0)
      throw new Error(`cp -al ${source} ${target} failed\n${child.stderr}`);
  }
  const generated = join(cache, "src/generated/prisma");
  if (exists(generated))
    cpSync(generated, join(project, "src/generated/prisma"), {
      recursive: true,
    });
}
