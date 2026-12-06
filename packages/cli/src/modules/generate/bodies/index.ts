import { kebab } from "../../../shared/naming.js";
import type { Detection } from "../../detect/index.js";
import { controllerBody } from "./controller.js";
import { httpTestBody } from "./http-test.js";
import { repositoryBody } from "./repository.js";
import { routeBody } from "./route.js";
import { schemaBody } from "./schema.js";
import { serviceBody } from "./service.js";
import { viewmodelBody } from "./viewmodel.js";
import { isCjs, safeCamel, safePascal } from "../paths.js";

export function componentBody(
  type: string,
  name: string,
  d: Detection,
  sourceFile: string,
  symbol?: string,
  routeAvailable = false,
): string {
  const stem = safePascal(name.split("/").at(-1) || name),
    noun = stem.replace(/s$/i, ""),
    className = symbol || stem;
  if (type === "schema") return schemaBody(name, d);
  if (type === "repository") return repositoryBody(name, d);
  if (type === "service") return serviceBody(name, d, sourceFile);
  if (type === "view")
    return isCjs(d)
      ? `function present${stem}(rows){return rows;}module.exports={present${stem}};\n`
      : `export function present${stem}(rows${d.lang === "ts" ? ":unknown" : ""}){return rows;}\n`;
  if (type === "viewmodel") return viewmodelBody(name, d, sourceFile);
  if (type === "controller") return controllerBody(name, d, sourceFile);
  if (type === "route") return routeBody(name, d, sourceFile);
  if (type === "middleware") {
    if (isCjs(d))
      return `function ${safeCamel(stem)}(req,res,next){if(req.headers['x-excli-block'])return res.status(403).json({error:'Forbidden'});next();}module.exports={${safeCamel(stem)}};\n`;
    return d.lang === "ts"
      ? `import type {RequestHandler} from 'express';\nexport const ${safeCamel(stem)}:RequestHandler=(req,res,next)=>{if(req.headers['x-excli-block'])return res.status(403).json({error:'Forbidden'});next();};\n`
      : `export const ${safeCamel(stem)}=(req,res,next)=>{if(req.headers['x-excli-block'])return res.status(403).json({error:'Forbidden'});next();};\n`;
  }
  if (type === "model")
    return d.lang === "ts"
      ? `export type ${stem}={id:string;name:string};\n`
      : isCjs(d)
        ? `class ${stem}Model{constructor(id,name){this.id=id;this.name=name;}}module.exports={${stem}Model};\n`
        : `export class ${stem}Model{constructor(id,name){this.id=id;this.name=name;}}\n`;
  if (type === "interface")
    return `export interface ${className} {\n  id: string;\n  name: string;\n}\n`;
  if (type === "class")
    return isCjs(d)
      ? `class ${className} {constructor(name){this.name=name;}}\nmodule.exports={${className}};\n`
      : d.lang === "ts"
        ? `export class ${className} {constructor(public name:string){}}\n`
        : `export class ${className} {constructor(name){this.name=name;}}\n`;
  if (type === "spec")
    return `# ${stem} API\n\n## Purpose\nManage ${name}.\n\n## Acceptance criteria\n- AC-${kebab(stem)}-01: GET returns the current collection.\n- AC-${kebab(stem)}-02: POST validates and creates a record.\n`;
  if (type === "test") return httpTestBody(name, d, routeAvailable);
  return `export const ${safeCamel(stem)}='${name}';\n`;
}
