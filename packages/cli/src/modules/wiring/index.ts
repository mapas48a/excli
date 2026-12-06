import { dirname, join, normalize, relative } from "node:path";
export function editMarker(
  content: string,
  marker: string,
  addition: string,
): string | undefined {
  const ending = content.includes("\r\n") ? "\r\n" : "\n",
    lines = content.split(/\r?\n/),
    at = lines.indexOf(marker);
  if (at < 0) return;
  const existing = lines.slice(at + 1);
  if (existing.includes(addition)) return content;
  const collected = [
    ...new Set([...existing.filter((x) => x.trim() !== ""), addition]),
  ].sort();
  return [...lines.slice(0, at + 1), ...collected].join(ending);
}
export function resolveEntry(
  pkg: Record<string, unknown>,
  sourceRoot: string,
  lang: "ts" | "js",
  configured?: string,
  tsconfig: Record<string, unknown> = {},
): string {
  const exports =
    pkg.exports && typeof pkg.exports === "object"
      ? (pkg.exports as Record<string, unknown>)
      : {};
  const dot = exports["."];
  const nested =
    dot && typeof dot === "object" ? (dot as Record<string, unknown>) : {};
  const raw =
    configured ||
    (typeof dot === "string"
      ? dot
      : typeof nested.import === "string"
        ? nested.import
        : typeof nested.default === "string"
          ? nested.default
          : typeof pkg.module === "string"
            ? pkg.module
            : typeof pkg.main === "string"
              ? pkg.main
              : `${sourceRoot}/index.${lang}`);
  const clean = raw.replace(/^\.\//, "").replace(/\\/g, "/"),
    compiler =
      tsconfig.compilerOptions && typeof tsconfig.compilerOptions === "object"
        ? (tsconfig.compilerOptions as Record<string, unknown>)
        : {};
  const outDir =
      typeof compiler.outDir === "string"
        ? normalize(compiler.outDir).replace(/\\/g, "/").replace(/^\.\//, "")
        : "dist",
    rootDir =
      typeof compiler.rootDir === "string"
        ? normalize(compiler.rootDir).replace(/\\/g, "/").replace(/^\.\//, "")
        : sourceRoot;
  if (clean === outDir || clean.startsWith(`${outDir}/`)) {
    const suffix = clean === outDir ? "" : clean.slice(outDir.length + 1);
    return join(rootDir, suffix.replace(/\.(m?js|cjs)$/i, `.${lang}`));
  }
  return clean;
}
export function exportSpecifier(
  entry: string,
  file: string,
  lang: "ts" | "js",
  module: "esm" | "cjs",
  nodeNext = true,
): string {
  const rel = relative(dirname(entry), file)
    .replace(/\\/g, "/")
    .replace(/\.(ts|js)$/, "");
  const spec = rel.startsWith(".") ? rel : `./${rel}`;
  return module === "esm" && (lang === "js" || nodeNext) ? `${spec}.js` : spec;
}
export function addExport(
  content: string,
  spec: string,
  module: "esm" | "cjs",
): string {
  const line =
    module === "cjs"
      ? `Object.assign(module.exports, require('${spec}'));`
      : `export * from '${spec}';`;
  const marker = "// excli:exports";
  const ending = content.includes("\r\n") ? "\r\n" : "\n";
  if (!content.includes(marker))
    content = content.trimEnd() + ending + marker + ending;
  const start = content.indexOf(marker) + marker.length;
  const before = content.slice(0, start),
    tail = content
      .slice(start)
      .split(/\r?\n/)
      .filter((s) => s.trim());
  if (tail.includes(line)) return content;
  const sorted = [...new Set([...tail, line])].sort();
  return `${before}${ending}${sorted.join(ending)}${ending}`;
}
export function routeWiring(
  content: string,
  importLine: string,
  mountLine: string,
): string | undefined {
  const marker = "// excli:routes";
  if (!content.includes(marker)) return;
  const ending = content.includes("\r\n") ? "\r\n" : "\n";
  let out = content;
  const parse = (line: string) => {
    const esm = /import\s*\{([^}]+)\}\s*from\s*['"]([^'"]+)['"]/.exec(line),
      cjs =
        /(?:const|let)\s*\{([^}]+)\}\s*=\s*require\(\s*['"]([^'"]+)['"]\s*\)/.exec(
          line,
        ),
      match = esm || cjs;
    if (!match) return;
    const items = match[1]!
      .split(",")
      .map((value) => value.trim())
      .filter(Boolean);
    return {
      source: match[2]!,
      items,
      cjs: Boolean(cjs),
      expression: match[0],
    };
  };
  const wanted = parse(importLine);
  const lines = out.split(/\r?\n/);
  const imports = lines.flatMap((line) => {
    const parsed = parse(line);
    return parsed ? [{ line, parsed }] : [];
  });
  const wantedIds = new Set(
    (wanted?.items || []).map((item) =>
      item
        .split(/\s+as\s+|\s*:\s*/)
        .at(-1)!
        .trim(),
    ),
  );
  const alreadyImported = imports.some(({ parsed }) =>
    parsed.items.some((item) =>
      wantedIds.has(
        item
          .split(/\s+as\s+|\s*:\s*/)
          .at(-1)!
          .trim(),
      ),
    ),
  );
  const samePath = imports.find(
    ({ parsed }) =>
      parsed.source === wanted?.source && parsed.cjs === wanted?.cjs,
  );
  if (wanted && !alreadyImported && samePath) {
    const seen = new Set(
      samePath.parsed.items.map((item) =>
        item
          .split(/\s+as\s+|\s*:\s*/)
          .at(-1)!
          .trim(),
      ),
    );
    const additions = wanted.items.filter(
      (item) =>
        !seen.has(
          item
            .split(/\s+as\s+|\s*:\s*/)
            .at(-1)!
            .trim(),
        ),
    );
    if (additions.length) {
      const combined = [...samePath.parsed.items, ...additions].join(", "),
        replacement = samePath.parsed.cjs
          ? `const { ${combined} } = require('${samePath.parsed.source}');`
          : `import { ${combined} } from '${samePath.parsed.source}';`;
      out = out.replace(samePath.parsed.expression, replacement);
    }
  } else if (!alreadyImported && !out.includes(importLine)) {
    let lastImport = -1;
    for (let index = 0; index < lines.length; index++) {
      if (/^\s*import\s/.test(lines[index]!) || parse(lines[index]!))
        lastImport = index;
      else if (lastImport >= 0 && lines[index]!.trim() !== "") break;
    }
    lines.splice(lastImport + 1, 0, importLine);
    out = lines.join(ending);
  }
  if (!out.includes(mountLine))
    out = out.replace(marker, `${mountLine}${ending}${marker}`);
  return out;
}
export function entryPath(root: string, entry: string): string {
  return join(root, entry);
}
