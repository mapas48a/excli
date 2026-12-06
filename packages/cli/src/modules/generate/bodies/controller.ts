import type { Detection } from "../../detect/index.js";
import { exportFunctions } from "./common.js";
import { importPath, isCjs, safePascal, sourceFilePath } from "../paths.js";

export function controllerBody(
  name: string,
  d: Detection,
  sourceFile: string,
): string {
  const stem = safePascal(name.split("/").at(-1) || name),
    noun = stem.replace(/s$/i, "");
  const target = d.arch === "mvvm" ? "viewmodel" : "service",
    targetFile = sourceFilePath(d, name, target),
    schemaFile = sourceFilePath(d, name, "schema"),
    targetSpec = importPath(sourceFile, targetFile, d),
    schemaSpec = importPath(sourceFile, schemaFile, d);
  const listName = target === "viewmodel" ? `get${stem}` : `list${stem}`,
    createName = target === "viewmodel" ? `create${noun}View` : `create${noun}`,
    listAlias = target === "viewmodel" ? listName : "listFromService",
    createAlias = target === "viewmodel" ? createName : "createFromService";
  const imports = isCjs(d)
    ? `const {${listName}${listAlias === listName ? "" : `:${listAlias}`},${createName}${createAlias === createName ? "" : `:${createAlias}`}}=require('${targetSpec}');\nconst {parse${stem}}=require('${schemaSpec}');\n`
    : `import {${listName}${listAlias === listName ? "" : ` as ${listAlias}`},${createName}${createAlias === createName ? "" : ` as ${createAlias}`}} from '${targetSpec}';\nimport {parse${stem}} from '${schemaSpec}';\n`;
  const typ =
    d.lang === "ts" ? `import type {Request,Response} from 'express';\n` : "";
  const code = `export async function list${stem}(_req${d.lang === "ts" ? ":Request" : ""},res${d.lang === "ts" ? ":Response" : ""}){res.json(await ${listAlias}());}\nexport async function create${noun}(req${d.lang === "ts" ? ":Request" : ""},res${d.lang === "ts" ? ":Response" : ""}){const input=await parse${stem}(req.body);res.status(201).json(await ${createAlias}(input.name));}\n`;
  return (
    imports + typ + exportFunctions(d, code, [`list${stem}`, `create${noun}`])
  );
}
