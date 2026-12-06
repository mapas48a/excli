import { readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import type { Detection } from "../detect/index.js";

export type ParsedImport = {
  source: string;
  imported: string;
  local: string;
};

export function parsedImports(source: string): ParsedImport[] {
  const imports: ParsedImport[] = [];
  const patterns = [
    /import\s*\{([^}]+)\}\s*from\s*['"]([^'"]+)['"]/g,
    /(?:const|let)\s*\{([^}]+)\}\s*=\s*require\(\s*['"]([^'"]+)['"]\s*\)/g,
  ];
  for (const pattern of patterns) {
    for (const match of source.matchAll(pattern)) {
      for (const raw of match[1]!.split(",")) {
        const [importedPart, aliasPart] = raw.trim().split(/\s+as\s+|\s*:\s*/);
        if (!importedPart) continue;
        imports.push({
          source: match[2]!,
          imported: importedPart.trim(),
          local: (aliasPart || importedPart).trim(),
        });
      }
    }
  }
  return imports;
}

export function exportedNames(source: string): Set<string> {
  const names = new Set<string>();
  for (const match of source.matchAll(
    /\bexport\s+(?:async\s+)?(?:const|let|var|function|class|type|interface|enum)\s+([\p{ID_Start}_$][\p{ID_Continue}$]*)/gu,
  ))
    names.add(match[1]!);
  for (const match of source.matchAll(/\bexport\s*\{([^}]+)\}/g))
    for (const name of match[1]!.split(","))
      names.add(name.trim().split(/\s+as\s+/)[0]!);
  for (const match of source.matchAll(/module\.exports\s*=\s*\{([^}]+)\}/g))
    for (const name of match[1]!.split(","))
      names.add(name.trim().split(/\s*:\s*/)[0]!);
  for (const match of source.matchAll(
    /(?:module\.)?exports\.([\p{ID_Start}_$][\p{ID_Continue}$]*)\s*=/gu,
  ))
    names.add(match[1]!);
  return names;
}

export function isFile(path: string): boolean {
  try {
    return statSync(path).isFile();
  } catch {
    return false;
  }
}

export function localImportTarget(
  from: string,
  specifier: string,
  files: Map<string, string>,
): string | undefined {
  const target = resolve(dirname(from), specifier);
  const candidates = [
    target,
    `${target}.ts`,
    `${target}.js`,
    `${target}.mjs`,
    `${target}.cjs`,
    target.replace(/\.m?js$/i, ".ts"),
    target.replace(/\.ts$/i, ".js"),
    join(target, "index.ts"),
    join(target, "index.js"),
  ];
  return candidates.find(
    (candidate) => files.has(candidate) || isFile(candidate),
  );
}

export function validatePlan(
  files: Map<string, string>,
  _anchoredEdits: Set<string>,
  d: Detection,
): void {
  for (const [path, content] of files) {
    const source = content;
    const bindings = parsedImports(source);
    const seen = new Set<string>();
    for (const binding of bindings) {
      if (seen.has(binding.local))
        throw new Error(
          `Duplicate imported identifier ${binding.local} in ${relative(d.root, path)}`,
        );
      seen.add(binding.local);
    }
    const imports = source.matchAll(
      /(?:from\s*|import\s*\(\s*|require\(\s*)['"](\.{1,2}\/[^'"]+)['"]/g,
    );
    for (const match of imports) {
      const target = localImportTarget(path, match[1]!, files);
      if (!target)
        throw new Error(
          `Planned import does not resolve: ${relative(d.root, path)} -> ${match[1]}`,
        );
    }
    for (const binding of bindings) {
      if (!binding.source.startsWith("./") && !binding.source.startsWith("../"))
        continue;
      const target = localImportTarget(path, binding.source, files);
      if (!target) continue;
      const targetContent = files.get(target) ?? readFileSync(target, "utf8");
      if (!exportedNames(targetContent).has(binding.imported))
        throw new Error(
          `Planned import ${binding.imported} is not exported by ${relative(d.root, target)}`,
        );
    }
  }
}
