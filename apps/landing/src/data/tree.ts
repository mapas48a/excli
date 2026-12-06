import type { LogoId } from './logos';
import type { TreeNode } from './types';

export interface TreeRow {
  prefix: string;
  name: string;
  note?: string;
  tag?: string;
  logo?: LogoId;
}

function branch(nodes: TreeNode[], lead: string): TreeRow[] {
  return nodes.flatMap((node, index) => {
    const last = index === nodes.length - 1;
    const row: TreeRow = {
      prefix: `${lead}${last ? '└─ ' : '├─ '}`,
      name: node.name,
      note: node.note,
      tag: node.tag,
      logo: node.logo,
    };
    return [row, ...branch(node.children ?? [], `${lead}${last ? '   ' : '│  '}`)];
  });
}

/** Flatten nodes into rows carrying the same box-drawing prefix the CLI prints. */
export function flattenTree(roots: TreeNode[]): TreeRow[] {
  return roots.flatMap((root) => [
    { prefix: '', name: root.name, note: root.note, tag: root.tag, logo: root.logo },
    ...branch(root.children ?? [], ''),
  ]);
}
