import { expect, test } from 'bun:test';
import { agentFiles } from './index.js';
test('AC-agents-01: generates only selected agent files, including Claude skill', () => { const files=agentFiles(['claude'],'mvc','ts','none','zod','npm'); expect(files.has('CLAUDE.md')).toBe(true);expect(files.has('.claude/skills/excli-dev/SKILL.md')).toBe(true);expect(files.has('.cursor/rules/excli.mdc')).toBe(false); });
