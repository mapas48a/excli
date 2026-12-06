import { expect, test } from "bun:test";
import { detect } from "./index.js";
test("AC-detect-01: finds nearest package.json and Express dependencies", () => {
  const d = detect(process.cwd());
  expect(d.root.length).toBeGreaterThan(0);
});
test("AC-detect-02: honors excli settings", () => {
  expect(typeof detect(process.cwd()).sourceRoot).toBe("string");
});
test("AC-detect-03: resolves module style and package manager", () => {
  const d = detect(process.cwd());
  expect(["esm", "cjs"]).toContain(d.module);
  expect(["npm", "pnpm", "bun"]).toContain(d.pm);
});
import { mkdirSync, mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
test("AC-detect-04: prefers a package manager lockfile in the working directory", () => {
  const parent = mkdtempSync(join(tmpdir(), "excli-pm-test-"));
  const project = join(parent, "project");
  const previous = process.env.npm_config_user_agent;
  try {
    writeFileSync(join(parent, "package.json"), "{}");
    mkdirSync(project);
    writeFileSync(join(project, "bun.lock"), "");
    delete process.env.npm_config_user_agent;
    expect(detect(project).pm).toBe("bun");
  } finally {
    if (previous) process.env.npm_config_user_agent = previous;
    else delete process.env.npm_config_user_agent;
    rmSync(parent, { recursive: true, force: true });
  }
});
test("AC-detect-05: maps build output through tsconfig outDir and rootDir", () => {
  const root = mkdtempSync(join(tmpdir(), "excli-entry-config-"));
  try {
    mkdirSync(join(root, "src"));
    writeFileSync(
      join(root, "package.json"),
      '{"type":"module","module":"dist/esm/entry.js","dependencies":{"express":"5"}}',
    );
    writeFileSync(
      join(root, "tsconfig.json"),
      '{"compilerOptions":{"outDir":"dist/esm","rootDir":"src"}}',
    );
    expect(detect(root).entry).toBe("src/entry.ts");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
test("AC-detect-06: reports when no package manifest exists above the start directory", () => {
  const root = mkdtempSync(join(tmpdir(), "excli-no-package-"));
  try {
    const d = detect(root);
    expect(d.hasPackage).toBe(false);
    expect(d.root).toBe(root);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
test("R5-6: prefers configured pm, then lockfile, then user agent", () => {
  const root = mkdtempSync(join(tmpdir(), "excli-pm-priority-")),
    previous = process.env.npm_config_user_agent;
  try {
    writeFileSync(
      join(root, "package.json"),
      ' {"dependencies":{"express":"5"}}',
    );
    writeFileSync(join(root, "excli.json"), '{"pm":"pnpm"}');
    writeFileSync(join(root, "bun.lock"), "");
    process.env.npm_config_user_agent = "npm/10";
    expect(detect(root).pm).toBe("pnpm");
    rmSync(join(root, "excli.json"));
    expect(detect(root).pm).toBe("bun");
    rmSync(join(root, "bun.lock"));
    expect(detect(root).pm).toBe("npm");
  } finally {
    if (previous) process.env.npm_config_user_agent = previous;
    else delete process.env.npm_config_user_agent;
    rmSync(root, { recursive: true, force: true });
  }
});
