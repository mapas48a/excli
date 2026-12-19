import { expect, test } from "bun:test";
import { packageNameFor, validateCombo } from "./index.js";
test("AC-scaffold-01: rejects incompatible language and ORM combinations", () => {
  expect(validateCombo("js", "mvc", "typeorm", "postgres", "zod")).toBeTruthy();
  expect(validateCombo("ts", "mvc", "prisma", "sqlite", "zod", true)).toContain(
    "CommonJS",
  );
});
test("AC-scaffold-02: supports every architecture and language", () => {
  for (const a of ["mvc", "mvvm", "sdd", "layered"])
    for (const l of ["ts", "js"])
      expect(validateCombo(l, a, "none", "", "none")).toBeUndefined();
});
test("AC-scaffold-03: selects compatible database defaults", () => {
  expect(
    validateCombo("ts", "mvc", "mongoose", "mongodb", "none"),
  ).toBeUndefined();
});
test("AC-scaffold-05: normalizes npm names and preserves valid scopes", () => {
  expect(packageNameFor("ünï", "/tmp/üni")).toBe("uni");
  expect(packageNameFor(".hidden", "/tmp/.hidden")).toBe("hidden");
  expect(packageNameFor("@scope/pkg", "/tmp/pkg")).toBe("@scope/pkg");
});
import { mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { scaffold } from "./index.js";
test("scaffold records selected default database instead of an empty value", async () => {
  const root = mkdtempSync(join(tmpdir(), "excli-db-test-"));
  try {
    await scaffold(join(root, "project"), {
      lang: "ts",
      arch: "mvc",
      orm: "prisma",
      db: "sqlite",
      validation: "none",
      pm: "npm",
      agents: ["none"],
      cjs: false,
      force: false,
      dryRun: false,
      install: false,
      git: false,
    });
    expect(
      JSON.parse(readFileSync(join(root, "project/excli.json"), "utf8")).db,
    ).toBe("sqlite");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
test("R5-1: every scaffold server loads dotenv before reading process.env", async () => {
  const root = mkdtempSync(join(tmpdir(), "excli-dotenv-"));
  try {
    for (const arch of ["mvc", "mvvm", "sdd", "layered"] as const)
      for (const [lang, cjs] of [
        ["ts", false],
        ["js", false],
        ["js", true],
      ] as const) {
        const project = join(root, `${arch}-${lang}-${cjs}`);
        await scaffold(project, {
          lang,
          arch,
          orm: "mongoose",
          db: "mongodb",
          validation: "none",
          pm: "npm",
          agents: ["none"],
          cjs,
          force: false,
          dryRun: false,
          install: false,
          git: false,
        });
        const source = readFileSync(
            join(project, `src/server.${lang}`),
            "utf8",
          ),
          dotenv =
            lang === "js" && cjs
              ? "require('dotenv/config')"
              : "import 'dotenv/config'";
        expect(
          source.trimStart().startsWith(dotenv),
          `${arch}/${lang}/${cjs}`,
        ).toBe(true);
        expect(source.indexOf(dotenv)).toBeLessThan(
          source.indexOf("process.env"),
        );
      }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
test("R5-6: scaffold records selected package manager", async () => {
  const root = mkdtempSync(join(tmpdir(), "excli-pm-config-"));
  try {
    for (const pm of ["npm", "pnpm", "bun"] as const) {
      const project = join(root, pm);
      await scaffold(project, {
        lang: "ts",
        arch: "mvc",
        orm: "none",
        db: "",
        validation: "none",
        pm,
        agents: ["none"],
        cjs: false,
        force: false,
        dryRun: false,
        install: false,
        git: false,
      });
      expect(
        JSON.parse(readFileSync(join(project, "excli.json"), "utf8")).pm,
      ).toBe(pm);
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
test("AC-scaffold-04: TypeORM includes its runtime metadata dependency and configured database service", async () => {
  const root = mkdtempSync(join(tmpdir(), "excli-typeorm-test-"));
  try {
    await scaffold(join(root, "project"), {
      lang: "ts",
      arch: "layered",
      orm: "typeorm",
      db: "mysql",
      validation: "none",
      pm: "npm",
      agents: ["none"],
      cjs: false,
      force: false,
      dryRun: false,
      install: false,
      git: false,
    });
    const pkg = JSON.parse(
      readFileSync(join(root, "project/package.json"), "utf8"),
    );
    expect(pkg.dependencies["reflect-metadata"]).toBeTruthy();
    const compose = readFileSync(
      join(root, "project/docker-compose.yml"),
      "utf8",
    );
    expect(compose).toContain("MYSQL_DATABASE: excli");
    expect(compose).toContain("3306:3306");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
test("AC-scaffold-07: Postgres test scripts derive and use a separate database", async () => {
  const root = mkdtempSync(join(tmpdir(), "excli-postgres-testdb-"));
  try {
    await scaffold(join(root, "project"), {
      lang: "ts",
      arch: "mvc",
      orm: "prisma",
      db: "postgres",
      validation: "none",
      pm: "npm",
      agents: ["none"],
      cjs: false,
      force: false,
      dryRun: false,
      install: false,
      git: false,
    });
    const project = join(root, "project"),
      prepare = readFileSync(
        join(project, "scripts/prepare-test-db.mjs"),
        "utf8",
      ),
      runner = readFileSync(join(project, "scripts/run-tests.mjs"), "utf8"),
      pkg = JSON.parse(readFileSync(join(project, "package.json"), "utf8"));
    expect(prepare).toContain("_test_");
    expect(prepare).toContain("CREATE DATABASE");
    expect(prepare).toContain("TEST_DATABASE_URL");
    expect(runner).toContain("prepare-test-db.mjs");
    expect(pkg.scripts.test).toContain("scripts/run-tests.mjs");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
test("AC-scaffold-R3-1: production start prepares a fresh Prisma schema", async () => {
  const root = mkdtempSync(join(tmpdir(), "excli-prisma-start-"));
  try {
    await scaffold(join(root, "project"), {
      lang: "ts",
      arch: "mvc",
      orm: "prisma",
      db: "sqlite",
      validation: "zod",
      pm: "npm",
      agents: ["none"],
      cjs: false,
      force: false,
      dryRun: false,
      install: false,
      git: false,
    });
    const pkg = JSON.parse(
      readFileSync(join(root, "project/package.json"), "utf8"),
    );
    expect(pkg.scripts.prestart).toContain("prisma db push");
    expect(pkg.scripts.prestart).toContain("prisma generate");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
test("AC-scaffold-R3-4: generated server logs startup and concise request errors", async () => {
  const root = mkdtempSync(join(tmpdir(), "excli-logging-"));
  try {
    await scaffold(join(root, "project"), {
      lang: "ts",
      arch: "mvc",
      orm: "none",
      db: "",
      validation: "none",
      pm: "npm",
      agents: ["none"],
      cjs: false,
      force: false,
      dryRun: false,
      install: false,
      git: false,
    });
    const server = readFileSync(join(root, "project/src/server.ts"), "utf8"),
      middleware = readFileSync(
        join(root, "project/src/middlewares/error.ts"),
        "utf8",
      );
    expect(server).toContain("Listening on http://localhost");
    expect(middleware).toContain("request.method");
    expect(middleware).toContain("request.path");
    expect(middleware).toMatch(
      /if\s*\(status\s*===\s*500\)\s*console\.error\(error\)/,
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
test("AC-compile-06: generated error middleware maps 4xx status fields to Invalid request", async () => {
  const root = mkdtempSync(join(tmpdir(), "excli-error-status-"));
  try {
    for (const lang of ["ts", "js"] as const) for (const cjs of (lang === "ts" ? [false] : [false, true])) {
      const target = join(root, `${lang}-${cjs}`);
      await scaffold(target, { lang, arch: "mvc", orm: "none", db: "", validation: "none", pm: "npm", agents: ["none"], cjs, force: false, dryRun: false, install: false, git: false });
      const middleware = readFileSync(join(target, `src/middlewares/error.${lang}`), "utf8");
      expect(middleware).toContain("statusCode");
      expect(middleware).toContain("Invalid request");
    }
  } finally { rmSync(root, { recursive: true, force: true }); }
});
test("AC-scaffold-R3-6: layered ORM files live inside the infrastructure layer", async () => {
  const root = mkdtempSync(join(tmpdir(), "excli-layered-"));
  try {
    await scaffold(join(root, "project"), {
      lang: "ts",
      arch: "layered",
      orm: "drizzle",
      db: "sqlite",
      validation: "zod",
      pm: "npm",
      agents: ["none"],
      cjs: false,
      force: false,
      dryRun: false,
      install: false,
      git: false,
    });
    const files = (await import("node:fs"))
      .readdirSync(join(root, "project/src"), { recursive: true })
      .map(String);
    expect(files.some((file) => file.startsWith("infrastructure/db/"))).toBe(
      true,
    );
    expect(files.includes("infrastructure/users.repository.ts")).toBe(false);
    expect(files.includes("domain/user.ts")).toBe(false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
test("AC-scaffold-R3-11: rejects reserved project path segments", async () => {
  const options = {
    lang: "ts" as const,
    arch: "mvc" as const,
    orm: "none" as const,
    db: "",
    validation: "none" as const,
    pm: "npm" as const,
    agents: ["none"],
    cjs: false,
    force: false,
    dryRun: false,
    install: false,
    git: false,
  };
  await expect(scaffold("node_modules", options)).rejects.toThrow(
    "reserved directory",
  );
});
test("AC-scaffold-R3-7: test builds are excluded and GET repository reads do not seed", async () => {
  const root = mkdtempSync(join(tmpdir(), "excli-no-seed-"));
  try {
    await scaffold(join(root, "project"), {
      lang: "ts",
      arch: "mvc",
      orm: "prisma",
      db: "sqlite",
      validation: "none",
      pm: "npm",
      agents: ["none"],
      cjs: false,
      force: false,
      dryRun: false,
      install: false,
      git: false,
    });
    const project = join(root, "project");
    expect(
      JSON.parse(readFileSync(join(project, "tsconfig.json"), "utf8")).exclude,
    ).toContain("src/test/**/*.ts");
    expect(
      readFileSync(join(project, "src/db/users.repository.ts"), "utf8"),
    ).not.toContain("name:'Ada'");
    expect(readFileSync(join(project, ".gitignore"), "utf8")).toContain(
      "src/generated/prisma/",
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
test("AC-scaffold-R3-7: decorator metadata is enabled only for decorator stacks", async () => {
  const root = mkdtempSync(join(tmpdir(), "excli-decorator-config-"));
  try {
    for (const [name, validation, expected] of [
      ["decorators", "class-validator", true],
      ["plain", "zod", false],
    ] as const) {
      await scaffold(join(root, name), {
        lang: "ts",
        arch: "mvc",
        orm: "none",
        db: "",
        validation,
        pm: "npm",
        agents: ["none"],
        cjs: false,
        force: false,
        dryRun: false,
        install: false,
        git: false,
      });
      const config = JSON.parse(
        readFileSync(join(root, name, "tsconfig.json"), "utf8"),
      );
      expect(config.compilerOptions.experimentalDecorators === true).toBe(
        expected,
      );
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
test("AC-scaffold-R3-layered-mongoose: app and tests import the infrastructure connection", async () => {
  const root = mkdtempSync(join(tmpdir(), "excli-layered-mongoose-"));
  try {
    await scaffold(join(root, "project"), {
      lang: "js",
      arch: "layered",
      orm: "mongoose",
      db: "mongodb",
      validation: "none",
      pm: "npm",
      agents: ["none"],
      cjs: false,
      force: false,
      dryRun: false,
      install: false,
      git: false,
    });
    const project = join(root, "project");
    expect(readFileSync(join(project, "src/server.js"), "utf8")).toContain(
      "./infrastructure/db/connection.js",
    );
    expect(
      readFileSync(join(project, "src/test/app.test.js"), "utf8"),
    ).toContain("../infrastructure/db/connection.js");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
import { existsSync } from "node:fs";
test("AC-scaffold-06: removes staged files when dependency installation fails", async () => {
  const root = mkdtempSync(join(tmpdir(), "excli-install-fail-"));
  const project = join(root, "project");
  const options = {
    lang: "ts" as const,
    arch: "mvc" as const,
    orm: "none" as const,
    db: "",
    validation: "none" as const,
    pm: "no-such-excli-pm" as "npm",
    agents: ["none"],
    cjs: false,
    force: false,
    dryRun: false,
    install: true,
    git: false,
  };
  try {
    await expect(
      scaffold(project, options, () => ({ status: 1 })),
    ).rejects.toThrow("install failed");
    expect(existsSync(project)).toBe(false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
test("scaffold rejects project paths that escape the current directory", async () => {
  const options = {
    lang: "ts" as const,
    arch: "mvc" as const,
    orm: "none" as const,
    db: "",
    validation: "none" as const,
    pm: "npm" as const,
    agents: ["none"],
    cjs: false,
    force: false,
    dryRun: false,
    install: false,
    git: false,
  };
  await expect(scaffold("../outside", options)).rejects.toThrow(
    "cannot escape",
  );
});
test("AC-round2-js-prisma: JavaScript Prisma scaffolds JavaScript client and repository files", async () => {
  const root = mkdtempSync(join(tmpdir(), "excli-js-prisma-"));
  try {
    await scaffold(join(root, "project"), {
      lang: "js",
      arch: "mvc",
      orm: "prisma",
      db: "sqlite",
      validation: "zod",
      pm: "npm",
      agents: ["none"],
      cjs: false,
      force: false,
      dryRun: false,
      install: false,
      git: false,
    });
    expect(existsSync(join(root, "project/src/db/client.js"))).toBe(true);
    expect(existsSync(join(root, "project/src/db/client.ts"))).toBe(false);
    expect(existsSync(join(root, "project/src/db/users.repository.js"))).toBe(
      true,
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
test("AC-round2-validation-none: TypeScript and _example template type the parsed user input", async () => {
  const root = mkdtempSync(join(tmpdir(), "excli-validation-none-"));
  try {
    await scaffold(join(root, "project"), {
      lang: "ts",
      arch: "mvc",
      orm: "none",
      db: "",
      validation: "none",
      pm: "npm",
      agents: ["none"],
      cjs: false,
      force: false,
      dryRun: false,
      install: false,
      git: false,
      template: "_example",
    });
    const schema = readFileSync(
      join(root, "project/src/routes/users/user.schema.ts"),
      "utf8",
    );
    expect(schema).toContain("parseUser(input: unknown): { name: string }");
    expect(readFileSync(join(root, "project/WELCOME.md"), "utf8")).toContain(
      "Add optional overlay files",
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
test("AC-round2-generated-width: every generated source line is reviewable", async () => {
  const root = mkdtempSync(join(tmpdir(), "excli-generated-width-"));
  try {
    await scaffold(join(root, "project"), {
      lang: "ts",
      arch: "sdd",
      orm: "none",
      db: "",
      validation: "zod",
      pm: "npm",
      agents: ["none"],
      cjs: false,
      force: false,
      dryRun: false,
      install: false,
      git: false,
    });
    const files = (await import("node:fs")).readdirSync(
      join(root, "project/src"),
      { recursive: true },
    );
    for (const file of files) {
      const path = join(root, "project/src", String(file));
      if ((await import("node:fs")).statSync(path).isFile()) {
        const lines = readFileSync(path, "utf8").split(/\r?\n/);
        expect(
          lines.every((line) => line.length <= 120),
          String(file),
        ).toBe(true);
      }
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
test("AC-R4-1: layered drizzle config follows its architecture-specific schema path in all JS module modes", async () => {
  const root = mkdtempSync(join(tmpdir(), "excli-layered-drizzle-"));
  try {
    for (const [lang, cjs] of [
      ["ts", false],
      ["js", false],
      ["js", true],
    ] as const) {
      const project = join(root, `${lang}-${cjs}`);
      await scaffold(project, {
        lang,
        arch: "layered",
        orm: "drizzle",
        db: "sqlite",
        validation: "zod",
        pm: "npm",
        agents: ["none"],
        cjs,
        force: false,
        dryRun: false,
        install: false,
        git: false,
      });
      const ext = lang === "ts" ? "ts" : "js";
      expect(
        readFileSync(join(project, `drizzle.config.${ext}`), "utf8"),
      ).toContain(`./src/infrastructure/db/schema.${ext}`);
      expect(
        existsSync(join(project, `src/infrastructure/db/schema.${ext}`)),
      ).toBe(true);
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
test("AC-R4-3: layered Prisma TypeScript client resolves its generated client", async () => {
  const root = mkdtempSync(join(tmpdir(), "excli-layered-prisma-"));
  try {
    await scaffold(join(root, "project"), {
      lang: "ts",
      arch: "layered",
      orm: "prisma",
      db: "sqlite",
      validation: "zod",
      pm: "npm",
      agents: ["none"],
      cjs: false,
      force: false,
      dryRun: false,
      install: false,
      git: false,
    });
    expect(
      readFileSync(
        join(root, "project/src/infrastructure/db/client.ts"),
        "utf8",
      ),
    ).toContain("../../generated/prisma/client.js");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
test("AC-R4-2: pnpm allows native builds required by ORM dependencies", async () => {
  const root = mkdtempSync(join(tmpdir(), "excli-pnpm-builds-"));
  try {
    for (const [orm, db] of [
      ["typeorm", "sqlite"],
      ["prisma", "postgres"],
      ["drizzle", "mysql"],
      ["mongoose", "mongodb"],
    ] as const) {
      await scaffold(join(root, orm), {
        lang: "ts",
        arch: "mvc",
        orm,
        db,
        validation: "none",
        pm: "pnpm",
        agents: ["none"],
        cjs: false,
        force: false,
        dryRun: false,
        install: false,
        git: false,
      });
      const pkg = JSON.parse(
          readFileSync(join(root, orm, "package.json"), "utf8"),
        ),
        workspace = readFileSync(
          join(root, orm, "pnpm-workspace.yaml"),
          "utf8",
        );
      expect(workspace).toContain("esbuild");
      if (orm === "typeorm") expect(workspace).toContain("better-sqlite3");
      if (orm === "prisma") {
        expect(workspace).toContain("@prisma/engines");
        expect(workspace).toContain("@prisma/client");
      }
      if (orm === "mongoose")
        expect(workspace).toContain("mongodb-memory-server");
      expect(pkg.pnpm).toBeUndefined();
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
test("AC-R4-4: prisma postgres JS declares pg imported by generated scripts", async () => {
  const root = mkdtempSync(join(tmpdir(), "excli-prisma-pg-"));
  try {
    await scaffold(join(root, "project"), {
      lang: "js",
      arch: "mvc",
      orm: "prisma",
      db: "postgres",
      validation: "none",
      pm: "npm",
      agents: ["none"],
      cjs: false,
      force: false,
      dryRun: false,
      install: false,
      git: false,
    });
    const pkg = JSON.parse(
      readFileSync(join(root, "project/package.json"), "utf8"),
    );
    expect(pkg.dependencies.pg).toBeTruthy();
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
test("Prisma MongoDB uses an isolated test database and MongoDB ObjectId schema", async () => {
  const root = mkdtempSync(join(tmpdir(), "excli-prisma-mongo-"));
  try {
    await scaffold(join(root, "project"), {
      lang: "js",
      arch: "mvc",
      orm: "prisma",
      db: "mongodb",
      validation: "none",
      pm: "npm",
      agents: ["none"],
      cjs: false,
      force: false,
      dryRun: false,
      install: false,
      git: false,
    });
    const project = join(root, "project"),
      prepare = readFileSync(
        join(project, "scripts/prepare-test-db.mjs"),
        "utf8",
      ),
      schema = readFileSync(join(project, "prisma/schema.prisma"), "utf8");
    expect(prepare).toContain("excli_test_");
    expect(prepare).toContain("process.env.TEST_DATABASE_URL");
    expect(schema).toContain('@default(auto()) @map("_id") @db.ObjectId');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
test("AC-R4-agent-map: AGENTS.md folder map exactly matches directories present at scaffold time", async () => {
  const root = mkdtempSync(join(tmpdir(), "excli-agent-map-")),
    project = join(root, "project");
  try {
    await scaffold(project, {
      lang: "ts",
      arch: "mvc",
      orm: "none",
      db: "",
      validation: "zod",
      pm: "npm",
      agents: ["agents-md"],
      cjs: false,
      force: false,
      dryRun: false,
      install: false,
      git: false,
    });
    const source = readFileSync(join(project, "AGENTS.md"), "utf8"),
      folderSection = source.split("## Folder map")[1]!.split("## Naming")[0]!,
      map = [...folderSection.matchAll(/^- ([^\n]+)\/$/gm)]
        .map((match) => match[1]!)
        .sort();
    const dirs = new Set<string>();
    function walk(current: string, rel = "") {
      for (const entry of readdirSync(current, { withFileTypes: true })) {
        if (entry.isDirectory()) {
          const next = rel ? `${rel}/${entry.name}` : entry.name;
          dirs.add(next);
          walk(join(current, entry.name), next);
        }
      }
    }
    walk(project);
    const expected = [...dirs]
      .filter(
        (dir) =>
          ![".git", ".claude", ".cursor", ".github"].some(
            (agent) => dir === agent || dir.startsWith(`${agent}/`),
          ),
      )
      .sort();
    expect(map).toEqual(expected);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
test("AC-R4-import-deps: generated source imports are all declared across the valid stack matrix", async () => {
  const root = mkdtempSync(join(tmpdir(), "excli-import-deps-"));
  try {
    const validations = ["none", "zod", "valibot", "joi", "class-validator"];
    for (const arch of ["mvc", "mvvm", "sdd", "layered"])
      for (const orm of ["none", "prisma", "drizzle", "typeorm", "mongoose"]) {
        const dbs =
          orm === "none"
            ? [""]
            : orm === "prisma"
              ? ["sqlite", "postgres", "mysql", "mongodb"]
              : orm === "drizzle" || orm === "typeorm"
                ? ["sqlite", "postgres", "mysql"]
                : ["mongodb"];
        const modes = orm === "typeorm" ? ["ts"] : ["ts", "js-esm", "js-cjs"];
        let index = 0;
        for (const db of dbs)
          for (const mode of modes) {
            const lang = mode === "ts" ? "ts" : "js",
              validation =
                lang === "ts"
                  ? validations[index++ % validations.length]!
                  : "zod",
              project = join(root, `${arch}-${orm}-${db}-${mode}`);
            await scaffold(project, {
              lang,
              arch: arch as "mvc" | "mvvm" | "sdd" | "layered",
              orm: orm as
                "none" | "prisma" | "drizzle" | "typeorm" | "mongoose",
              db,
              validation: validation as
                "none" | "zod" | "valibot" | "joi" | "class-validator",
              pm: "npm",
              agents: ["none"],
              cjs: mode === "js-cjs",
              force: false,
              dryRun: false,
              install: false,
              git: false,
            });
            const pkg = JSON.parse(
                readFileSync(join(project, "package.json"), "utf8"),
              ),
              declared = new Set([
                ...Object.keys(pkg.dependencies || {}),
                ...Object.keys(pkg.devDependencies || {}),
              ]);
            for (const entry of readdirSync(project, { recursive: true })) {
              const path = join(project, String(entry));
              if (
                !/\.(?:ts|js|mjs)$/.test(path) ||
                !(await import("node:fs")).statSync(path).isFile()
              )
                continue;
              const source = readFileSync(path, "utf8");
              for (const match of source.matchAll(
                /(?:from\s*|import\s*|require\s*\()\s*['"]([^'"]+)['"]/g,
              )) {
                const spec = match[1]!;
                if (
                  spec.startsWith(".") ||
                  spec.startsWith("node:") ||
                  [
                    "assert",
                    "buffer",
                    "crypto",
                    "events",
                    "fs",
                    "http",
                    "https",
                    "module",
                    "os",
                    "path",
                    "process",
                    "stream",
                    "url",
                    "util",
                  ].includes(spec)
                )
                  continue;
                const name = spec.startsWith("@")
                  ? spec.split("/").slice(0, 2).join("/")
                  : spec.split("/")[0]!;
                expect(
                  declared.has(name),
                  `${arch}/${lang}/${orm}/${db}: ${path} imports undeclared ${name}`,
                ).toBe(true);
              }
            }
          }
      }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}, 120_000);

test("AC-R4-drizzle-sqlite-cleanup: generated client closes libsql without unsupported postgres APIs", async () => {
  const root = mkdtempSync(join(tmpdir(), "excli-drizzle-libsql-"));
  try {
    await scaffold(join(root, "project"), {
      lang: "ts",
      arch: "mvc",
      orm: "drizzle",
      db: "sqlite",
      validation: "none",
      pm: "npm",
      agents: ["none"],
      cjs: false,
      force: false,
      dryRun: false,
      install: false,
      git: false,
    });
    const client = readFileSync(join(root, "project/src/db/client.ts"), "utf8");
    expect(client).toContain("await client.close()");
    expect(client).not.toContain("db.$client?.end");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
