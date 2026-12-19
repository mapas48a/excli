import { expect, test } from "bun:test";
import { askCompile, helpText } from "./index.js";
import type { CliArgs } from "./args.js";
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
  expect(new TextDecoder().decode(r.stdout)).toContain("0.2.0");
});
test("each command has focused help", () => {
  expect(helpText("generate")).toContain("generate");
  expect(helpText("doctor")).toContain("doctor");
});
test("AC-compile-07: compile appears in root help with command options", () => {
  expect(helpText()).toContain("compile [options]");
  expect(helpText("compile")).toContain("--no-aot");
  expect(helpText("compile")).toContain("--target");
  expect(helpText("compile")).toContain("--outfile");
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
  expect(new TextDecoder().decode(r.stdout).trim()).toBe("0.2.0");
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
test("AC-cli-05: --compile opts in and is off by default without a TTY", () => {
  const root = mkdtempSync(join(tmpdir(), "excli-cli-compile-"));
  const entry = join(import.meta.dir, "../index.ts");
  try {
    for (const [name, flags, expected] of [
      ["on", ["--compile"], true],
      ["off", [], undefined],
    ] as const) {
      const result = Bun.spawnSync(
        ["bun", entry, "new", name, ...flags, "--no-install", "--no-git"],
        { cwd: root, stdin: "ignore", stdout: "pipe", stderr: "pipe" },
      );
      expect(result.exitCode).toBe(0);
      const config = JSON.parse(
        readFileSync(join(root, name, "excli.json"), "utf8"),
      );
      expect(config.compile).toBe(expected);
    }
    expect(helpText("new")).toContain("--compile");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
test("AC-cli-06: the wizard asks about compile only when the flag is absent", async () => {
  const question = "Add a standalone binary script (Bun 1.5 AOT)?";
  for (const [answer, expected] of [
    ["", undefined],
    ["n", undefined],
    ["y", true],
    ["YES", true],
  ] as const) {
    const args: CliArgs = { _: ["new", "app"] };
    let asked = "";
    await askCompile(args, async (text) => {
      asked = text;
      return answer;
    });
    expect(asked).toStartWith(question);
    expect(args.compile).toBe(expected);
  }
  const given: CliArgs = { _: ["new", "app"], compile: true };
  await askCompile(given, async () => {
    throw new Error("must not ask");
  });
  expect(given.compile).toBe(true);
});
