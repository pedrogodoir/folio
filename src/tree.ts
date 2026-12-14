import type { PageNode } from "./types";

export function containsPage(nodes: PageNode[], path: string): boolean {
  return nodes.some(
    (node) => node.path === path || containsPage(node.children, path),
  );
}

export function parentPath(path: string): string | null {
  const index = path.lastIndexOf("/");
  return index === -1 ? null : path.slice(0, index);
}

export function workspaceName(path: string): string {
  const parts = path.split(/[/\\]/).filter(Boolean);
  return parts[parts.length - 1] ?? path;
}

export function choosePage(nodes: PageNode[], preferred: string | null): string | null {
  if (preferred && containsPage(nodes, preferred)) return preferred;
  return nodes[0]?.path ?? null;
}
