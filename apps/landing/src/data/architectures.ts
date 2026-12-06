import type { Heading, TreeNode } from './types';

export interface Architecture {
  id: string;
  name: string;
  summary: string;
  flag: string;
  tree: TreeNode[];
}

export const architecturesHeading: Heading = {
  id: 'architectures',
  title: 'Four ways to organize an Express app.',
  lead: 'Each option generates real working files, wired around an example users resource.',
};

const d = (name: string, children?: TreeNode[], note?: string): TreeNode => ({ name, children, note });

export const architectures: Architecture[] = [
  {
    id: 'mvc',
    name: 'MVC',
    summary: 'Controllers handle requests. Services hold logic. Models meet the data.',
    flag: '--arch mvc',
    tree: [d('src/', [
      d('controllers/'), d('models/'), d('routes/'), d('services/'),
      d('views/', undefined, 'JSON serializers'),
    ])],
  },
  {
    id: 'mvvm',
    name: 'MVVM',
    summary: 'Viewmodels prepare API data. Views format the response.',
    flag: '--arch mvvm',
    tree: [d('src/', [
      d('controllers/'), d('models/'), d('routes/'), d('viewmodels/'), d('views/'),
    ])],
  },
  {
    id: 'sdd',
    name: 'SDD',
    summary: 'Spec-driven. Start with acceptance criteria, then build and test against the spec.',
    flag: '--arch sdd',
    tree: [
      d('specs/users.spec.md'),
      d('src/', [
        d('modules/users/', [
          d('users.controller.ts'), d('users.routes.ts'), d('users.service.ts'), d('user.schema.ts'),
        ]),
        d('test/'),
      ]),
    ],
  },
  {
    id: 'layered',
    name: 'Layered',
    summary: 'Separate domain rules, use cases, infrastructure and HTTP.',
    flag: '--arch layered',
    tree: [d('src/', [
      d('application/'), d('domain/', undefined, 'your entities'), d('infrastructure/'),
      d('interfaces/http/'),
    ])],
  },
];
