import { join } from "node:path";
import type { Detection } from "../../detect/index.js";
import { isCjs } from "../paths.js";

export function exportFunctions(
  d: Detection,
  code: string,
  names: string[],
): string {
  if (!isCjs(d)) return code;
  return `${code.replaceAll("export ", "")}module.exports={${names.join(",")}};\n`;
}
