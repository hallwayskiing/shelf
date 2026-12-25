// Runs the whole loop on the handmade scenes. Free by default: --models gemini costs money and needs --budget.
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { loadScenes } from '../src/adapters/data-files.ts';
import { SimulatedMerchant } from '../src/agents/merchant.ts';
import { Team } from '../src/agents/seller/team.ts';
import { Verifier } from '../src/agents/seller/verifier.ts';
import { examineGaps } from '../src/app/exams/gaps.ts';
import { renderLoopReport } from '../src/app/loop-report.ts';
import { runLoop } from '../src/app/loop.ts';
import { Memory } from '../src/app/memory.ts';
import { knowledgeOf } from '../src/domain/handmade.ts';
import { COMMON_OPTIONS, positive, ROOT, startRun } from './setup.ts';

const { values: args } = parseArgs({
  options: { ...COMMON_OPTIONS, watched: { type: 'string', default: '2' }, customers: { type: 'string', default: '3' }, scenes: { type: 'string' } }, // all scenes by default
});
const watched = positive('watched', args.watched);
const customers = positive('customers', args.customers);
const concurrency = positive('concurrency', args.concurrency);
const scenes = loadScenes(join(ROOT, 'handmade')).slice(0, args.scenes === undefined ? undefined : positive('scenes', args.scenes));

const { buyer, predictor, seller, judge, gapFinder, journal, simulated, spentUsd, save, close } = startRun('handmade', args);
const improver = new Team(seller, judge, new SimulatedMerchant(seller, knowledgeOf(scenes)));
const gaps = await examineGaps(scenes, { memory: new Memory(journal), gapFinder, concurrency });
const results = await runLoop(scenes, { watched, customers, seed: Number(args.seed) }, { buyer, predictor, gapFinder, improver, auditor: new Verifier(seller), journal, concurrency });
const report = renderLoopReport(results, gaps, {
  models: [buyer.id, improver.id, gapFinder.id], simulated, scenes: scenes.length, watched, customers, spentUsd: spentUsd(),
});
close();

save('loop.md', report);
console.log(report);
if ([results, gaps].some((r) => r.stopped || r.failures.length > 0)) process.exitCode = 1;
