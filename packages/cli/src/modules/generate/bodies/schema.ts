import type { Detection } from "../../detect/index.js";
import { isCjs, safeCamel, safePascal } from "../paths.js";

export function schemaBody(name: string, d: Detection): string {
  const stem = safePascal(name.split("/").at(-1) || name),
    input = `${stem}Input`,
    schemaName = `${safeCamel(stem)}Schema`;
  if (d.validation === "zod")
    return isCjs(d)
      ? `const {z}=require('zod');const ${schemaName}=z.object({name:z.string().min(1)});function parse${stem}(input){return ${schemaName}.parse(input);}module.exports={${schemaName},parse${stem}};\n`
      : `import {z} from 'zod';\nexport const ${schemaName}=z.object({name:z.string().min(1)});\nexport function parse${stem}(input${d.lang === "ts" ? ":unknown" : ""}){return ${schemaName}.parse(input);}\n`;
  if (d.validation === "valibot")
    return isCjs(d)
      ? `const v=require('valibot');const ${schemaName}=v.object({name:v.pipe(v.string(),v.minLength(1))});function parse${stem}(input){return v.parse(${schemaName},input);}module.exports={${schemaName},parse${stem}};\n`
      : `import * as v from 'valibot';\nexport const ${schemaName}=v.object({name:v.pipe(v.string(),v.minLength(1))});\nexport function parse${stem}(input${d.lang === "ts" ? ":unknown" : ""}){return v.parse(${schemaName},input);}\n`;
  if (d.validation === "joi")
    return isCjs(d)
      ? `const Joi=require('joi');const ${schemaName}=Joi.object({name:Joi.string().required()}).unknown(true);function parse${stem}(input){const result=${schemaName}.validate(input);if(result.error)throw result.error;return result.value;}module.exports={${schemaName},parse${stem}};\n`
      : `import Joi from 'joi';\nexport const ${schemaName}=Joi.object({name:Joi.string().required()}).unknown(true);\nexport function parse${stem}(input${d.lang === "ts" ? ":unknown" : ""}){const result=${schemaName}.validate(input);if(result.error)throw result.error;return result.value;}\n`;
  if (d.validation === "class-validator")
    return `import 'reflect-metadata';\nimport {IsString,validateOrReject} from 'class-validator';\nclass ${input}{@IsString() name!${d.lang === "ts" ? ":string" : ""};}\nexport const ${schemaName}=${input};\nexport async function parse${stem}(input:unknown){const value=Object.assign(new ${input}(),input);await validateOrReject(value);return value;}\n`;
  return isCjs(d)
    ? `function parse${stem}(input){return input;}module.exports={parse${stem}};\n`
    : d.lang === "ts"
      ? `export function parse${stem}(input:unknown):{name:string}{return input as {name:string};}\n`
      : `export function parse${stem}(input){return input;}\n`;
}
