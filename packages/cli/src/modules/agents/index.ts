export type AgentFileMap = Map<string, string>;
export function folderMapFromPaths(paths: Iterable<string>): string {
  const directories = new Set<string>();
  for (const path of paths) {
    const normalized = path.replaceAll("\\", "/");
    if (
      [
        ".claude/",
        ".cursor/",
        ".github/",
        ".git/",
        "node_modules/",
        "dist/",
        "src/generated/",
      ].some((prefix) => normalized.startsWith(prefix))
    )
      continue;
    const parts = normalized.split("/");
    parts.pop();
    for (let index = 1; index <= parts.length; index++)
      directories.add(parts.slice(0, index).join("/"));
  }
  return [...directories]
    .sort()
    .map((path) => `- ${path}/`)
    .join("\n");
}
export function agentFiles(
  selected: string[],
  arch: string,
  lang: string,
  orm: string,
  validation: string,
  pm: string,
  folderMap?: string,
  compilePm?: string,
): AgentFileMap {
  const files: AgentFileMap = new Map();
  if (selected.includes("none")) return files;
  const stack = `Express ${lang}, ${arch}, ${orm}, ${validation}`;
  const runner =
    pm === "bun"
      ? "bunx @mapache47/excli"
      : pm === "pnpm"
        ? "pnpm dlx @mapache47/excli"
        : "npx @mapache47/excli";
  const tree =
    folderMap ||
    (arch === "mvc"
      ? "controllers, services, models, routes"
      : arch === "mvvm"
        ? "controllers, viewmodels, views, models, routes"
        : arch === "sdd"
          ? "modules/<resource>, specs"
          : "domain, application, infrastructure/db, interfaces/http");
  const database =
    orm === "mongoose"
      ? "Start MongoDB with docker compose up -d; configure DATABASE_URL in .env."
      : orm === "none"
        ? "The example repository is in memory; persistence resets on restart."
        : orm === "typeorm"
          ? "Configure DATABASE_URL in .env. Start external services with docker compose up -d when using a server database."
          : `Configure DATABASE_URL in .env; use ${pm} run db:push for the local schema. Start external services with docker compose up -d when using a server database.`;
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
    ...(lang === "ts" ? ["interface"] : []),
    "class",
    "resource",
    "test",
  ];
  const standalone =
    lang === "ts"
      ? ` Use ${runner} g interface user-dto and ${runner} g class mailer for standalone types; they are exported from the package entry.`
      : ` Use ${runner} g class mailer for standalone types; classes are exported from the package entry.`;
  const specHint =
    arch === "sdd" ? `${runner} g spec <new-name>` : `${runner} g spec posts`;
  const body = `# Project instructions\n\nStack: ${stack}.\n\n## Folder map\n${tree}\nTests live in src/test/.${arch === "sdd" ? " Specifications live in specs/." : ""}\n\n## Naming\nUse lowercase kebab-case for names and paths. Resources use plural collection names, for example posts or billing/invoices.\n\n## Generation\nUse ${runner} g resource posts for a complete route, controller, schema, test, and repository wiring. Available types: ${types.join(", ")}.${standalone} Use ${specHint} for the specification.\n\n## Verify changes\nRun ${pm} run typecheck, ${pm} run build, and ${pm} run test. ${database}\n\nKeep secrets out of source control; set PORT and database credentials in .env.\n${arch === "sdd" ? "\n## SDD workflow\nRead and update a matching file in specs/, write a failing test in src/test/, implement the change, then run typecheck, build, and tests.\n" : ""}`;
  const compileNote = compilePm
    ? `\n\`${compilePm} run compile\` (= \`excli compile\`) builds a standalone binary (Bun >= 1.5); .env and relative paths resolve from the current directory.${orm === "prisma" || orm === "drizzle" ? ` Apply the schema before the first run with \`${compilePm} run db:push\`.` : ""}\n`
    : "";
  if (selected.includes("agents-md") || selected.includes("claude"))
    files.set("AGENTS.md", body + compileNote);
  if (selected.includes("claude")) {
    files.set(
      "CLAUDE.md",
      `# Claude Code project guidance\n\nFollow [AGENTS.md](./AGENTS.md) as the project contract.\n\nUse the documented excli generator for new routes, resources, and components.\n\nBefore finishing, run the project's typecheck and tests; report the results.\n\nPlan schema changes, inspect generated diffs, and verify persistence after migrations.\n${compileNote}`,
    );
    files.set(
      ".claude/skills/excli-dev/SKILL.md",
      `---\nname: excli-dev\ndescription: Build and verify this Express project's API resources and persistence layer.\n---\n\n${body}${compileNote}\n`,
    );
  }
  if (selected.includes("cursor"))
    files.set(
      ".cursor/rules/excli.mdc",
      `---\ndescription: excli project conventions\nglobs: "**/*"\nalwaysApply: true\n---\n\n${body}${compileNote}\n`,
    );
  if (selected.includes("copilot"))
    files.set(".github/copilot-instructions.md", body + compileNote);
  return files;
}
