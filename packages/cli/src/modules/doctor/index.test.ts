import { expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { doctorReport } from "./index.js";
test("AC-doctor-01: reports stack and runtime details", () => {
  const r = doctorReport({
    root: ".",
    isExpress: false,
    lang: "js",
    module: "cjs",
    arch: "mvc",
    orm: "none",
    validation: "none",
    pm: "npm",
    sourceRoot: "src",
    entry: "src/index.js",
    db: "",
  });
  expect(r.problems.length).toBeGreaterThan(0);
});
test("AC-doctor-R3-3: flags unresolved local source imports", () => {
  const root = mkdtempSync(join(tmpdir(), "excli-doctor-import-"));
  try {
    mkdirSync(join(root, "src"), { recursive: true });
    writeFileSync(join(root, "src/app.ts"), "import './missing.js';\n");
    const report = doctorReport({
      root,
      hasPackage: true,
      isExpress: true,
      lang: "ts",
      module: "esm",
      arch: "mvc",
      orm: "none",
      validation: "none",
      pm: "npm",
      sourceRoot: "src",
      entry: "src/index.ts",
      db: "",
    });
    expect(
      report.problems.some((problem) =>
        problem.includes("Unresolved local import"),
      ),
    ).toBe(true);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
test("R6-3: ignores generated and build directories when checking imports", () => {
  const root = mkdtempSync(join(tmpdir(), "excli-doctor-generated-"));
  try {
    mkdirSync(join(root, "src/generated/prisma/internal"), { recursive: true });
    mkdirSync(join(root, "dist"), { recursive: true });
    mkdirSync(join(root, "node_modules/.prisma/client"), { recursive: true });
    writeFileSync(
      join(root, "src/generated/prisma/internal/client.ts"),
      "import './missing.js';\n",
    );
    writeFileSync(join(root, "dist/app.js"), "require('./missing.js');\n");
    writeFileSync(
      join(root, "node_modules/.prisma/client/index.js"),
      "require('./missing.js');\n",
    );
    const report = doctorReport({
      root,
      hasPackage: true,
      isExpress: true,
      lang: "ts",
      module: "esm",
      arch: "mvc",
      orm: "prisma",
      validation: "none",
      pm: "npm",
      sourceRoot: "src",
      entry: "src/index.ts",
      db: "sqlite",
    });
    expect(report.problems).toEqual([]);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
