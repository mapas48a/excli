import { expect, test } from "bun:test";
import { helpText } from "./index.js";
import { mkdtempSync, readFileSync, rmSync, unlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { scaffold } from "../modules/scaffold/index.js";
test("command entrypoint prints a version when invoked directly", () => {
  const r = Bun.spawnSync(["bun", "src/index.ts", "--version"], {
    cwd: import.meta.dir + "/../..",
    stdout: "pipe",
    stderr: "pipe",
  });
  expect(r.exitCode).toBe(0);
  expect(new TextDecoder().decode(r.stdout)).toContain("0.1.0");
});
test("each command has focused help", () => {
  expect(helpText("generate")).toContain("generate");
  expect(helpText("doctor")).toContain("doctor");
});
test("AC-cli-R3-9: command help includes all relevant flags and examples", () => {
  for (const cmd of ["new", "g", "generate", "add", "doctor", "templates"]) {
    const help = helpText(cmd);
    expect(help).toContain("Usage:");
    expect(help).toContain("Options");
    expect(help).toContain("Examples");
  }
  for (const flag of ["--module", "--no-install", "--template"])
    expect(
      helpText("new")
        .split("\n")
        .some((line) => line.includes(flag)),
    ).toBe(true);
  for (const flag of [
    "--flat",
    "--no-barrel",
    "--no-export",
    "--path",
    "--force-detect",
  ])
    expect(
      helpText("g")
        .split("\n")
        .some((line) => line.includes(flag)),
    ).toBe(true);
  expect(helpText("g")).not.toContain("Use excli generate");
});
test("AC-cli-R4-1: global help keeps new and generator flags in command help only", () => {
  const global = helpText(),
    newHelp = helpText("new"),
    gHelp = helpText("g");
  expect(global.match(/--module esm\|cjs/g) || []).toHaveLength(0);
  expect(global).not.toContain("--flat");
  expect(global).not.toContain("--path");
  expect(newHelp.match(/--module esm\|cjs/g) || []).toHaveLength(1);
  expect(gHelp).toContain("--flat");
  expect(gHelp).toContain("--path");
});
test("AC-R4-help: new component --help prints the component generator reference", async () => {
  const original = console.log,
    output: string[] = [];
  try {
    console.log = (...values: unknown[]) => output.push(values.join(" "));
    const { run } = await import("./index.js");
    await run(["new", "component", "--help"]);
    expect(output.join("\n")).toContain("Usage: excli g <type> <name>");
    expect(output.join("\n")).toContain("--flat");
  } finally {
    console.log = original;
  }
});
test("AC-cli-R4-3: adding an existing agent selection skips identical files and creates missing ones", async () => {
  const parent = mkdtempSync(join(tmpdir(), "excli-add-agent-")),
    root = join(parent, "project"),
    originalCwd = process.cwd(),
    messages: string[] = [];
  const originalLog = console.log;
  try {
    await scaffold(root, {
      lang: "ts",
      arch: "mvc",
      orm: "none",
      db: "",
      validation: "zod",
      pm: "npm",
      agents: ["agents-md", "claude"],
      cjs: false,
      force: false,
      dryRun: false,
      install: false,
      git: false,
    });
    unlinkSync(join(root, "CLAUDE.md"));
    process.chdir(root);
    console.log = (...args: unknown[]) => messages.push(args.join(" "));
    const { run } = await import("./index.js");
    await run(["add", "agents", "claude", "--no-install"]);
    expect(readFileSync(join(root, "CLAUDE.md"), "utf8")).toContain(
      "Claude Code",
    );
    expect(
      messages.some((message) => message.includes("Updated AGENTS.md")),
    ).toBe(false);
  } finally {
    console.log = originalLog;
    process.chdir(originalCwd);
    rmSync(parent, { recursive: true, force: true });
  }
});
test("AC-cli-03: rejects unknown options and surplus positional arguments", async () => {
  const { run } = await import("./index.js");
  await expect(run(["templates", "--bogus"])).rejects.toThrow(
    "unknown option --bogus",
  );
  await expect(run(["new", "app", "extra", "--no-install"])).rejects.toThrow(
    "Unexpected positional argument",
  );
});
test("AC-cli-04: requires a project name in non-interactive mode and supports -V", async () => {
  const { run } = await import("./index.js");
  await expect(run(["new"])).rejects.toThrow("project name");
  const r = Bun.spawnSync(["bun", "src/index.ts", "-V"], {
    cwd: import.meta.dir + "/../..",
    stdout: "pipe",
    stderr: "pipe",
  });
  expect(r.exitCode).toBe(0);
  expect(new TextDecoder().decode(r.stdout).trim()).toBe("0.1.0");
});
test("new rejects explicit settings that conflict with a selected preset", async () => {
  const { run } = await import("./index.js");
  await expect(
    run([
      "new",
      "app",
      "--template",
      "rest-mvc-ts-zod",
      "--lang",
      "js",
      "--no-install",
      "--no-git",
    ]),
  ).rejects.toThrow("conflicts with --lang");
});
test("R5-4: force regeneration prints only project-relative Unchanged paths", async () => {
  const parent = mkdtempSync(join(tmpdir(), "excli-relative-output-")),
    root = join(parent, "project"),
    cwd = process.cwd(),
    lines: string[] = [],
    log = console.log;
  try {
    await scaffold(root, {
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
    process.chdir(root);
    console.log = (...values: unknown[]) => lines.push(values.join(" "));
    const { run } = await import("./index.js");
    await run(["g", "controller", "users/profile"]);
    lines.length = 0;
    await run(["g", "controller", "users/profile", "--force"]);
    const unchanged = lines.filter((line) => line.startsWith("Unchanged "));
    expect(unchanged.length).toBeGreaterThan(0);
    expect(
      unchanged.every(
        (line) => !line.startsWith("Unchanged /") && !line.includes(parent),
      ),
    ).toBe(true);
  } finally {
    console.log = log;
    process.chdir(cwd);
    rmSync(parent, { recursive: true, force: true });
  }
});
test("R5-6: invalid select answers are re-asked until a listed answer is selected", async () => {
  const { selectAnswer } = await import("./index.js");
  const answers = ["joi", "pnpm"];
  let asked = 0;
  const selected = await selectAnswer(
    "Package manager",
    ["npm", "pnpm", "bun"],
    "npm",
    async () => {
      asked++;
      return answers.shift()!;
    },
  );
  expect(selected).toBe("pnpm");
  expect(asked).toBe(2);
});
