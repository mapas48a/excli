import { expect, test } from "bun:test";
import { mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { scaffold, type ScaffoldOptions } from "./index.js";

const base: ScaffoldOptions = {
  lang: "ts",
  arch: "mvc",
  orm: "none",
  db: "",
  validation: "zod",
  pm: "npm",
  agents: ["agents-md", "claude", "cursor", "copilot"],
  cjs: false,
  force: false,
  dryRun: false,
  install: false,
  git: false,
};

async function generate(
  options: Partial<ScaffoldOptions>,
): Promise<Map<string, string>> {
  const directory = mkdtempSync(join(tmpdir(), "excli-compile-"));
  const root = join(directory, "app");
  try {
    await scaffold(root, { ...base, ...options });
    const files = new Map<string, string>();
    const visit = (current: string): void => {
      for (const entry of readdirSync(current, { withFileTypes: true })) {
        const path = join(current, entry.name);
        if (entry.isDirectory()) visit(path);
        else files.set(relative(root, path), readFileSync(path, "utf8"));
      }
    };
    visit(root);
    return files;
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

test("AC-scaffold-08: compile adds the script, ignore rule, config and notes", async () => {
  for (const arch of ["mvc", "mvvm", "sdd", "layered"] as const)
    for (const [lang, cjs] of [
      ["ts", false],
      ["js", false],
      ["js", true],
    ] as const) {
      const files = await generate({ arch, lang, cjs, compile: true });
      const scripts = JSON.parse(files.get("package.json")!).scripts;
      expect(scripts.compile).toBe("excli compile");
      expect(JSON.parse(files.get("package.json")!).devDependencies["@mapache47/excli"]).toBe("^0.2.0");
      expect(files.has(`src/server.${lang}`)).toBe(true);
      expect(files.get(".gitignore")!.split("\n")).toContain("bin/");
      expect(JSON.parse(files.get("excli.json")!).compile).toBe(true);
      for (const name of ["AGENTS.md", "CLAUDE.md"]) {
        const line = files
          .get(name)!
          .split("\n")
          .find((text) => text.includes("run compile"));
        expect(line).toContain("standalone binary");
        expect(line).toContain("Bun >= 1.5");
        expect(line).toContain("excli compile");
        expect(line).toContain(".env");
        expect(line).toContain("current directory");
      }
    }
});

test("AC-scaffold-09: without compile the output is unchanged", async () => {
  for (const options of [
    {},
    { lang: "js", cjs: true, pm: "pnpm" },
    { arch: "layered", orm: "drizzle", db: "sqlite", pm: "bun" },
  ] as Partial<ScaffoldOptions>[]) {
    const off = await generate(options);
    expect(await generate({ ...options, compile: false })).toEqual(off);
    const on = await generate({ ...options, compile: true });
    expect([...on.keys()].sort()).toEqual([...off.keys()].sort());
    const changed = [...on.keys()].filter((key) => on.get(key) !== off.get(key));
    expect(changed.sort()).toEqual([
      ".claude/skills/excli-dev/SKILL.md",
      ".cursor/rules/excli.mdc",
      ".github/copilot-instructions.md",
      ".gitignore",
      "AGENTS.md",
      "CLAUDE.md",
      "excli.json",
      "package.json",
    ]);
    for (const [path, content] of off) {
      expect(content).not.toContain("run compile");
      if (path === ".gitignore") expect(content).not.toContain("bin/");
      if (path === "excli.json")
        expect(JSON.parse(content)).not.toHaveProperty("compile");
      if (path === "package.json")
        expect(JSON.parse(content).scripts).not.toHaveProperty("compile");
    }
    for (const name of ["AGENTS.md", "CLAUDE.md", ".claude/skills/excli-dev/SKILL.md", ".cursor/rules/excli.mdc", ".github/copilot-instructions.md"]) {
      expect(on.get(name)!.startsWith(off.get(name)!)).toBe(true);
      const added = on.get(name)!.slice(off.get(name)!.length).trim();
      expect(added.split("\n").length).toBeGreaterThan(0);
      expect(added).toContain("run compile");
    }
  }
});
