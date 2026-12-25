// Checks how simulated buyers react to known changes, and writes a report. Free by default: --models gemini costs money and needs --budget.
import { parseArgs } from 'node:util';
import { renderPilotReport } from '../src/app/pilot-report.ts';
import { planPilot } from '../src/app/pilot.ts';
import { runTrials } from '../src/app/trials.ts';
import { COMMON_OPTIONS, openCatalog, positive, startRun } from './setup.ts';

const { values: args } = parseArgs({ options: { ...COMMON_OPTIONS, scenarios: { type: 'string' } } }); // all scenarios by default
const scenarios = args.scenarios === undefined ? undefined : positive('scenarios', args.scenarios);
const concurrency = positive('concurrency', args.concurrency);

const catalog = openCatalog();
const { buyer, predictor, journal, simulated, spentUsd, save, close } = startRun('pilot', args);
const trials = planPilot(catalog, { scenarios, seed: Number(args.seed) });
const results = await runTrials(trials, { buyer, predictor, journal, concurrency });
const report = renderPilotReport(results, { buyer: buyer.id, predictor: predictor.id, simulated, planned: trials.length, spentUsd: spentUsd() });
close();

save('report.md', report);
console.log(report);
if (results.stopped || results.failures.length > 0) process.exitCode = 1;
