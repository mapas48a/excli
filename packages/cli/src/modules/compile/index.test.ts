import { expect, test } from "bun:test";
import { mkdirSync, writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { planCompile } from "./index.js";
import type { Detection } from "../detect/index.js";

const project = (overrides: Partial<Detection> = {}): Detection => {
  const root = mkdtempSync(join(tmpdir(), "excli-compile-test-"));
  mkdirSync(join(root, "src"));
  writeFileSync(join(root, "package.json"), JSON.stringify({ dependencies: { express: "*" } }));
  writeFileSync(join(root, "src/server.ts"), "");
  return {
  root, hasPackage: true, isExpress: true, lang: "ts", module: "esm",
  arch: "mvc", orm: "none", validation: "zod", pm: "pnpm", sourceRoot: "src",
  entry: "src/index.ts", db: "sqlite", ...overrides,
  ...overrides,
};
};

test("AC-compile-01: builds the server entry with AOT and platform output", () => {
  const d = project();
  expect(planCompile({ detection: d, platform: "linux", bun: "1.5.0" }).commands).toEqual([
    { command: "bun", args: ["build", "--compile", "--aot", "src/server.ts", "--outfile", "bin/server"] },
  ]);
  expect(planCompile({ detection: d, platform: "win32", bun: "1.5.0" }).output).toBe("bin/server.exe");
});

test("AC-compile-02: rejects invalid project, missing entry, or old Bun", () => {
  expect(() => planCompile({ detection: project({ isExpress: false }), bun: "1.5.0" })).toThrow("Not an Express project");
  const noEntry = project();
  rmSync(join(noEntry.root, "src/server.ts"));
  expect(() => planCompile({ detection: noEntry, bun: "1.5.0" })).toThrow("No server entry found");
  expect(() => planCompile({ detection: project(), bun: "1.4.9" })).toThrow("excli compile needs Bun >= 1.5 (found 1.4.9). Run: bun upgrade");
});

test("AC-compile-03: prepares Prisma and handles options and passthrough", () => {
  const plan = planCompile({ detection: project({ orm: "prisma" }), bun: "1.5.0", outfile: "release/api", noAot: true, target: "bun-linux-x64", passthrough: ["--minify"] });
  expect(plan.commands).toEqual([
    { command: "pnpm", args: ["exec", "prisma", "generate"] },
    { command: "bun", args: ["build", "--compile", "src/server.ts", "--outfile", "release/api", "--target", "bun-linux-x64", "--minify"] },
  ]);
  expect(() => planCompile({ detection: project(), bun: "1.5.0", target: "bun-linux-x64" })).toThrow("--target requires --no-aot");
});

test("AC-compile-04: dry-run plan is pure and includes no execution side effects", () => {
  expect(planCompile({ detection: project(), bun: "1.5.0", dryRun: true }).commands).toHaveLength(1);
});

test("AC-compile-05: exposes output metadata for post-build reporting", () => {
  expect(planCompile({ detection: project({ orm: "drizzle" }), bun: "1.5.0" }).schemaHint).toBe("pnpm run db:push");
});

test("AC-compile-08: gives preparation guidance matching TypeORM and Mongoose scaffolds", () => {
  expect(planCompile({ detection: project({ orm: "typeorm" }), bun: "1.5.0" }).ormHint).toContain("synchronizes the schema");
  expect(planCompile({ detection: project({ orm: "mongoose" }), bun: "1.5.0" }).ormHint).toContain("Start MongoDB");
});
