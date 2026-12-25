import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Case, Catalog, Product } from '../domain/catalog.ts';
import type { Scene } from '../domain/handmade.ts';
import type { FinishedPage } from '../domain/proposal.ts';

const readLines = <T>(file: string): T[] => readFileSync(file, 'utf8').trimEnd().split('\n').map((line) => JSON.parse(line) as T);

/** One file for each scene. */
export const loadScenes = (dir: string): Scene[] =>
  readdirSync(dir).filter((file) => file.endsWith('.json')).toSorted().map((file) => JSON.parse(readFileSync(join(dir, file), 'utf8')) as Scene);

/** Titles by case, from a table with a head line. */
export function loadTitles(file: string): Map<string, string> {
  const [, ...rows] = readFileSync(file, 'utf8').trimEnd().split('\n');
  return new Map(rows.map((row) => row.split('\t') as [string, string]));
}

/** The pages that a run of the recovery left in its folder. */
export const loadFinishedPages = (file: string): FinishedPage[] => readLines<FinishedPage>(file);

/** Reads what scripts/prepare.py wrote. */
export function loadCatalog(dir: string): Catalog {
  const keyOf = (category: string, id: string) => `${category}/${id}`;
  const products = new Map(readLines<Product>(join(dir, 'products.jsonl')).map((p) => [keyOf(p.category, p.id), p]));
  return {
    cases: readLines<Case>(join(dir, 'cases.jsonl')),
    product(category, id) {
      const product = products.get(keyOf(category, id));
      if (!product) throw new Error(`Unknown product ${id} in ${category}`);
      return product;
    },
  };
}
