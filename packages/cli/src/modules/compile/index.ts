import { existsSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { spawn } from "node:child_process";
import { canCompile, detectBun } from "../doctor/index.js";
import type { Detection } from "../detect/index.js";

export type CompileCommand = { command: string; args: string[] };
export type CompilePlan = { commands: CompileCommand[]; output: string; schemaHint?: string; ormHint?: string; dryRun: boolean };
export type CompileOptions = {
  detection: Detection; bun?: string | null; platform?: string; outfile?: string;
  noAot?: boolean; target?: string; passthrough?: string[]; dryRun?: boolean;
};
function serverEntry(d: Detection): string {
  const configured = [join(d.root, "excli.json"), join(d.root, "package.json")].flatMap((file) => {
    try {
      const data = JSON.parse(readFileSync(file, "utf8"));
      const scripts = data.scripts && typeof data.scripts === "object" ? data.scripts : {};
      const values = file.endsWith("excli.json")
        ? [data.serverEntry, data.entry]
        : [data.excli?.serverEntry, data.excli?.entry, data.serverEntry, data.entry, scripts.dev, scripts.start];
      return values.flatMap((value) => {
        if (typeof value !== "string") return [];
        const match = value.match(/(?:^|\s)(?:\.\/)?(src\/server\.[cm]?[jt]s?)(?:\s|$)/);
        return match ? [match[1]!] : [];
      });
    } catch { return []; }
  });
  const choices = [...configured, ...["ts", "js"].flatMap((ext) => [`src/server.${ext}`]), ...["ts", "js"].map((ext) => `src/index.${ext}`)];
  const selected = choices.find((path) => existsSync(resolve(d.root, path)));
  return selected || "";
}
export function planCompile(options: CompileOptions): CompilePlan {
  const { detection: d } = options;
  if (!d.hasPackage || !d.isExpress) throw new Error("Not an Express project. Run excli compile from an Express project directory.");
  const entry = serverEntry(d);
  if (!entry) throw new Error("No server entry found (expected src/server.ts|js or src/index.ts|js).");
  const bun = options.bun === undefined ? detectBun() : options.bun;
  if (!canCompile(bun)) throw new Error(`excli compile needs Bun >= 1.5 (found ${bun || "not installed"}). Run: bun upgrade`);
  if (options.target && !options.noAot) throw new Error("--target requires --no-aot (cross-compilation requires a JIT executable).");
  const platform = options.platform || process.platform;
  const output = options.outfile || (platform === "win32" ? "bin/server.exe" : "bin/server");
  const commands: CompileCommand[] = [];
  if (d.orm === "prisma") {
    const command = d.pm === "npm" ? "npm" : d.pm === "pnpm" ? "pnpm" : "bunx";
    const args = d.pm === "npm" ? ["exec", "--", "prisma", "generate"] : d.pm === "pnpm" ? ["exec", "prisma", "generate"] : ["prisma", "generate"];
    commands.push({ command, args });
  }
  commands.push({ command: "bun", args: ["build", "--compile", ...(options.noAot ? [] : ["--aot"]), entry, "--outfile", output, ...(options.target ? ["--target", options.target] : []), ...(options.passthrough || [])] });
  const schemaHint = d.orm === "prisma" || d.orm === "drizzle" ? `${d.pm} run db:push` : undefined;
  const ormHint = d.orm === "typeorm" ? "TypeORM synchronizes the schema on startup."
    : d.orm === "mongoose" ? "Start MongoDB with docker compose up -d or set DATABASE_URL."
    : undefined;
  return { commands, output, schemaHint, ormHint, dryRun: options.dryRun === true };
}
export async function executeCompile(plan: CompilePlan, write: (text: string) => void = (text) => process.stdout.write(text)): Promise<number> {
  for (const item of plan.commands) {
    if (plan.dryRun) { write(`${item.command} ${item.args.join(" ")}\n`); continue; }
    const code = await new Promise<number>((resolveCode, reject) => {
      const child = spawn(item.command, item.args, { cwd: process.cwd(), stdio: "inherit", shell: false });
      child.once("error", reject);
      child.once("close", (status) => resolveCode(status ?? 1));
    });
    if (code !== 0) return code;
  }
  if (!plan.dryRun) {
    const path = resolve(plan.output);
    const size = existsSync(path) ? statSync(path).size : 0;
    write(`Created ${plan.output} (${size} bytes)\n`);
    if (plan.schemaHint) write(`Apply the schema before the first run: ${plan.schemaHint}\n`);
    if (plan.ormHint) write(`${plan.ormHint}\n`);
    write(".env and relative paths resolve from the current directory\n");
  }
  return 0;
}
