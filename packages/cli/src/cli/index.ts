#!/usr/bin/env node
import { parseArgs, type CliArgs } from "./args.js";
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
import { detect } from "../modules/detect/index.js";
import { catalog, versions } from "../modules/catalog/index.js";
import { scaffold, type ScaffoldOptions } from "../modules/scaffold/index.js";
import { generateComponent } from "../modules/generate/index.js";
import { doctorReport } from "../modules/doctor/index.js";
import { planAdd } from "../modules/add/index.js";
import { formatGeneratedFiles } from "../shared/format.js";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join, relative, sep } from "node:path";
import { displayPath } from "../shared/paths.js";
import { folderMapFromPaths } from "../modules/agents/index.js";
import { executeCompile, planCompile } from "../modules/compile/index.js";
const currentVersion = versions.excli;
export function helpText(command?: string): string {
  const global = `excli — Express project scaffolding

Project commands
  new <name> [options]          Create a project
  add <orm|validation|agents>   Add a project layer
  doctor [--json]               Inspect the current project
  compile [options]             Build a standalone Bun executable

Code generation
  g|generate <type> <name>      Generate a component
  new component <type> <name>   Generate a component

Discovery
  templates [--json]            List presets and layers

Global options
  -h, --help  -v, --version  --dry-run  --json
  See excli new --help and excli g --help for command-specific options.

Examples
  excli new api --arch mvc --lang ts --validation zod
  excli g controller users --dry-run
  excli new component interface user-dto --name user-dto
`;
  const componentTypes =
    "controller, service, route, model, middleware, schema, repository, viewmodel, view, spec, interface, class, resource, test";
  const generateHelp = `Usage: excli g <type> <name> [options]

Generate a component inside the detected Express project. Aliases: generate, new component.

Types
  ${componentTypes}

Options
  --name, -name, -n <name>  Set the component name
  --path <path>            Output path for interfaces and classes
  --flat                   Put generated components in the architecture layer folder
  --no-barrel               Do not create a component index barrel
  --no-export               Do not export interfaces/classes from the package entry
  --force-detect            Continue when Express is not detected
  --force                   Replace generated files
  --dry-run                 Show planned files without writing
  -h, --help                Show this help

Examples
  excli g controller users
  excli g resource billing/invoices --dry-run
  excli g service users/profile --flat
  excli new component interface user-dto
`;
  const newHelp = `Usage: excli new <project-name> [options]

Create an Express project by combining architecture, language, ORM, validation, and agent layers.
Use "excli new component <type> <name>" to generate code in an existing project.

Options
  --template <id>                   Select a named preset
  --lang ts|js                      Select TypeScript or JavaScript
  --arch mvc|mvvm|sdd|layered        Select the application architecture
  --orm none|prisma|drizzle|typeorm|mongoose
  --db postgres|mysql|sqlite|mongodb Select the ORM database
  --validation none|zod|valibot|joi|class-validator
  --agents <list>                   Select agents-md, claude, cursor, copilot, or none
  --pm npm|pnpm|bun                 Select the package manager
  --install / --no-install          Install or skip project dependencies
  --git / --no-git                  Initialize or skip a git repository
  --force                           Replace files in a non-empty destination
  --yes                             Accept defaults without prompting
  --dry-run                         Show planned files without writing
  --compile                         Add a standalone binary script (Bun >= 1.5)
  --cjs                             Alias for --module cjs
  --module esm|cjs                  Select JavaScript module output
  -h, --help                        Show this help

Examples
  excli new api --arch mvc --lang ts --validation zod
  excli new api --arch layered --orm prisma --db postgres --validation valibot
  excli new web-api --lang js --module cjs --orm drizzle --db sqlite
  excli new component resource billing/invoices
`;
  const commands: Record<string, string> = {
    new: newHelp,
    generate: generateHelp,
    g: generateHelp,
    templates:
      "Usage: excli templates [--json]\n\nList presets and supported layers.\n\nOptions\n  --json  Print machine-readable preset and layer data\n  -h, --help  Show this help\n\nExamples\n  excli templates\n  excli templates --json\n",
    add: "Usage: excli add <orm|validation|agents> <value> [options]\n\nApply a project layer to the detected Express project. Validation changes that cannot be wired safely are refused with a scaffold hint.\n\nOptions\n  --force  Allow replacing generated application files\n  --dry-run  Show planned changes\n  --no-install  Do not install changed dependencies\n  -h, --help  Show this help\n\nExamples\n  excli add orm prisma --force\n  excli add agents claude,cursor\n",
    doctor:
      "Usage: excli doctor [--json]\n\nInspect project detection and report CLI or project problems.\n\nOptions\n  --json  Print machine-readable diagnostics\n  -h, --help  Show this help\n\nExamples\n  excli doctor\n  excli doctor --json\n",
  };
  commands.compile = "Usage: excli compile [options] [-- <bun flags>]\n\nBuild the Express server as a standalone executable.\n\nOptions\n  --outfile <path>  Output path (default bin/server)\n  --no-aot          Build a JIT executable; required for cross-compilation\n  --target <target>  Bun target (requires --no-aot)\n  --dry-run         Print commands without running them\n  -h, --help        Show this help\n";
  return command ? commands[command] || global : global;
}
function printFiles(files: string[]): void {
  for (const item of files) {
    const match = /^(Would write|Created|Updated|Unchanged) (.*)$/.exec(item);
    if (match) console.log(`${match[1]} ${displayPath(match[2]!)}`);
    else console.log(item);
  }
}
function projectFiles(root: string): string[] {
  const files: string[] = [];
  function visit(directory: string): void {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      if (
        entry.isDirectory() &&
        [".git", "node_modules", "dist"].includes(entry.name)
      )
        continue;
      const path = join(directory, entry.name);
      if (entry.isDirectory()) visit(path);
      else files.push(relative(root, path).split(sep).join("/"));
    }
  }
  visit(root);
  return files;
}
function bool(a: CliArgs, key: string, def = false): boolean {
  return typeof a[key] === "boolean" ? (a[key] as boolean) : def;
}
function text(a: CliArgs, key: string, fallback: string): string {
  const v = a[key];
  return typeof v === "string" ? v : fallback;
}
function scaffoldOptions(a: CliArgs): ScaffoldOptions {
  const cjs = bool(a, "cjs") || text(a, "module", "") === "cjs";
  const pm = text(a, "pm", detect().pm);
  if (!["npm", "pnpm", "bun"].includes(pm))
    throw new Error(`Unsupported package manager: ${pm}`);
  const agents = text(a, "agents", "agents-md,claude")
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);
  const valid = ["agents-md", "claude", "cursor", "copilot", "none"];
  for (const id of agents)
    if (!valid.includes(id)) throw new Error(`Unknown agent selection: ${id}`);
  const orm = text(a, "orm", "none");
  const defaultDb =
    orm === "mongoose"
      ? "mongodb"
      : ["prisma", "drizzle", "typeorm"].includes(orm)
        ? "sqlite"
        : orm === "none"
          ? ""
          : "postgres";
  return {
    lang: text(a, "lang", "ts") as ScaffoldOptions["lang"],
    arch: text(a, "arch", "mvc") as ScaffoldOptions["arch"],
    orm: orm as ScaffoldOptions["orm"],
    db: text(a, "db", defaultDb),
    validation: text(a, "validation", "zod") as ScaffoldOptions["validation"],
    pm: pm as ScaffoldOptions["pm"],
    agents,
    cjs,
    force: bool(a, "force"),
    dryRun: bool(a, "dry-run"),
    install: !bool(a, "no-install") && !bool(a, "dry-run"),
    git: !bool(a, "no-git"),
    template: text(a, "template", "") || undefined,
    compile: bool(a, "compile"),
  };
}
const commonFlags = ["help", "h", "version", "v", "dry-run", "json"];
const flagsByCommand: Record<string, string[]> = {
  new: [
    ...commonFlags,
    "yes",
    "force",
    "template",
    "lang",
    "arch",
    "orm",
    "db",
    "validation",
    "pm",
    "agents",
    "install",
    "no-install",
    "git",
    "no-git",
    "cjs",
    "module",
    "compile",
    "name",
    "n",
    "flat",
    "no-barrel",
    "no-export",
    "force-detect",
    "path",
  ],
  g: [
    ...commonFlags,
    "force",
    "dry-run",
    "name",
    "n",
    "flat",
    "no-barrel",
    "no-export",
    "force-detect",
    "no-wiring",
    "path",
  ],
  generate: [
    ...commonFlags,
    "force",
    "dry-run",
    "name",
    "n",
    "flat",
    "no-barrel",
    "no-export",
    "force-detect",
    "no-wiring",
    "path",
  ],
  add: [...commonFlags, "force", "no-install"],
  templates: commonFlags,
  doctor: commonFlags,
  compile: [...commonFlags, "outfile", "no-aot", "target", "passthrough"],
};
function validateOptions(cmd: string | undefined, args: CliArgs): void {
  const normalized = cmd && ["init", "create"].includes(cmd) ? "new" : cmd;
  const allowed = new Set(
    normalized ? flagsByCommand[normalized] || commonFlags : commonFlags,
  );
  for (const key of Object.keys(args)) {
    if (key === "_" || allowed.has(key)) continue;
    throw new Error(`unknown option --${key}`);
  }
  const count = args._.length;
  const positionalCommand = args._[0];
  if (["new", "init", "create"].includes(positionalCommand || "")) {
    if (args._[1] === "component" || args._[1] === "c") {
      if (count > 4)
        throw new Error(`Unexpected positional argument: ${args._[4]}`);
    } else if (count > 2)
      throw new Error(`Unexpected positional argument: ${args._[2]}`);
  } else if (["g", "generate"].includes(positionalCommand || "")) {
    if (count > 3)
      throw new Error(`Unexpected positional argument: ${args._[3]}`);
  } else if (positionalCommand === "add") {
    if (count > 3)
      throw new Error(`Unexpected positional argument: ${args._[3]}`);
  } else if (count > 1 && positionalCommand !== "--")
    throw new Error(`Unexpected positional argument: ${args._[1]}`);
}
function applyTemplate(args: CliArgs): void {
  const id = text(args, "template", "");
  if (!id) return;
  const template = catalog.templates.find((item) => item.id === id);
  if (!template) throw new Error(`Unknown or invalid template: ${id}`);
  args.arch = template.selection.arch;
  args.lang = template.selection.lang;
  args.orm = template.selection.orm;
  args.validation = template.selection.validation;
  if (template.selection.db) args.db = template.selection.db;
}
async function chooseTemplate(args: CliArgs): Promise<void> {
  if (!stdin.isTTY || bool(args, "yes")) return;
  const prompt = createInterface({ input: stdin, output: stdout });
  try {
    while (!args._[1]) {
      const name = (
        await prompt.question("Project name (Enter to use current directory): ")
      ).trim();
      if (name) args._[1] = name;
      else
        console.log(
          'Enter a project name, or use "." explicitly for the current directory.',
        );
    }
    if (!args.template) {
      console.log("Templates");
      for (const item of catalog.templates)
        console.log(`  ${item.id} — ${item.description}`);
      const id = (
        await prompt.question("Template id (Enter for custom setup): ")
      ).trim();
      if (id) args.template = id;
    }
    if (args.template) {
      const preset = catalog.templates.find((x) => x.id === args.template);
      if (!preset)
        throw new Error(`Unknown or invalid template: ${args.template}`);
      for (const [key, selected] of [
        ["lang", preset.selection.lang],
        ["arch", preset.selection.arch],
        ["orm", preset.selection.orm],
        ["validation", preset.selection.validation],
        ["db", preset.selection.db],
      ] as const) {
        if (args[key] !== undefined && args[key] !== selected)
          throw new Error(
            `--template ${args.template} conflicts with --${key} ${String(args[key])}`,
          );
      }
      applyTemplate(args);
    }
    const ask = async (
      key: string,
      label: string,
      choices: string[],
      fallback: string,
    ) => {
      if (args[key] !== undefined) return;
      args[key] = await selectAnswer(label, choices, fallback, () =>
        prompt.question(`${label} (${choices.join("|")}) [${fallback}]: `),
      );
    };
    await ask("lang", "Language", ["ts", "js"], "ts");
    await ask("arch", "Architecture", ["mvc", "mvvm", "sdd", "layered"], "mvc");
    await ask(
      "orm",
      "ORM",
      ["none", "prisma", "drizzle", "typeorm", "mongoose"],
      "none",
    );
    const orm = text(args, "orm", "none"),
      defaultDb =
        orm === "mongoose"
          ? "mongodb"
          : ["prisma", "drizzle", "typeorm"].includes(orm)
            ? "sqlite"
            : "";
    if (orm !== "none")
      await ask(
        "db",
        "Database",
        ["sqlite", "postgres", "mysql", "mongodb"],
        defaultDb,
      );
    await ask(
      "validation",
      "Validation",
      ["none", "zod", "valibot", "joi", "class-validator"],
      "zod",
    );
    await ask("pm", "Package manager", ["npm", "pnpm", "bun"], detect().pm);
    await ask(
      "agents",
      "Agent files",
      ["agents-md,claude", "cursor", "copilot", "none"],
      "agents-md,claude",
    );
    if (args.install === undefined && args["no-install"] === undefined) {
      const install = (
        await prompt.question("Install dependencies? (Y/n) [Y]: ")
      )
        .trim()
        .toLowerCase();
      if (install === "n" || install === "no") args["no-install"] = true;
    }
    if (args.git === undefined && args["no-git"] === undefined) {
      const git = (await prompt.question("Initialize git? (Y/n) [Y]: "))
        .trim()
        .toLowerCase();
      if (git === "n" || git === "no") args["no-git"] = true;
    }
    await askCompile(args, (question) => prompt.question(question));
  } finally {
    prompt.close();
  }
}
export async function askCompile(
  args: CliArgs,
  ask: (question: string) => Promise<string>,
): Promise<void> {
  if (args.compile !== undefined) return;
  const answer = (
    await ask("Add a standalone binary script (Bun 1.5 AOT)? (y/N) [N]: ")
  )
    .trim()
    .toLowerCase();
  if (answer === "y" || answer === "yes") args.compile = true;
}
export async function selectAnswer(
  label: string,
  choices: string[],
  fallback: string,
  ask: () => Promise<string>,
): Promise<string> {
  while (true) {
    const value = (await ask()).trim();
    if (!value) return fallback;
    if (choices.includes(value)) return value;
    console.log(`Choose one of: ${choices.join(", ")}`);
  }
}
async function doAdd(
  kind: string,
  value: string | boolean | undefined,
  dryRun = false,
  force = false,
  noInstall = false,
): Promise<void> {
  const d = detect();
  if (!d.hasPackage)
    throw new Error(
      "No package.json found in this directory or any parent directory.",
    );
  if (!d.isExpress)
    throw new Error(
      "No Express project detected. Run this inside an Express project.",
    );
  if (!["orm", "validation", "agents"].includes(kind))
    throw new Error(`Unsupported layer type: ${kind}`);
  if (kind === "orm" && typeof value !== "string")
    throw new Error("Usage: excli add orm <prisma|drizzle|typeorm|mongoose>");
  if (kind === "agents" && value === "none")
    throw new Error(
      "Choose one or more agent files, or omit the command to keep the existing selection.",
    );
  const configPath = join(d.root, "excli.json"),
    config = existsSync(configPath)
      ? (JSON.parse(readFileSync(configPath, "utf8")) as Record<
          string,
          unknown
        >)
      : {
          lang: d.lang,
          arch: d.arch,
          orm: d.orm,
          validation: d.validation,
          sourceRoot: d.sourceRoot,
          entry: d.entry,
        };
  const requested =
    typeof value === "string"
      ? value
      : kind === "agents"
        ? "agents-md"
        : "none";
  if (kind === "orm" && String(config.orm || "none") === requested) {
    console.log(`Already configured: ${kind} ${requested}`);
    return;
  }
  if (kind === "validation" && requested === "none")
    throw new Error(
      "Adding validation none does not remove the configured validation layer; scaffold with --validation none instead.",
    );
  if (kind === "validation" && requested !== "none")
    throw new Error(
      "Adding validation alone cannot safely wire the existing controller; scaffold with --validation to apply it.",
    );
  const pkgPath = join(d.root, "package.json"),
    manifest = JSON.parse(readFileSync(pkgPath, "utf8")) as Record<
      string,
      unknown
    >;
  const plan = planAdd({
    config,
    manifest,
    kind: kind as "orm" | "validation" | "agents",
    value: requested,
    module: d.module,
    force: force || dryRun,
    folderMap:
      kind === "agents" ? folderMapFromPaths(projectFiles(d.root)) : undefined,
  });
  await formatGeneratedFiles(plan.files);
  if (kind === "agents")
    for (const [path, content] of plan.files) {
      const full = join(d.root, path);
      if (existsSync(full) && readFileSync(full, "utf8") === content)
        plan.files.delete(path);
    }
  if (dryRun) {
    console.log(`Would update ${displayPath(configPath, d.root)}`);
    console.log(`Would update ${displayPath(pkgPath, d.root)}`);
    for (const path of plan.files.keys()) {
      const full = join(d.root, path);
      console.log(
        `Would ${existsSync(full) ? "update" : "create"} ${displayPath(full, d.root)}`,
      );
    }
    return;
  }
  for (const path of plan.files.keys()) {
    const full = join(d.root, path);
    if (existsSync(full) && !force)
      throw new Error(
        `Refusing to overwrite ${displayPath(full, d.root)}; use --force`,
      );
  }
  const { atomicWrite } = await import("../shared/fs.js");
  if (force)
    for (const file of [configPath, pkgPath])
      if (existsSync(file))
        atomicWrite(`${file}.excli-bak`, readFileSync(file, "utf8"));
  atomicWrite(configPath, JSON.stringify(plan.config, null, 2) + "\n");
  atomicWrite(pkgPath, JSON.stringify(plan.manifest, null, 2) + "\n");
  for (const [path, content] of plan.files) {
    const full = join(d.root, path),
      existed = existsSync(full);
    if (existed && force)
      atomicWrite(`${full}.excli-bak`, readFileSync(full, "utf8"));
    atomicWrite(full, content);
    console.log(
      `${existed ? "Updated" : "Created"} ${displayPath(full, d.root)}`,
    );
  }
  if (kind !== "agents" && requested !== "none" && !noInstall) {
    const args =
      d.pm === "npm" ? ["install", "--no-audit", "--no-fund"] : ["install"];
    const r = spawnSync(d.pm, args, { cwd: d.root, stdio: "ignore" });
    if (r.status !== 0) throw new Error(`${d.pm} install failed`);
  }
  console.log(
    `Added ${kind}: ${requested}${kind === "orm" ? "; replaced the example API layer and connected repository persistence" : ""}`,
  );
}
export async function run(argv = process.argv.slice(2)): Promise<void> {
  const a = parseArgs(argv),
    cmd = a._[0];
  validateOptions(cmd, a);
  if (a.help || a.h) {
    console.log(
      ["new", "init", "create"].includes(cmd || "") &&
        ["component", "c"].includes(a._[1] || "")
        ? helpText("g")
        : helpText(a._[0]),
    );
    return;
  }
  if (a.version || a.v) {
    console.log(currentVersion);
    return;
  }
  if (!cmd) {
    console.log(helpText());
    return;
  }
  if (["new", "init", "create"].includes(cmd)) {
    if (a._[1] === "component" || a._[1] === "c") {
      const type = a._[2] || "",
        name = text(a, "name", a._[3] || "");
      if (!type || !name)
        throw new Error("Usage: excli new component <type> <name>");
      const result = await generateComponent(type, name, detect(), {
        force: bool(a, "force"),
        dryRun: bool(a, "dry-run"),
        flat: bool(a, "flat"),
        noBarrel: bool(a, "no-barrel"),
        noExport: bool(a, "no-export"),
        forceDetect: bool(a, "force-detect"),
        path: text(a, "path", "") || undefined,
      });
      printFiles(result.files);
      for (const h of result.hints) console.log(`Hint: ${h}`);
      return;
    }
    if (!a._[1] && !stdin.isTTY)
      throw new Error(
        "A project name is required when stdin is not a terminal.",
      );
    if (a.template) {
      const preset = catalog.templates.find((x) => x.id === a.template);
      if (!preset)
        throw new Error(`Unknown or invalid template: ${a.template}`);
      for (const [key, selected] of [
        ["lang", preset.selection.lang],
        ["arch", preset.selection.arch],
        ["orm", preset.selection.orm],
        ["validation", preset.selection.validation],
        ["db", preset.selection.db],
      ] as const) {
        if (a[key] !== undefined && a[key] !== selected)
          throw new Error(
            `--template ${a.template} conflicts with --${key} ${String(a[key])}`,
          );
      }
    }
    await chooseTemplate(a);
    applyTemplate(a);
    const result = await scaffold(a._[1] || ".", scaffoldOptions(a));
    printFiles(result.files);
    if (!bool(a, "dry-run")) console.log(`Next: ${result.next}`);
    return;
  }
  if (["g", "generate"].includes(cmd)) {
    const type = a._[1] || "",
      name = text(a, "name", a._[2] || "");
    if (!type || !name) throw new Error("Usage: excli g <type> <name>");
    const result = await generateComponent(type, name, detect(), {
      force: bool(a, "force"),
      dryRun: bool(a, "dry-run"),
      flat: bool(a, "flat"),
      noBarrel: bool(a, "no-barrel"),
      noExport: bool(a, "no-export"),
      forceDetect: bool(a, "force-detect"),
      path: text(a, "path", "") || undefined,
    });
    printFiles(result.files);
    for (const h of result.hints) console.log(`Hint: ${h}`);
    return;
  }
  if (["templates", "list", "ls"].includes(cmd)) {
    console.log(
      a.json
        ? JSON.stringify(
            {
              templates: catalog.templates.map((x) => ({
                id: x.id,
                name: x.name,
                description: x.description,
                tags: x.tags,
                stack: x.selection,
              })),
              layers: catalog.layers,
            },
            null,
            2,
          )
        : `Templates\n${catalog.templates.map((x) => `  ${x.id} — ${x.description} [${x.tags.join(", ")}]`).join("\n")}\n\nLayers\n  Language: ${catalog.layers.lang.join(", ")}\n  Architecture: ${catalog.layers.arch.join(", ")}\n  ORM: ${catalog.layers.orm.join(", ")}\n  Validation: ${catalog.layers.validation.join(", ")}`,
    );
    return;
  }
  if (cmd === "doctor") {
    const report = doctorReport(detect());
    console.log(
      a.json
        ? JSON.stringify(report, null, 2)
        : `Express project: ${report.isExpress ? "yes" : "no"}\nLanguage: ${report.lang}\nPackage manager: ${report.pm}\nArchitecture: ${report.arch}\nORM: ${report.orm}\nValidation: ${report.validation}\nEntry: ${report.entry}\nNode: ${report.node}\nBun: ${report.bun || "not detected"}\nProblems: ${report.problems.join("; ") || "none"}`,
    );
    if (report.problems.length) process.exitCode = 1;
    return;
  }
  if (cmd === "compile") {
    const plan = planCompile({ detection: detect(), outfile: text(a, "outfile", "") || undefined,
      noAot: bool(a, "no-aot"), target: text(a, "target", "") || undefined,
      dryRun: bool(a, "dry-run"), passthrough: Array.isArray(a.passthrough) ? a.passthrough as string[] : [] });
    const code = await executeCompile(plan);
    if (code) process.exitCode = code;
    return;
  }
  if (cmd === "add") {
    const kind = a._[1];
    if (!kind)
      throw new Error("Usage: excli add <orm|validation|agents> [value]");
    await doAdd(
      kind,
      a._[2],
      bool(a, "dry-run"),
      bool(a, "force"),
      bool(a, "no-install"),
    );
    return;
  }
  throw new Error(`Unknown command: ${cmd}. Run excli --help for commands.`);
}
