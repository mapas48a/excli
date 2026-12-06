import type { FaqItem, Heading } from './types';

export const faqHeading: Heading = {
  id: 'faq',
  title: 'Before you start.',
  lead: 'More detail lives in the project docs and in the CLI help.',
};

export const faqItems: FaqItem[] = [
  {
    id: 'generates',
    question: 'What does excli generate?',
    answer:
      'A working Express project with an app factory, server, health endpoint, example resource, ' +
      'test, typecheck script and the layers you selected.',
  },
  {
    id: 'prompts',
    question: 'Can I run it without prompts?',
    answer:
      'Yes. Pass flags, use --yes for defaults, or pipe input. A non-interactive terminal never prompts.',
  },
  {
    id: 'detect',
    question: 'Can it detect an existing project?',
    answer:
      'Generator commands inspect package.json, source files, excli.json, lockfiles and project conventions.',
  },
  {
    id: 'overwrite',
    question: 'Will it overwrite files?',
    answer: 'Existing files are left alone unless you pass --force. Use --dry-run to preview writes.',
  },
  {
    id: 'wire',
    question: 'What if a component cannot be wired?',
    answer:
      'Wiring uses marker comments and is safe to repeat. If a marker is missing, excli prints a hint.',
  },
];
