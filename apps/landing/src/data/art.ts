/** Geometry for the flat tree illustration: one block per file row, indented by depth. */
export interface ArtBlock {
  depth: number;
  width: number;
  tone: 'ink' | 'line' | 'accent';
}

export const artBlocks: ArtBlock[] = [
  { depth: 0, width: 90, tone: 'ink' },
  { depth: 1, width: 120, tone: 'line' },
  { depth: 1, width: 70, tone: 'line' },
  { depth: 2, width: 110, tone: 'accent' },
  { depth: 2, width: 80, tone: 'line' },
  { depth: 1, width: 100, tone: 'line' },
  { depth: 0, width: 60, tone: 'ink' },
  { depth: 1, width: 130, tone: 'line' },
  { depth: 1, width: 90, tone: 'line' },
];

export const artGrid = { row: 26, indent: 28, block: 14, left: 14 } as const;
