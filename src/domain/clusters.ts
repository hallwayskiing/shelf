import type { Case } from './catalog.ts';

/** case id -> cluster. Cases that share a product are not independent of each other, so they count as one cluster. */
export function clustersOf(cases: readonly Case[]): Map<string, string> {
  const parent = new Map<string, string>();
  const find = (node: string): string => {
    const up = parent.get(node) ?? node;
    if (up === node) return node;
    const root = find(up);
    parent.set(node, root);
    return root;
  };
  for (const { id: caseId, candidates } of cases) {
    for (const { id } of candidates) parent.set(find(`product ${id}`), find(caseId));
  }
  return new Map(cases.map(({ id }) => [id, find(id)]));
}
