import type { Detection } from "../../detect/index.js";
import { exportFunctions } from "./common.js";
import { importPath, isCjs, safePascal, sourceFilePath } from "../paths.js";

export function viewmodelBody(
  name: string,
  d: Detection,
  sourceFile: string,
): string {
  const stem = safePascal(name.split("/").at(-1) || name),
    noun = stem.replace(/s$/i, ""),
    service = sourceFilePath(d, name, "service"),
    view = sourceFilePath(d, name, "view"),
    serviceSpec = importPath(sourceFile, service, d),
    viewSpec = importPath(sourceFile, view, d);
  const imports = isCjs(d)
    ? `const {list${stem},create${noun}}=require('${serviceSpec}');\nconst {present${stem}}=require('${viewSpec}');\n`
    : `import {list${stem},create${noun}} from '${serviceSpec}';\nimport {present${stem}} from '${viewSpec}';\n`;
  const code = `export async function get${stem}(){return present${stem}(await list${stem}());}\nexport async function create${noun}View(name${d.lang === "ts" ? ":string" : ""}){return present${stem}(await create${noun}(name));}\n`;
  return (
    imports + exportFunctions(d, code, [`get${stem}`, `create${noun}View`])
  );
}
