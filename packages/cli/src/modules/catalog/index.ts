import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { versions } from './versions.js';
export { versions };

import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const here=dirname(fileURLToPath(import.meta.url));
const root=[join(here,'../../../templates/layers'),join(here,'../templates/layers')].find(p=>existsSync(p))||join(here,'../templates/layers');
export const catalog = {
  presets: ['rest-mvc-ts-zod','rest-mvc-ts-prisma','rest-mvvm-ts-drizzle','rest-sdd-ts-zod','api-layered-ts-typeorm','rest-mvc-js','mongo-mvc-ts-mongoose'],
  layers: { lang:['ts','js'], arch:['mvc','mvvm','sdd','layered'], orm:['none','prisma','drizzle','typeorm','mongoose'], validation:['none','zod','valibot','joi','class-validator'] },
  versions,
} as const;
export function layerPath(id:string):string { return join(root,id); }
export function resolvePreset(preset:string):string[]|undefined {
  const match=/^(?:rest|api|mongo)-([a-z]+)-([a-z]+)(?:-([a-z-]+))?$/.exec(preset); if(!match)return;
  const [,arch,lang,tail='zod']=match; const orm=['prisma','drizzle','typeorm','mongoose'].find(x=>tail.includes(x))||'none'; const validation=['class-validator','valibot','joi','zod'].find(x=>tail.includes(x))||'none';
  const ids=['base',`lang-${lang}`,`arch-${arch}`,`orm-${orm}`,`validation-${validation}`]; return ids.every(x=>existsSync(layerPath(x)))?ids:undefined;
}
export function listLayers():typeof catalog.layers{return catalog.layers;}
export function loadLayer(id:string,vars:Record<string,string>={}):Map<string,string>{const dir=layerPath(id);if(!existsSync(dir))throw new Error(`Unknown layer: ${id}`);const out=new Map<string,string>();for(const entry of readdirSync(dir,{recursive:true})){const name=String(entry);if(!name.endsWith('.tmpl'))continue;const src=join(dir,name),dest=name.slice(0,-5);const body=readFileSync(src,'utf8').replace(/\{\{(\w+)\}\}/g,(_,k:string)=>vars[k]||'');out.set(dest,body);}return out;}
