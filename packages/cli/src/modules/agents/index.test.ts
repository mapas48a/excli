import { expect, test } from "bun:test";
import { agentFiles } from "./index.js";
import { helpText } from "../../cli/index.js";
test("AC-agents-01: generates only selected agent files, including Claude skill", () => {
  const files = agentFiles(["claude"], "mvc", "ts", "none", "zod", "npm");
  expect(files.has("CLAUDE.md")).toBe(true);
  expect(files.has(".claude/skills/excli-dev/SKILL.md")).toBe(true);
  expect(files.has(".cursor/rules/excli.mdc")).toBe(false);
});
test("AC-agents-R3-5: generated guidance covers workflow and generator commands", () => {
  const files = agentFiles(
      ["agents-md", "claude", "cursor", "copilot"],
      "layered",
      "ts",
      "prisma",
      "zod",
      "pnpm",
    ),
    generatorHelp = helpText("g");
  for (const path of [
    "AGENTS.md",
    ".claude/skills/excli-dev/SKILL.md",
    ".cursor/rules/excli.mdc",
    ".github/copilot-instructions.md",
  ]) {
    const body = files.get(path)!;
    expect(body).toContain("g resource");
    expect(body).toContain("g interface");
    expect(body).toContain("typecheck");
    expect(body).toContain("DATABASE_URL");
    expect(body).toContain("src/test");
    expect(body).toContain("infrastructure");
    expect(body).toContain("pnpm run build");
    for (const type of [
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
    ])
      expect(generatorHelp).toContain(type);
  }
  expect(files.get("CLAUDE.md")).toContain("AGENTS.md");
});
test("agent instructions avoid nonexistent scripts and give Claude actionable workflow", () => {
  const typeorm = agentFiles(
      ["agents-md", "claude"],
      "layered",
      "ts",
      "typeorm",
      "joi",
      "npm",
    ),
    mvc = agentFiles(["agents-md"], "mvc", "ts", "typeorm", "joi", "npm");
  expect(typeorm.get("AGENTS.md")).not.toContain("db:push");
  expect(mvc.get("AGENTS.md")).not.toContain("specs/");
  const claude = typeorm.get("CLAUDE.md")!;
  expect(claude.split("\n").length).toBeGreaterThan(5);
  expect(claude).toContain("generator");
  expect(claude).toContain("typecheck");
  expect(claude).toContain("Plan");
  expect(claude).toContain("verify");
});
test("R5-2/R5-6: JavaScript guidance omits interfaces and SDD suggests a new spec name", () => {
  const files = agentFiles(
    ["agents-md", "claude", "cursor", "copilot"],
    "sdd",
    "js",
    "none",
    "none",
    "npm",
  );
  for (const text of files.values()) {
    expect(text).not.toContain("g interface");
    expect(text).not.toMatch(/Available types:[^\n]*interface/);
  }
  for (const path of [
    "AGENTS.md",
    ".claude/skills/excli-dev/SKILL.md",
    ".cursor/rules/excli.mdc",
    ".github/copilot-instructions.md",
  ])
    expect(files.get(path)).toContain("g spec <new-name>");
});
test("R6-4: generated guidance runs test scripts and creates a new resource name", () => {
  for (const pm of ["npm", "pnpm", "bun"]) {
    const body = agentFiles(
      ["agents-md"],
      "layered",
      "js",
      "prisma",
      "zod",
      pm,
    ).get("AGENTS.md")!;
    const runner =
      pm === "npm"
        ? "npx @mapache47/excli"
        : pm === "pnpm"
          ? "pnpm dlx @mapache47/excli"
          : "bunx @mapache47/excli";
    expect(body).toContain(`${pm} run test`);
    expect(body).toContain(`${runner} g resource posts`);
    expect(body).not.toContain("g resource users");
  }
});
