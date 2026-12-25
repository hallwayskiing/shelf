// Runs the loop on the real products of the pilot. Free by default: --models gemini costs money and needs --budget, which covers the pilot too.
import { parseArgs } from 'node:util';
import { SimulatedMerchant } from '../src/agents/merchant.ts';
import { Team } from '../src/agents/seller/team.ts';
import { Verifier } from '../src/agents/seller/verifier.ts';
import { Memory } from '../src/app/memory.ts';
import { renderRecoveryReport } from '../src/app/recovery-report.ts';
import { finishedPages, knowledgeOfSellers, planGaps, readForGaps, recover } from '../src/app/recovery.ts';
import { COMMON_OPTIONS, openCatalog, PILOT_SCENARIOS, positive, startRun } from './setup.ts';

const { values: args } = parseArgs({
  options: { ...COMMON_OPTIONS, scenarios: { type: 'string', default: PILOT_SCENARIOS }, watched: { type: 'string', default: '2' }, 'gaps-only': { type: 'boolean', default: false } },
});
const scenarios = positive('scenarios', args.scenarios);
const watched = positive('watched', args.watched);
const concurrency = positive('concurrency', args.concurrency);
const seed = Number(args.seed);

const catalog = openCatalog();
const { buyer, seller, judge, gapFinder, journal, simulated, spentUsd, save, close } = startRun('pilot', args);
const improver = new Team(seller, judge, new SimulatedMerchant(seller, knowledgeOfSellers(catalog)));
const gaps = planGaps(catalog, { scenarios, seed });
const readings = await readForGaps(gaps, { memory: new Memory(journal), gapFinder, concurrency });
const results = args['gaps-only']
  ? undefined
  : await recover(readings.results, { watched, seed }, { catalog, buyer, improver, auditor: new Verifier(seller), journal, concurrency });
const report = renderRecoveryReport(readings, results, { models: [buyer.id, improver.id, gapFinder.id], simulated, planned: gaps.length, watched, spentUsd: spentUsd() });
close();

save('recovery.md', report);
if (results && !results.stopped) save('pages.jsonl', finishedPages(results.recoveries).map((p) => `${JSON.stringify(p)}\n`).join(''));
console.log(report);
if ([readings, results].some((r) => r && (r.stopped || r.failures.length > 0))) process.exitCode = 1;
