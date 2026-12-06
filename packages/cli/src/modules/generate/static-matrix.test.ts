import { expect, test } from "bun:test";
import { spawn } from "node:child_process";
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
} from "node:fs";
import { homedir, tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { detect } from "../detect/index.js";
import { scaffold } from "../scaffold/index.js";
import { generateComponent } from "./index.js";
import {
  cachedNodeModules,
  installCachedNodeModules,
} from "../../../scripts/e2e/dependency-cache.js";

type Arch = "mvc" | "mvvm" | "sdd" | "layered";
type Orm = "none" | "prisma" | "drizzle" | "typeorm" | "mongoose";
type Mode = { label: string; lang: "ts" | "js"; cjs: boolean };
type Stack = { arch: Arch; mode: Mode; orm: Orm; db: string; project: string };

const archs: Arch[] = ["mvc", "mvvm", "sdd", "layered"];
const modes: Mode[] = [
  { label: "ts", lang: "ts", cjs: false },
  { label: "js-esm", lang: "js", cjs: false },
  { label: "js-cjs", lang: "js", cjs: true },
];
const stacks: [Orm, string, Mode[]][] = [
  ["none", "", modes],
  ["prisma", "sqlite", modes],
  ["drizzle", "sqlite", modes],
  ["typeorm", "sqlite", [modes[0]!]],
  ["mongoose", "mongodb", modes],
];
const componentTypes = [
  "controller",
  "service",
  "route",
  "model",
  "middleware",
  "schema",
  "repository",
  "viewmodel",
  "view",
  "spec",
  "interface",
  "class",
  "resource",
  "test",
];
const budgetMs = 5 * 60_000;
const concurrency = 6;

const cacheRoot = join(
  process.env.EXCLI_E2E_CACHE_DIR ||
    join(homedir(), ".cache", "excli-static-matrix"),
  "dependency-cache",
);

async function mapLimit<T, R>(
  items: T[],
  limit: number,
  work: (item: T) => Promise<R>,
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (next < items.length) {
        const index = next++;
        results[index] = await work(items[index]!);
      }
    }),
  );
  return results;
}

function sourceFiles(root: string): string[] {
  const files: string[] = [];
  const visit = (directory: string): void => {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      if (["node_modules", "dist", "generated"].includes(entry.name)) continue;
      const path = join(directory, entry.name);
      if (entry.isDirectory()) visit(path);
      else if (/\.(?:ts|js)$/.test(entry.name)) files.push(path);
    }
  };
  visit(join(root, "src"));
  return files;
}

