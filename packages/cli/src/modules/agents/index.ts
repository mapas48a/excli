export type AgentFileMap=Map<string,string>;
export function agentFiles(selected:string[],arch:string,lang:string,orm:string,validation:string,pm:string):AgentFileMap{
 const files:AgentFileMap=new Map();if(selected.includes('none'))return files;
 const stack=`Express ${lang}, ${arch}, ${orm}, ${validation}`;
 const runner=pm==='bun'?'bunx excli':pm==='pnpm'?'pnpm dlx excli':'npx excli';
 const body=`# Project instructions\n\nStack: ${stack}.\n\nUse \`${runner} g controller users\` to generate components.\n\nCommands: \`${pm} run dev\`, \`${pm} run build\`, \`${pm} test\`.\n${arch==='sdd'?'\nWorkflow: read spec -> update spec -> write failing test -> implement -> verify.\n':''}`;
 if(selected.includes('agents-md')||selected.includes('claude'))files.set('AGENTS.md',body);
 if(selected.includes('claude')){files.set('CLAUDE.md','# Claude instructions\n\nFollow [AGENTS.md](./AGENTS.md) and apply Claude-specific review before finalizing.\n');files.set('.claude/skills/excli-dev/SKILL.md',`---\nname: excli-dev\ndescription: Build this Express project with its configured stack.\n---\n\n${body}\n`);}
 if(selected.includes('cursor'))files.set('.cursor/rules/excli.mdc',`---\ndescription: excli project conventions\nalwaysApply: true\n---\n\n${body}\n`);
 if(selected.includes('copilot'))files.set('.github/copilot-instructions.md',body);
 return files;
}
