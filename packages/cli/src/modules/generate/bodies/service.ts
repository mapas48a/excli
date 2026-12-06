import type { Detection } from "../../detect/index.js";
import { exportFunctions } from "./common.js";
import { importPath, isCjs, safePascal, sourceFilePath } from "../paths.js";

export function serviceBody(
  name: string,
  d: Detection,
  sourceFile: string,
): string {
  const stem = safePascal(name.split("/").at(-1) || name),
    noun = stem.replace(/s$/i, ""),
    repository = sourceFilePath(d, name, "repository"),
    repositorySpec = importPath(sourceFile, repository, d);
  const from = isCjs(d)
    ? `const {list${stem}:listFromRepository,create${noun}:createInRepository}=require('${repositorySpec}');\n`
    : `import {list${stem} as listFromRepository,create${noun} as createInRepository} from '${repositorySpec}';\n`;
  const code = `export async function list${stem}(){return listFromRepository();}\nexport async function create${noun}(name${d.lang === "ts" ? ":string" : ""}){return createInRepository(name);}\n`;
  return from + exportFunctions(d, code, [`list${stem}`, `create${noun}`]);
}
