import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  rmdirSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { randomUUID } from "node:crypto";
import type { Detection } from "../detect/index.js";
import type { GenerateOptions, GenerationPlan } from "./types.js";

export function createdDirectories(path: string): string[] {
  const missing: string[] = [];
  let current = dirname(path);
  while (!existsSync(current)) {
    missing.push(current);
    const parent = dirname(current);
    if (parent === current) break;
    current = parent;
  }
  return missing.reverse();
}

export function applyGenerationPlan(
  plan: GenerationPlan,
  options: GenerateOptions,
  d: Detection,
): string[] {
  const outputs = [...plan.files.entries()].map(([path, content]) => {
    const exists = existsSync(path);
    if (exists && !plan.anchoredEdits.has(path) && !options.force)
      throw new Error(
        `Refusing to overwrite ${relative(d.root, path).split(sep).join("/")}; use --force`,
      );
    return {
      path,
      content,
      exists,
      unchanged: exists && readFileSync(path, "utf8") === content,
      temporary: `${path}.excli-${randomUUID()}.tmp`,
      backup: `${path}.excli-${randomUUID()}.bak`,
      movedOriginal: false,
      installed: false,
    };
  });
  const results = outputs.map(
    ({ path, exists, unchanged }) =>
      `${options.dryRun ? "Would write" : unchanged ? "Unchanged" : exists ? "Updated" : "Created"} ${path}`,
  );
  if (options.dryRun) return results;
  const createdDirs = new Set<string>();
  try {
    for (const output of outputs) {
      if (output.unchanged) continue;
      for (const dir of createdDirectories(output.path)) createdDirs.add(dir);
      mkdirSync(dirname(output.path), { recursive: true });
      writeFileSync(output.temporary, output.content);
    }
    for (const output of outputs) {
      if (output.unchanged) continue;
      if (existsSync(output.path)) {
        renameSync(output.path, output.backup);
        output.movedOriginal = true;
      }
      renameSync(output.temporary, output.path);
      output.installed = true;
    }
  } catch (error) {
    for (const output of [...outputs].reverse()) {
      try {
        if (output.installed && existsSync(output.path))
          unlinkSync(output.path);
        if (output.movedOriginal && existsSync(output.backup))
          renameSync(output.backup, output.path);
        if (existsSync(output.temporary)) unlinkSync(output.temporary);
      } catch {
        // Preserve the original write error while attempting every rollback.
      }
    }
    for (const dir of [...createdDirs].reverse()) {
      try {
        rmdirSync(dir);
      } catch {
        // Non-empty directories are retained only if rollback could not clear them.
      }
    }
    throw error;
  }
  for (const output of outputs) {
    if (output.movedOriginal && existsSync(output.backup))
      unlinkSync(output.backup);
    const marker = join(dirname(output.path), ".gitkeep");
    if (existsSync(marker)) rmSync(marker);
  }
  return results;
}
