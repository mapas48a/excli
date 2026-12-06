export const validTypes = [
  "controller",
  "service",
  "route",
  "model",
  "middleware",
  "schema",
  "repository",
  "viewmodel",
  "view",
  "spec",
  "interface",
  "class",
  "resource",
  "test",
];
export function dependencyTypes(type: string, arch: string): string[] {
  const dependencies: Record<string, string[]> = {
    route: ["controller"],
    controller:
      arch === "mvvm" ? ["viewmodel", "schema"] : ["service", "schema"],
    viewmodel: ["service", "view"],
    service: ["repository"],
  };
  const ordered: string[] = [],
    visited = new Set<string>();
  const visit = (current: string) => {
    if (visited.has(current)) return;
    visited.add(current);
    for (const dependency of dependencies[current] || []) visit(dependency);
    if (current !== type) ordered.push(current);
  };
  visit(type);
  return ordered;
}
export function resourceTypes(arch: string): string[] {
  const types =
    arch === "mvvm"
      ? [
          "repository",
          "model",
          "service",
          "view",
          "viewmodel",
          "schema",
          "controller",
          "route",
          "test",
        ]
      : [
          "repository",
          "model",
          "service",
          "schema",
          "controller",
          "route",
          "test",
        ];
  return arch === "sdd" ? [...types, "spec"] : types;
}
