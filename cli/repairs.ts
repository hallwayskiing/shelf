// Tries out the handmade scenes. Free by default: --models gemini costs money and needs --budget.
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { loadScenes } from '../src/adapters/data-files.ts';
import { renderRepairsReport } from '../src/app/repairs-report.ts';
import { planRepairs } from '../src/app/repairs.ts';
import { runTrials } from '../src/app/trials.ts';
import { COMMON_OPTIONS, positive, ROOT, startRun } from './setup.ts';

const { values: args } = parseArgs({ options: { ...COMMON_OPTIONS, customers: { type: 'string', default: '3' } } });
const customers = positive('customers', args.customers);
const concurrency = positive('concurrency', args.concurrency);

const { buyer, predictor, journal, simulated, spentUsd, save, close } = startRun('handmade', args);
const scenes = loadScenes(join(ROOT, 'handmade'));
const trials = planRepairs(scenes, { customers, seed: Number(args.seed) });
const results = await runTrials(trials, { buyer, predictor, journal, concurrency });
const report = renderRepairsReport(scenes, results, { buyer: buyer.id, simulated, planned: trials.length, spentUsd: spentUsd() });
close();

save('repairs.md', report);
console.log(report);
if (results.stopped || results.failures.length > 0) process.exitCode = 1;
