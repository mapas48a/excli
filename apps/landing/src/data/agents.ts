import type { Heading, TreeNode } from './types';

export const agentsHeading: Heading = {
  id: 'agents',
  title: 'People and agents get the same map.',
  lead:
    'Choose instruction files that describe the stack, folder map, commands, naming rules and workflow.',
};

export const agentsFlag = '--agents agents-md,claude';
export const agentsFlagAlt = '--agents cursor,copilot';

export const agentFiles: TreeNode[] = [{
  name: 'my-api/',
  children: [
    { name: 'AGENTS.md', note: 'Primary, tool-agnostic guide', tag: 'Included' },
    { name: 'CLAUDE.md', logo: 'claude', note: 'AGENTS.md plus Claude specifics', tag: 'Included' },
    { name: '.cursor/rules/*.mdc', logo: 'cursor', note: 'Rules for Cursor', tag: 'Optional' },
    {
      name: '.github/copilot-instructions.md', logo: 'copilot',
      note: 'Instructions for Copilot', tag: 'Optional',
    },
    {
      name: '.claude/skills/excli-dev/SKILL.md', logo: 'claude',
      note: 'Project-local excli skill', tag: 'With Claude',
    },
  ],
}];