const relativeImport =
  /(?:from\s*|import\s*\(\s*|require\(\s*|import\s+)['"](\.{1,2}\/[^'"]+)['"]/g;

function resolvesLocally(from: string, spec: string): boolean {
  const target = resolve(dirname(from), spec);
  const candidates = /\.(?:js|mjs|cjs)$/.test(target)
    ? [target.replace(/\.(?:js|mjs|cjs)$/, ".ts"), target]
    : [
        target,
        `${target}.ts`,
        `${target}.js`,
        join(target, "index.ts"),
        join(target, "index.js"),
      ];
  return candidates.some(
    (candidate) => existsSync(candidate) && statSync(candidate).isFile(),
  );
}

function importedIdentifiers(source: string): string[] {
  const names: string[] = [];
  const addList = (list: string) => {
    for (const raw of list.split(",")) {
      const item = raw.trim().replace(/^type\s+/, "");
      if (!item) continue;
      names.push(
        item
          .split(/\s+as\s+|\s*:\s*/)
          .at(-1)!
          .trim(),
      );
    }
  };
  for (const match of source.matchAll(
    /import\s+(?:type\s+)?\{([^}]*)\}\s*from\s*['"][^'"]+['"]/g,
  ))
    addList(match[1]!);
  for (const match of source.matchAll(
    /(?:const|let|var)\s*\{([^}]*)\}\s*=\s*require\(/g,
  ))
    addList(match[1]!);
  for (const match of source.matchAll(
    /import\s+(?:type\s+)?([A-Za-z_$][\w$]*)\s*(?:,|from\b)/g,
  ))
    names.push(match[1]!);
  for (const match of source.matchAll(
    /import\s+(?:type\s+)?\*\s+as\s+([A-Za-z_$][\w$]*)/g,
  ))
    names.push(match[1]!);
  for (const match of source.matchAll(
    /(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*require\(/g,
  ))
    names.push(match[1]!);
  return names;
}

function run(command: string, args: string[], cwd: string, timeout: number) {
  return new Promise<{ status: number | null; output: string }>((done) => {
    const child = spawn(command, args, { cwd });
    let output = "";
    child.stdout.on("data", (chunk) => (output += chunk));
    child.stderr.on("data", (chunk) => (output += chunk));
    const timer = setTimeout(() => child.kill("SIGKILL"), timeout);
    child.on("close", (status) => {
      clearTimeout(timer);
      done({ status, output });
    });
  });
}

function installDependencies(pm: string, args: string[], cwd: string) {
  return run("npm", args, cwd, 300_000).then((result) => {
    if (result.status !== 0)
      throw new Error(
        `${pm} ${args.join(" ")} failed in ${cwd}\n${result.output}`,
      );
    return result.output;
  });
}

test(
  "AC-generate-13: static matrix generates every component type with resolvable imports, unique identifiers, valid JS syntax, and typechecking TypeScript",
  async () => {
    const started = Date.now();
    const root = mkdtempSync(join(tmpdir(), "excli-static-matrix-"));
    const failures: string[] = [];
    try {
      const stackList: Stack[] = [];
      for (const arch of archs)
        for (const [orm, db, stackModes] of stacks)
          for (const mode of stackModes)
            stackList.push({
              arch,
              mode,
              orm,
              db,
              project: join(root, `${arch}-${mode.label}-${orm}`),
            });

      // Scaffold and generate every component type, without installing.
      await mapLimit(stackList, concurrency, async (stack) => {
        try {
          await scaffold(stack.project, {
            lang: stack.mode.lang,
            arch: stack.arch,
            orm: stack.orm,
            db: stack.db,
            validation: "zod",
            pm: "npm",
            agents: ["none"],
            cjs: stack.mode.cjs,
            force: false,
            dryRun: false,
            install: false,
            git: false,
          } as Parameters<typeof scaffold>[1]);
          const detection = detect(stack.project);
          for (const type of componentTypes) {
            if (type === "interface" && stack.mode.lang === "js") continue;
            await generateComponent(type, `probe-${type}`, detection, {
              force: false,
              dryRun: false,
              flat: false,
              noBarrel: false,
              noExport: false,
            });
          }
        } catch (error) {
          failures.push(
            `${stack.arch}/${stack.mode.label}/${stack.orm}: generation failed: ${error instanceof Error ? error.message : String(error)}`,
          );
        }
      });

      // Static checks on every edited file.
      for (const stack of stackList) {
        if (!existsSync(stack.project)) continue;
        const label = `${stack.arch}/${stack.mode.label}/${stack.orm}`;
        for (const file of sourceFiles(stack.project)) {
          const source = readFileSync(file, "utf8");
          const relativePath = file.slice(stack.project.length + 1);
          for (const match of source.matchAll(relativeImport)) {
            // generated/ (Prisma client) exists only after dependency install; tsc checks it.
            if (match[1]!.includes("/generated/")) continue;
            if (!resolvesLocally(file, match[1]!))
              failures.push(
                `${label}: ${relativePath} imports unresolved ${match[1]}`,
              );
          }
          const names = importedIdentifiers(source);
          const duplicates = names.filter(
            (name, index) => names.indexOf(name) !== index,
          );
          if (duplicates.length)
            failures.push(
              `${label}: ${relativePath} imports ${[...new Set(duplicates)].join(", ")} more than once`,
            );
        }
      }

      // Node syntax check for JavaScript output, in parallel.
      const jsFiles = stackList
        .filter(
          (stack) => stack.mode.lang === "js" && existsSync(stack.project),
        )
        .flatMap((stack) =>
          sourceFiles(stack.project)
            .filter((file) => file.endsWith(".js"))
            .map((file) => ({
              file,
              label: `${stack.arch}/${stack.mode.label}/${stack.orm}`,
            })),
        );
      await mapLimit(jsFiles, 16, async ({ file, label }) => {
        const result = await run("node", ["--check", file], root, 60_000);
        if (result.status !== 0)
          failures.push(
            `${label}: node --check failed for ${file.slice(root.length + 1)}\n${result.output.trim()}`,
          );
      });

      // Shared dependency cache per ORM, then tsc once per TypeScript scaffold.
      const tsStacks = stackList.filter(
        (stack) => stack.mode.lang === "ts" && existsSync(stack.project),
      );
      const cacheByOrm = new Map<Orm, string>();
      for (const orm of [
        "none",
        "prisma",
        "drizzle",
        "typeorm",
        "mongoose",
      ] as Orm[]) {
        const representative = tsStacks.find((stack) => stack.orm === orm);
        if (!representative) continue;
        cacheByOrm.set(
          orm,
          await cachedNodeModules(representative.project, "npm", {
            cacheRoot,
            install: (pm, args, cwd) => installDependencies(pm, args, cwd),
          }),
        );
      }
      await mapLimit(tsStacks, 4, async (stack) => {
        const label = `${stack.arch}/${stack.mode.label}/${stack.orm}`;
        installCachedNodeModules(stack.project, cacheByOrm.get(stack.orm)!, {
          link: true,
        });
        const result = await run(
          join(stack.project, "node_modules", ".bin", "tsc"),
          ["--noEmit", "-p", stack.project],
          stack.project,
          120_000,
        );
        if (result.status !== 0)
          failures.push(
            `${label}: tsc failed\n${result.output.trim().split("\n").slice(0, 20).join("\n")}`,
          );
      });
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
    const elapsed = Date.now() - started;
    expect(failures).toEqual([]);
    expect(elapsed).toBeLessThan(budgetMs);
  },
  6 * 60_000,
);
