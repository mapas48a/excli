export type GenerateOptions = {
  force: boolean;
  dryRun: boolean;
  flat: boolean;
  noBarrel: boolean;
  noExport: boolean;
  forceDetect?: boolean;
  path?: string;
};
export type GenerateResult = { files: string[]; hints: string[] };
export type GenerationPlan = {
  files: Map<string, string>;
  anchoredEdits: Set<string>;
  ormArtifacts: Set<string>;
  hints: string[];
};
