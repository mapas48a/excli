import { join } from "node:path";

export function addSddExport(
  content: string,
  name: string,
  spec: string,
  module: "esm" | "cjs",
): string {
  if (name === "interface" || name === "class") name = `${name}Module`;
  const marker = "// excli:exports";
  let out = content;
  if (!out.includes(marker)) out = out.trimEnd() + `\n${marker}\n`;
  const line =
    module === "cjs"
      ? `module.exports.${name}=require('${spec}');`
      : `export * as ${name} from '${spec}';`;
  const start = out.indexOf(marker) + marker.length,
    before = out.slice(0, start),
    ending = out.includes("\r\n") ? "\r\n" : "\n";
  const tail = out
    .slice(start)
    .split(/\r?\n/)
    .filter((item) => item.trim());
  if (tail.includes(line)) return out;
  return `${before}${ending}${[...new Set([...tail, line])].sort().join(ending)}${ending}`;
}
