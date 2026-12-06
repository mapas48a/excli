export const why = {
  id: 'why',
  title: 'Every Express project starts with the same chores.',
  paragraphs: [
    'Pick a folder structure. Add dependencies. Wire the ORM. Set up validation. ' +
      'Repeat it all on the next project.',
    'excli comes from getting tired of preparing that stack by hand. Like Nest and Vite do for ' +
      'their ecosystems, it lets you choose the shape once and get a working project back, ' +
      'ready for you or an AI coding agent to keep building.',
  ],
  link: { label: 'Read the source on GitHub' },
  beforeLabel: 'By hand',
  afterLabel: 'With excli',
  before: ['mkdir src', 'npm i express zod', 'wire the ORM', 'copy last project'],
  after: ['excli new api'],
} as const;
