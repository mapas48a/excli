import { expect, test } from "bun:test";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { generateComponent, componentPath } from "./index.js";
import { scaffold } from "../scaffold/index.js";

function project(
  root: string,
  arch = "mvc",
  module: "esm" | "cjs" = "esm",
  validation = "none",
) {
  mkdirSync(join(root, "src"), { recursive: true });
  writeFileSync(
    join(root, "package.json"),
    JSON.stringify({
      dependencies: { express: "^5" },
      type: module === "esm" ? "module" : "commonjs",
    }),
  );
  writeFileSync(
    join(root, "src/app.ts"),
    "import express from 'express';\nconst app=express();\n// excli:routes\n",
  );
  writeFileSync(join(root, "src/index.ts"), "// excli:exports\n");
  return {
    root,
    isExpress: true,
    lang: "ts" as const,
    module,
    arch,
    orm: "none",
    validation,
    pm: "npm" as const,
    sourceRoot: "src",
    entry: "src/index.ts",
    db: "",
  };
}

const options = {
  force: false,
  dryRun: false,
  flat: false,
  noBarrel: false,
  noExport: false,
};

function assertLocalImportsExist(root: string): void {
  for (const entry of readdirSync(join(root, "src"), { recursive: true })) {
    const file = join(root, "src", String(entry));
    if (!statSync(file).isFile() || !/\.(?:ts|js)$/.test(file)) continue;
    const source = readFileSync(file, "utf8");
    const imports =
      /(?:from\s+|import\s*|require\s*\()\s*['"](\.{1,2}\/[^'"]+)['"]/g;
    for (const match of source.matchAll(imports)) {
      const target = resolve(dirname(file), match[1]!);
      const candidates = /\.js$/.test(target)
        ? [target.replace(/\.js$/, ".ts"), target]
        : /\.ts$/.test(target)
          ? [target]
          : [
              target,
              `${target}.ts`,
              `${target}.js`,
              join(target, "index.ts"),
              join(target, "index.js"),
            ];
      expect(
        candidates.some(existsSync),
        `${file} imports missing ${match[1]}`,
      ).toBe(true);
    }
  }
}

async function freshComponentCheck(
  type: string,
  arch: string,
  lang: "ts" | "js",
  flat = false,
): Promise<void> {
  const parent = mkdtempSync(join(tmpdir(), "excli-standalone-component-"));
  const root = join(parent, "project");
  try {
    await scaffold(root, {
      lang,
      arch: arch as "mvc" | "mvvm" | "sdd" | "layered",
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
    symlinkSync(
      join(import.meta.dir, "../../../node_modules"),
      join(root, "node_modules"),
      "dir",
    );
    const detection = {
      root,
      hasPackage: true,
      isExpress: true,
      lang,
      module: "esm" as const,
      arch,
      orm: "none",
      validation: "none",
      pm: "npm" as const,
      sourceRoot: "src",
      entry: `src/index.${lang}`,
      db: "",
    };
    if (type === "interface" && lang === "js") {
      await expect(
        generateComponent(type, "users/profile", detection, {
          ...options,
          flat,
        }),
      ).rejects.toThrow("require a TypeScript project");
      return;
    }
    await generateComponent(type, "users/profile", detection, {
      ...options,
      flat,
    });
    assertLocalImportsExist(root);
    if (lang === "ts") {
      writeFileSync(
        join(root, "src/excli-test-types.d.ts"),
        `
declare module 'express' {
  export interface Request { body: any; headers: Record<string, any>; }
  export interface Response { status(code: number): Response; json(value: any): Response; }
  export type RequestHandler = (req: Request, res: Response, next: () => void) => unknown;
  export type ErrorRequestHandler = (error: unknown, req: Request, res: Response, next: () => void) => unknown;
  export function Router(): any;
  interface App {
    use(...args: any[]): any;
    get(path: string, handler: (req: Request, res: Response) => unknown): any;
    listen(port?: number, callback?: () => void): any;
  }
  interface ExpressFactory { (): App; json(): any; }
  const express: ExpressFactory;
  export default express;
}
declare module 'dotenv/config';
declare const process: { env: Record<string, string | undefined>; exitCode?: number };
declare module 'node:crypto' { export function randomUUID(): string; }
declare module 'node:test' { export function test(name: string, fn: () => unknown): void; }
declare module 'node:assert/strict' {
  const assert: { equal(actual: unknown, expected: unknown, message?: string): void; deepEqual(actual: unknown, expected: unknown, message?: string): void; ok(value: unknown, message?: string): void };
  export default assert;
}
declare module 'node:http' {
  export interface Server {
    close(callback?: (error?: Error) => void): void;
    once(event: string, listener: () => void): this;
    address(): string | null | { port: number };
  }
}
`,
      );
      const tsc = join(
        import.meta.dir,
        "../../../node_modules/typescript/bin/tsc",
      );
      const result = spawnSync(
        "node",
        [
          tsc,
          "--noEmit",
          "--pretty",
          "false",
          "--typeRoots",
          join(import.meta.dir, "../../../node_modules/@types"),
        ],
        { cwd: root, encoding: "utf8" },
      );
      expect(
        result.status,
        `${arch}/${lang}/${type}${flat ? "/flat" : ""}: ${result.stdout}\n${result.stderr}`,
      ).toBe(0);
    } else {
      for (const entry of readdirSync(join(root, "src"), { recursive: true })) {
        const file = join(root, "src", String(entry));
        if (statSync(file).isFile() && file.endsWith(".js")) {
          const result = spawnSync("node", ["--check", file], {
            cwd: root,
            encoding: "utf8",
          });
          expect(
            result.status,
            `${arch}/${lang}/${type}${flat ? "/flat" : ""}: ${result.stderr}`,
          ).toBe(0);
        }
      }
    }
  } finally {
    rmSync(parent, { recursive: true, force: true });
  }
}

test("AC-generate-01: uses nested folder-per-component paths", () => {
  expect(
    componentPath("mvc", "controller", "users/profile", "src", "ts"),
  ).toContain("users/profile");
  expect(componentPath("mvc", "test", "widget", "src", "ts")).toBe(
    join("src", "test", "widget.test.ts"),
  );
});

test("AC-generate-02: resource output has handlers, validation, HTTP test, and every barrel", async () => {
  const root = mkdtempSync(join(tmpdir(), "excli-resource-test-"));
  try {
    const d = project(root, "sdd", "esm", "zod");
    await generateComponent("resource", "posts", d, options);
    expect(
      readFileSync(join(root, "src/modules/posts/posts.routes.ts"), "utf8"),
    ).toContain("postsRouter");
    expect(
      readFileSync(join(root, "src/modules/posts/posts.controller.ts"), "utf8"),
    ).toContain("parsePosts");
    expect(
      readFileSync(join(root, "src/modules/posts/posts.controller.ts"), "utf8"),
    ).toContain("from");
    expect(
      readFileSync(join(root, "src/test/posts.test.ts"), "utf8"),
    ).toContain("fetch(");
    for (const file of [
      "posts.repository.ts",
      "posts.model.ts",
      "posts.service.ts",
      "posts.schema.ts",
      "posts.controller.ts",
      "posts.routes.ts",
      "index.ts",
    ]) {
      expect(existsSync(join(root, "src/modules/posts", file)), file).toBe(
        true,
      );
    }
    expect(
      readFileSync(join(root, "src/modules/posts/index.ts"), "utf8"),
    ).toContain("export * as controller");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("AC-generate-03: tests health when a named route does not exist", async () => {
  const root = mkdtempSync(join(tmpdir(), "excli-test-health-"));
  try {
    const d = project(root);
    await generateComponent("test", "widget", d, options);
    expect(
      readFileSync(join(root, "src/test/widget.test.ts"), "utf8"),
    ).toContain("/health");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("AC-generate-04: refuses a non-Express directory unless detection is overridden", async () => {
  const root = mkdtempSync(join(tmpdir(), "excli-no-express-"));
  try {
    const d = { ...project(root), isExpress: false };
    await expect(
      generateComponent("controller", "users", d, options),
    ).rejects.toThrow("No Express project detected");
    await expect(
      generateComponent("controller", "users", d, {
        ...options,
        forceDetect: true,
      }),
    ).resolves.toBeDefined();
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("AC-generate-05: maps interface paths and exports from the configured entry", async () => {
  const root = mkdtempSync(join(tmpdir(), "excli-interface-path-"));
  try {
    const d = project(root);
    writeFileSync(
      join(root, "package.json"),
      JSON.stringify({
        dependencies: { express: "^5" },
        type: "module",
        main: "dist/esm/index.js",
      }),
    );
    writeFileSync(
      join(root, "tsconfig.json"),
      JSON.stringify({
        compilerOptions: { outDir: "dist/esm", rootDir: "src" },
      }),
    );
    await generateComponent("interface", "user-dto", d, {
      ...options,
      path: "src\\contracts",
    });
    expect(existsSync(join(root, "src/contracts/user-dto.interface.ts"))).toBe(
      true,
    );
    expect(readFileSync(join(root, "src/index.ts"), "utf8")).toContain(
      "./contracts/user-dto.interface.js",
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("AC-generate-06: TypeScript CommonJS projects still emit TS module syntax", async () => {
  const root = mkdtempSync(join(tmpdir(), "excli-ts-cjs-"));
  try {
    const d = project(root, "mvc", "cjs");
    await generateComponent("resource", "r1", d, options);
    await generateComponent("interface", "i1", d, options);
    const controller = readFileSync(
      join(root, "src/controllers/r1/r1.controller.ts"),
      "utf8",
    );
    const barrel = readFileSync(join(root, "src/index.ts"), "utf8");
    expect(controller).toContain("import type { Request, Response }");
    expect(controller).not.toContain("require(");
    expect(controller).not.toContain("module.exports");
    expect(barrel).toContain("export * from");
    expect(barrel).not.toContain("Object.assign");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("AC-generate-07: numeric and Unicode names stay valid and URL-safe", async () => {
  const root = mkdtempSync(join(tmpdir(), "excli-name-edge-"));
  try {
    const d = project(root);
    await generateComponent("resource", "123abc", d, options);
    expect(
      readFileSync(
        join(root, "src/controllers/123abc/123abc.controller.ts"),
        "utf8",
      ),
    ).toContain("function list_123abc");
    const other = mkdtempSync(join(tmpdir(), "excli-unicode-"));
    try {
      await generateComponent("resource", "日本語", project(other), options);
      expect(
        readFileSync(join(other, "src/test/日本語.test.ts"), "utf8"),
      ).toContain(encodeURIComponent("日本語"));
    } finally {
      rmSync(other, { recursive: true, force: true });
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("AC-generate-08: formatting preserves CRLF and force reports unchanged output", async () => {
  const root = mkdtempSync(join(tmpdir(), "excli-crlf-"));
  try {
    const d = project(root);
    const app = "const app = {}\r\n// excli:routes\r\n";
    writeFileSync(join(root, "src/app.ts"), app);
    await generateComponent("route", "foo-bar", d, options);
    const updated = readFileSync(join(root, "src/app.ts"), "utf8");
    expect(updated).toContain("\r\n");
    expect(updated.replaceAll("\r\n", "")).not.toContain("\n");
    await generateComponent("interface", "same", d, options);
    const result = await generateComponent("interface", "same", d, {
      ...options,
      force: true,
    });
    expect(result.files.some((x) => x.startsWith("Unchanged "))).toBe(true);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("AC-generate-09: JavaScript class generation avoids TypeScript parameter properties", async () => {
  const root = mkdtempSync(join(tmpdir(), "excli-js-class-"));
  try {
    const d = { ...project(root), lang: "js" as const };
    await generateComponent("class", "mailer", d, options);
    expect(
      readFileSync(join(root, "src/classes/mailer/mailer.class.js"), "utf8"),
    ).toContain("constructor(name)");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("AC-generate-10: resource uses configured ORM and validation schema", async () => {
  const root = mkdtempSync(join(tmpdir(), "excli-orm-resource-"));
  try {
    const d = { ...project(root, "layered", "esm", "zod"), orm: "prisma" };
    mkdirSync(join(root, "prisma"), { recursive: true });
    writeFileSync(
      join(root, "prisma/schema.prisma"),
      "model User { id String @id name String }\n",
    );
    mkdirSync(join(root, "src/infrastructure/db"), { recursive: true });
    writeFileSync(
      join(root, "src/infrastructure/db/client.ts"),
      "export const prisma={post:{}};\n",
    );
    await generateComponent("resource", "posts", d, options);
    await generateComponent("test", "posts", d, { ...options, force: true });
    const repository = readFileSync(
      join(root, "src/infrastructure/repositories/posts.repository.ts"),
      "utf8",
    );
    expect(repository).toContain("prisma.post");
    expect(repository).not.toContain("as any");
    assertLocalImportsExist(root);
    expect(
      readFileSync(
        join(root, "src/interfaces/http/controllers/posts.controller.ts"),
        "utf8",
      ),
    ).toContain("from '../routes/post.schema.js'");
    expect(
      readFileSync(
        join(root, "src/interfaces/http/routes/posts.routes.ts"),
        "utf8",
      ),
    ).toContain("postsRouter");
    expect(readFileSync(join(root, "prisma/schema.prisma"), "utf8")).toContain(
      "model Post",
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("AC-R4-sdd-resource: SDD resource generation creates its flat API specification", async () => {
  const root = mkdtempSync(join(tmpdir(), "excli-sdd-resource-spec-"));
  try {
    const d = project(root, "sdd");
    await generateComponent("resource", "billing", d, options);
    expect(existsSync(join(root, "specs/billing.spec.md"))).toBe(true);
    expect(existsSync(join(root, "specs/billing/billing.spec.md"))).toBe(false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("AC-generate-11: every standalone component resolves imports and checks in every architecture/language", async () => {
  const types = [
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
  for (const arch of ["mvc", "mvvm", "sdd", "layered"]) {
    for (const lang of ["ts", "js"] as const) {
      for (const type of types) await freshComponentCheck(type, arch, lang);
      await freshComponentCheck("service", arch, lang, true);
    }
  }
}, 120_000);

test("AC-generate-12: spec output has no source barrel", async () => {
  const root = mkdtempSync(join(tmpdir(), "excli-spec-layout-"));
  try {
    await generateComponent("spec", "billing", project(root, "sdd"), options);
    expect(existsSync(join(root, "specs/billing.spec.md"))).toBe(true);
    expect(existsSync(join(root, "specs/billing/billing.spec.md"))).toBe(false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("AC-generate-R3-2: multiple SDD resource tests typecheck without a test barrel", async () => {
  const parent = mkdtempSync(join(tmpdir(), "excli-sdd-tests-"));
  const root = join(parent, "project");
  try {
    await scaffold(root, {
      lang: "ts",
      arch: "sdd",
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
    symlinkSync(
      join(import.meta.dir, "../../../node_modules"),
      join(root, "node_modules"),
      "dir",
    );
    const detection = {
      root,
      hasPackage: true,
      isExpress: true,
      lang: "ts" as const,
      module: "esm" as const,
      arch: "sdd",
      orm: "none",
      validation: "none",
      pm: "npm" as const,
      sourceRoot: "src",
      entry: "src/index.ts",
      db: "",
    };
    await generateComponent("resource", "posts", detection, options);
    await generateComponent("resource", "comments", detection, options);
    expect(existsSync(join(root, "src/test/index.ts"))).toBe(false);
    writeFileSync(
      join(root, "src/excli-test-types.d.ts"),
      `
declare module 'express' {
  export interface Request { body: any; headers: Record<string, any>; }
  export interface Response { status(code: number): Response; json(value: any): Response; }
  export type RequestHandler = (...args: any[]) => any;
  export type ErrorRequestHandler = (...args: any[]) => any;
  export function Router(): any;
  interface App { use(...args: any[]): any; get(path: string, handler: (req: Request, res: Response) => unknown): any; listen(port?: number, callback?: () => void): any; }
  interface ExpressFactory { (): App; json(): any; }
  const express: ExpressFactory;
  export default express;
}
declare module 'dotenv/config';
`,
    );
    writeFileSync(
      join(root, "tsconfig.tests.json"),
      JSON.stringify({
        extends: "./tsconfig.json",
        compilerOptions: { rootDir: "src", noEmit: true, types: ["node"] },
        include: ["src/**/*.ts"],
        exclude: [],
      }),
    );
    const tsc = join(
      import.meta.dir,
      "../../../node_modules/typescript/bin/tsc",
    );
    const result = spawnSync(
      "node",
      [
        tsc,
        "--project",
        "tsconfig.tests.json",
        "--pretty",
        "false",
        "--typeRoots",
        join(import.meta.dir, "../../../node_modules/@types"),
      ],
      { cwd: root, encoding: "utf8" },
    );
    expect(result.status, result.stdout + result.stderr).toBe(0);
  } finally {
    rmSync(parent, { recursive: true, force: true });
  }
});

test("AC-R4-drizzle-generated-component-tests-close-database-pools", async () => {
  const root = mkdtempSync(join(tmpdir(), "excli-drizzle-test-cleanup-"));
  try {
    await scaffold(root, {
      lang: "ts",
      arch: "mvc",
      orm: "drizzle",
      db: "mysql",
      validation: "zod",
      pm: "npm",
      agents: ["none"],
      cjs: false,
      force: false,
      dryRun: false,
      install: false,
      git: false,
    });
    const detection = {
      root,
      hasPackage: true,
      isExpress: true,
      lang: "ts" as const,
      module: "esm" as const,
      arch: "mvc",
      orm: "drizzle",
      validation: "zod",
      pm: "npm" as const,
      sourceRoot: "src",
      entry: "src/index.ts",
      db: "mysql",
    };
    await generateComponent("resource", "items", detection, options);
    const generated = readFileSync(
      join(root, "src/test/items.test.ts"),
      "utf8",
    );
    expect(generated).toContain("await dbModule.closeDatabase();");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("AC-R4-mongo-memory-server-bounds-wiredtiger-cache", async () => {
  const root = mkdtempSync(join(tmpdir(), "excli-mongo-memory-cache-"));
  try {
    await scaffold(root, {
      lang: "ts",
      arch: "mvc",
      orm: "mongoose",
      db: "mongodb",
      validation: "zod",
      pm: "npm",
      agents: ["none"],
      cjs: false,
      force: false,
      dryRun: false,
      install: false,
      git: false,
    });
    const detection = {
      root,
      hasPackage: true,
      isExpress: true,
      lang: "ts" as const,
      module: "esm" as const,
      arch: "mvc",
      orm: "mongoose",
      validation: "zod",
      pm: "npm" as const,
      sourceRoot: "src",
      entry: "src/index.ts",
      db: "mongodb",
    };
    await generateComponent("test", "users", detection, options);
    expect(readFileSync(join(root, "src/test/app.test.ts"), "utf8")).toContain(
      "'--wiredTigerCacheSizeGB'",
    );
    expect(
      readFileSync(join(root, "src/test/users.test.ts"), "utf8"),
    ).toContain("'--wiredTigerCacheSizeGB'");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("R6-1: layered resource users refuses without changing app wiring", async () => {
  const root = mkdtempSync(join(tmpdir(), "excli-layered-users-refuse-"));
  try {
    for (const [lang, module, cjs] of [
      ["ts", "esm", false],
      ["js", "esm", false],
      ["js", "cjs", true],
    ] as const) {
      const projectRoot = join(root, `${lang}-${module}`);
      await scaffold(projectRoot, {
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
      const appPath = join(projectRoot, `src/app.${lang}`);
      const appBefore = readFileSync(appPath, "utf8");
      const detection = {
        root: projectRoot,
        hasPackage: true,
        isExpress: true,
        lang,
        module,
        arch: "layered",
        orm: "drizzle",
        validation: "zod",
        pm: "npm" as const,
        sourceRoot: "src",
        entry: `src/index.${lang}`,
        db: "sqlite",
      };
      await expect(
        generateComponent("resource", "users", detection, options),
      ).rejects.toThrow("Refusing to overwrite");
      expect(readFileSync(appPath, "utf8")).toBe(appBefore);
      expect(
        readdirSync(join(projectRoot, "src/interfaces/http/routes")).sort(),
      ).toEqual([`user.schema.${lang}`, `users.routes.${lang}`].sort());
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("R6-1: layered nested resources follow the scaffold layer layout", async () => {
  const root = mkdtempSync(join(tmpdir(), "excli-layered-resource-layout-"));
  try {
    await scaffold(root, {
      lang: "js",
      arch: "layered",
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
    const detection = {
      root,
      hasPackage: true,
      isExpress: true,
      lang: "js" as const,
      module: "esm" as const,
      arch: "layered",
      orm: "none",
      validation: "zod",
      pm: "npm" as const,
      sourceRoot: "src",
      entry: "src/index.js",
      db: "",
    };
    const result = await generateComponent(
      "resource",
      "billing/invoices",
      detection,
      options,
    );
    expect(result.files).toContain(
      `Created ${join(root, "src/interfaces/http/routes/billing/invoices.routes.js")}`,
    );
    expect(
      existsSync(
        join(root, "src/interfaces/http/routes/invoices/invoices.routes.js"),
      ),
    ).toBe(false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("R6-2: single service generation plans its selected ORM artifact", async () => {
  const root = mkdtempSync(join(tmpdir(), "excli-orm-service-plan-"));
  try {
    await scaffold(root, {
      lang: "ts",
      arch: "mvc",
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
    await generateComponent(
      "service",
      "posts",
      {
        root,
        hasPackage: true,
        isExpress: true,
        lang: "ts",
        module: "esm",
        arch: "mvc",
        orm: "drizzle",
        validation: "zod",
        pm: "npm",
        sourceRoot: "src",
        entry: "src/index.ts",
        db: "sqlite",
      },
      options,
    );
    expect(readFileSync(join(root, "src/db/schema.ts"), "utf8")).toContain(
      "export const posts",
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("R6-2: repeated TypeORM component plans keep every entity registered", async () => {
  const root = mkdtempSync(join(tmpdir(), "excli-typeorm-components-"));
  try {
    await scaffold(root, {
      lang: "ts",
      arch: "mvc",
      orm: "typeorm",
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
    const detection = {
      root,
      hasPackage: true,
      isExpress: true,
      lang: "ts" as const,
      module: "esm" as const,
      arch: "mvc",
      orm: "typeorm",
      validation: "zod",
      pm: "npm" as const,
      sourceRoot: "src",
      entry: "src/index.ts",
      db: "sqlite",
    };
    for (const type of [
      "service",
      "controller",
      "route",
      "model",
      "middleware",
      "schema",
      "repository",
      "viewmodel",
      "view",
      "resource",
      "test",
    ])
      await generateComponent(type, `r6-${type}`, detection, options);
    const source = readFileSync(
      join(root, "src/infrastructure/db/data-source.ts"),
      "utf8",
    );
    expect(source).not.toContain(",,");
    expect(source).not.toMatch(/entities:\s*\[[^\]]*,\s*,/);
    for (const type of [
      "Service",
      "Controller",
      "Route",
      "Model",
      "Schema",
      "Repository",
      "Viewmodel",
      "View",
      "Resource",
    ])
      expect(source).toContain(`R6${type}Entity`);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
