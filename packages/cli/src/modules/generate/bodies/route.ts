import { join } from "node:path";
import type { Detection } from "../../detect/index.js";
import {
  componentPath,
  importPath,
  isCjs,
  safeCamel,
  safePascal,
} from "../paths.js";

export function routeBody(
  name: string,
  d: Detection,
  sourceFile: string,
): string {
  const stem = safePascal(name.split("/").at(-1) || name),
    routerName = `${safeCamel(stem)}Router`,
    controller = componentPath(
      d.arch,
      "controller",
      name,
      d.sourceRoot,
      d.lang,
    ),
    controllerSpec = importPath(sourceFile, join(d.root, controller), d);
  if (isCjs(d))
    return `const {Router}=require('express');const {list${stem},create${stem.replace(/s$/i, "")}}=require('${controllerSpec}');const ${routerName}=Router();${routerName}.get('/',list${stem});${routerName}.post('/',create${stem.replace(/s$/i, "")});module.exports={${routerName}};\n`;
  return `import {Router} from 'express';\nimport {list${stem},create${stem.replace(/s$/i, "")}} from '${controllerSpec}';\nexport const ${routerName}=Router();\n${routerName}.get('/',list${stem});\n${routerName}.post('/',create${stem.replace(/s$/i, "")});\n`;
}
