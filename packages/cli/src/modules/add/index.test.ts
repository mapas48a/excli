import { expect, test } from "bun:test";
import { configAfterAdd, planAdd } from "./index.js";
test("AC-add-01: updates only requested project configuration", () => {
  expect(configAfterAdd({ arch: "mvc" }, "validation", "zod").validation).toBe(
    "zod",
  );
});
test("add requires force and plans a complete ORM example replacement", () => {
  expect(() =>
    planAdd({
      config: { lang: "ts", arch: "mvc", orm: "none" },
      manifest: { dependencies: { express: "^5" } },
      kind: "orm",
      value: "mongoose",
    }),
  ).toThrow("--force");
  const plan = planAdd({
    config: { lang: "ts", arch: "mvc", orm: "none" },
    manifest: { dependencies: { express: "^5" } },
    kind: "orm",
    value: "mongoose",
    force: true,
  });
  expect(plan.config.orm).toBe("mongoose");
  expect(plan.manifest.dependencies.mongoose).toMatch(/^\^/);
  expect(plan.files.has("src/models/user.model.ts")).toBe(true);
  expect(plan.files.has("src/db/users.repository.ts")).toBe(true);
  expect(plan.files.has("src/app.ts")).toBe(true);
});
test("add rejects unknown layer values", () => {
  expect(() =>
    planAdd({ config: {}, manifest: {}, kind: "validation", value: "unknown" }),
  ).toThrow("Unknown validation");
});
test("add applies compatible ORM database defaults and rejects invalid JavaScript stacks", () => {
  const plan = planAdd({
    config: { lang: "ts", arch: "mvc" },
    manifest: {},
    kind: "orm",
    value: "mongoose",
    force: true,
  });
  expect(plan.config.db).toBe("mongodb");
  expect(() =>
    planAdd({
      config: { lang: "js" },
      manifest: {},
      kind: "orm",
      value: "typeorm",
      force: true,
    }),
  ).toThrow("requires TypeScript");
});
test("add accepts a comma-separated agent selection", () => {
  const plan = planAdd({
    config: { lang: "ts", arch: "mvc" },
    manifest: {},
    kind: "agents",
    value: "agents-md,claude",
  });
  expect(plan.files.has("AGENTS.md")).toBe(true);
  expect(plan.files.has("CLAUDE.md")).toBe(true);
});
test("R5-3: changing an already configured ORM is refused even with force", () => {
  for (const force of [false, true])
    expect(() =>
      planAdd({
        config: { orm: "drizzle", lang: "ts" },
        manifest: { dependencies: { "drizzle-orm": "1.0.0" } },
        kind: "orm",
        value: "typeorm",
        force,
      }),
    ).toThrow(
      "ORM already configured: drizzle; scaffold a new project or remove it first",
    );
});
test("add appends agent selections and refuses to mix ORMs with or without force", () => {
  expect(
    configAfterAdd({ agents: "agents-md" }, "agents", "cursor").agents,
  ).toBe("agents-md,cursor");
  for (const force of [false, true])
    expect(() =>
      planAdd({
        config: { orm: "prisma", lang: "ts" },
        manifest: {},
        kind: "orm",
        value: "drizzle",
        force,
      }),
    ).toThrow(
      "ORM already configured: prisma; scaffold a new project or remove it first",
    );
});
test("AC-scaffold-10: add agents keeps the compile note", () => {
  const plan = planAdd({
    config: { lang: "ts", arch: "mvc", compile: true, pm: "pnpm" },
    manifest: {},
    kind: "agents",
    value: "claude",
  });
  expect(plan.files.get("AGENTS.md")).toContain("pnpm run compile");
  expect(plan.files.get("CLAUDE.md")).toContain("pnpm run compile");
});
