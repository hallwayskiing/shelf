// Does the gap finder notice what a page leaves open? Every product of the handmade scenes has a known answer.
import { toListing } from '../../domain/catalog.ts';
import { answerOnPage, catalogOf, type Scene } from '../../domain/handmade.ts';
import type { NeedAnswer } from '../../domain/need.ts';
import type { GapFinder } from '../../ports.ts';
import type { Memory } from '../memory.ts';
import { runAll, type Outcome } from '../pool.ts';

export type GapAnswer = { scene: string; product: string; title: string; right: NeedAnswer; given: NeedAnswer; usd: number };

type Setup = { memory: Memory; gapFinder: GapFinder; concurrency: number };

export function examineGaps(scenes: readonly Scene[], { memory, gapFinder, concurrency }: Setup): Promise<Outcome<unknown, GapAnswer>> {
  const catalog = catalogOf(scenes);
  const questions = scenes.flatMap((scene, i) =>
    catalog.cases[i]!.candidates.map(({ id }) => ({ scene, listing: toListing(catalog.product(scene.category, id)) })));
  return runAll(questions, concurrency, async ({ scene, listing }) => {
    const { answer, usd } = await memory.once([gapFinder.id, scene.need, listing], () => gapFinder.read(scene.need, listing));
    return { scene: scene.id, product: listing.id, title: listing.title, right: answerOnPage(scene, listing.id), given: answer, usd };
  });
}
