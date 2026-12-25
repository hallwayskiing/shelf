// Compares old titles with handwritten ones. Free by default: --models gemini costs money and needs --budget.
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { loadTitles } from '../src/adapters/data-files.ts';
import { renderHeadroomReport } from '../src/app/headroom-report.ts';
import { planHeadroom } from '../src/app/headroom.ts';
import { runTrials } from '../src/app/trials.ts';
import { COMMON_OPTIONS, openCatalog, positive, ROOT, startRun } from './setup.ts';

const { values: args } = parseArgs({ options: { ...COMMON_OPTIONS, customers: { type: 'string', default: '2' } } });
const customers = positive('customers', args.customers);
const concurrency = positive('concurrency', args.concurrency);

const catalog = openCatalog();
const { buyer, predictor, journal, simulated, spentUsd, save, close } = startRun('headroom', args);
const titles = loadTitles(join(ROOT, 'scripts/handwritten_titles.tsv'));
const trials = planHeadroom(catalog, titles, { customers, seed: Number(args.seed) });
const results = await runTrials(trials, { buyer, predictor, journal, concurrency });
const report = renderHeadroomReport(results, { buyer: buyer.id, simulated, planned: trials.length, spentUsd: spentUsd() });
close();

save('report.md', report);
console.log(report);
if (results.stopped || results.failures.length > 0) process.exitCode = 1;
