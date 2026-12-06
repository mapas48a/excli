import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
const root=join(import.meta.dir,'../src'),modules=join(root,'modules');
const files=(dir:string):string[]=>readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?files(join(dir,e.name)):[join(dir,e.name)]);
const moduleNames=new Set(readdirSync(modules,{withFileTypes:true}).filter(x=>x.isDirectory()).map(x=>x.name));
const issues:string[]=[],graph=new Map<string,Set<string>>();for(const name of moduleNames)graph.set(name,new Set());
for(const file of files(root).filter(x=>x.endsWith('.ts'))){
 const rel=relative(root,file).replaceAll('\\','/'),source=readFileSync(file,'utf8'),owner=rel.startsWith('modules/')?rel.split('/')[1]:undefined;
 for(const match of source.matchAll(/(?:from\s+|import\s*)['"]([^'"]+)['"]/g)){
  const spec=match[1]!;if(!spec.startsWith('.'))continue;const targetPath=resolve(dirname(file),spec).replace(/\.js$/i,'.ts'),targetRel=relative(modules,targetPath),target=targetRel.split(/[\\/]/)[0]!;
  if(rel.startsWith('shared/')&&targetPath.startsWith(`${modules}${sep}`))issues.push(`${rel} imports a module`);
  if(owner&&moduleNames.has(target)&&target!==owner){if(!/(^|[\\/])index\.(?:ts|js)$/.test(targetRel))issues.push(`${rel} imports another module's internals: ${spec}`);graph.get(owner)!.add(target);}
  if(rel.startsWith('cli/')&&targetPath.startsWith(`${modules}${sep}`)&&moduleNames.has(target)&&!/(^|[\\/])index\.(?:ts|js)$/.test(targetRel))issues.push(`${rel} imports module internals: ${spec}`);
 }
}
const active=new Set<string>(),done=new Set<string>();function visit(node:string,chain:string[]):void{if(active.has(node)){issues.push(`Module cycle: ${[...chain,node].join(' -> ')}`);return;}if(done.has(node))return;active.add(node);for(const next of graph.get(node)||[])visit(next,[...chain,node]);active.delete(node);done.add(node);}for(const node of graph.keys())visit(node,[]);
if(issues.length){console.error(issues.join('\n'));process.exitCode=1;}else console.log('Module import boundaries and cycle checks passed.');
