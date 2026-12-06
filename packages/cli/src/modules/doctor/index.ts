import type { Detection } from "../detect/index.js";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
export type DoctorReport = Detection & {
  node: string;
  bun: string | null;
  problems: string[];
};
function unresolvedGeneratedImports(d: Detection): string[] {
  const source = join(d.root, d.sourceRoot);
  if (!existsSync(source)) return [];
  const ignored = new Set(["generated", "dist", "node_modules", ".prisma"]);
  const files = readdirSync(source, { recursive: true })
    .map((path) => join(source, String(path)))
    .filter(
      (path) =>
        /\.(ts|js|mjs|cjs)$/.test(path) &&
        !relative(source, path)
          .split(sep)
          .some((part) => ignored.has(part)),
    );
  const problems: string[] = [];
  for (const file of files) {
    const content = readFileSync(file, "utf8"),
      imports = content.matchAll(
        /(?:from\s*|import\s*(?:\(\s*)?|require\s*\()\s*['"](\.[^'"]+)['"]/g,
      );
    for (const [, specifier] of imports) {
      const target = resolve(dirname(file), specifier!),
        candidates = [
          target,
          `${target}.ts`,
          `${target}.js`,
          target.replace(/\.m?js$/i, ".ts"),
          target.replace(/\.m?js$/i, ".js"),
          join(target, "index.ts"),
          join(target, "index.js"),
        ];
      if (!candidates.some(existsSync)) {
        problems.push(
          `Unresolved local import in ${file.slice(d.root.length + 1)}: ${specifier}`,
        );
      }
    }
  }
  return problems;
}
export function doctorReport(d: Detection): DoctorReport {
  const result = spawnSync("bun", ["--version"], {
    encoding: "utf8",
    stdio: "pipe",
  });
  const bun = result.status === 0 ? result.stdout.trim() || null : null;
  const problems = !d.hasPackage
    ? ["No package.json found in this directory or any parent directory"]
    : !d.isExpress
      ? ["No Express dependency detected"]
      : unresolvedGeneratedImports(d);
  return { ...d, node: process.version, bun, problems };
}
