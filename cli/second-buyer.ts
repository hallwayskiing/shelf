// Lets another buyer model shop with the pages that the agents repaired. Free by default: --models deepseek costs money and needs --budget.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { loadFinishedPages } from '../src/adapters/data-files.ts';
import { planGaps } from '../src/app/recovery.ts';
import { renderSecondBuyerReport } from '../src/app/second-buyer-report.ts';
import { planSecondBuyer } from '../src/app/second-buyer.ts';
import { runTrials } from '../src/app/trials.ts';
import { COMMON_OPTIONS, connectBuyer, openCatalog, openRun, PILOT_SCENARIOS, positive, ROOT } from './setup.ts';

const { values: args } = parseArgs({ options: { ...COMMON_OPTIONS, scenarios: { type: 'string', default: PILOT_SCENARIOS }, from: { type: 'string', default: 'pilot-gemini' } } });
const scenarios = positive('scenarios', args.scenarios);
const concurrency = positive('concurrency', args.concurrency);
const file = join(ROOT, 'runs', args.from, 'pages.jsonl');
if (!existsSync(file)) throw new Error(`There are no repaired pages in runs/${args.from}. Make them with npm run recover, or name another folder with --from`);

const gaps = planGaps(openCatalog(), { scenarios, seed: Number(args.seed) });
const pages = loadFinishedPages(file);
const trials = planSecondBuyer(gaps, pages);
const { cap, journal, simulated, spentUsd, save, close } = openRun('second-buyer', args);
const buyer = connectBuyer(args.models, cap);
const results = await runTrials(trials, { buyer, journal, concurrency });
const report = renderSecondBuyerReport(results, pages, { buyer: buyer.id, from: args.from, simulated, planned: trials.length, spentUsd: spentUsd() });
close();

save('report.md', report);
console.log(report);
if (results.stopped || results.failures.length > 0) process.exitCode = 1;
