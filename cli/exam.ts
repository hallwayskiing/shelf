// Examines the fact check on statements that are known to be true or false. Free by default: --models gemini costs money and needs --budget.
import { parseArgs } from 'node:util';
import { FactCheck } from '../src/agents/seller/fact-check.ts';
import { Verifier } from '../src/agents/seller/verifier.ts';
import { renderFactCheckReport } from '../src/app/exams/fact-check-report.ts';
import { examineFactCheck, planFactCheck, type Half } from '../src/app/exams/fact-check.ts';
import { Memory } from '../src/app/memory.ts';
import { COMMON_OPTIONS, openCatalog, positive, startRun } from './setup.ts';

const { values: args } = parseArgs({ options: { ...COMMON_OPTIONS, cases: { type: 'string' }, final: { type: 'boolean', default: false } } }); // all cases by default
const count = args.cases === undefined ? undefined : positive('cases', args.cases);
const concurrency = positive('concurrency', args.concurrency);
const half: Half = args.final ? 'final' : 'practice';

const catalog = openCatalog();
const { seller, judge, journal, simulated, spentUsd, save, close } = startRun(`exam-${half}`, args);
const factCheck = new FactCheck(judge, new Verifier(seller));
const results = await examineFactCheck(catalog, planFactCheck(catalog, half, count), { memory: new Memory(journal), factCheck, seed: Number(args.seed), concurrency });
const report = renderFactCheckReport(results, { half, simulated, model: factCheck.id, spentUsd: spentUsd() });
close();

save('report.md', report);
console.log(report);
if (results.stopped || results.failures.length > 0) process.exitCode = 1;
