export function kebab(input:string):string{return input.replace(/([a-z0-9])([A-Z])/g,'$1-$2').replace(/[^\p{L}\p{N}]+/gu,'-').replace(/^-+|-+$/g,'').toLowerCase();}
export function pascal(input:string):string{return kebab(input).split('-').filter(Boolean).map(s=>s[0]!.toUpperCase()+s.slice(1)).join('');}
export function camel(input:string):string{const p=pascal(input);return p? p[0]!.toLowerCase()+p.slice(1):'';}
