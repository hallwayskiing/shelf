// Counts how often the analysis finds a difference where there is none. Always free, because it only uses fake models.
import { parseArgs } from 'node:util';
import { calibrate } from '../src/app/calibration.ts';
import { percent, points, table } from '../src/app/markdown.ts';
import { pageOf, simulatedNote, verdict } from '../src/app/report-parts.ts';
import { openCatalog, positive, startRun } from './setup.ts';

const MAX_FALSE_POSITIVES = 0.06;

const { values: args } = parseArgs({
  options: { experiments: { type: 'string', default: '1000' }, scenarios: { type: 'string', default: '175' }, seed: { type: 'string', default: '1' } },
});
const [experiments, scenarios] = [positive('experiments', args.experiments), positive('scenarios', args.scenarios)];

const catalog = openCatalog();
const { buyer, predictor, simulated, save, close } = startRun('calibration', { models: 'fake', budget: '0' });
const { falsePositives: f, averageDifference } = await calibrate(catalog, { experiments, scenarios, seed: Number(args.seed) }, { buyer, predictor, concurrency: 1 });
close();

const report = pageOf([
  '# How often is a difference found where there is none?',
  simulatedNote(simulated, 'buyers'),
  `${experiments} experiments with ${scenarios} products each. In every one, two groups of customers shopped with the same pages.`,
  table(['Rule', 'Differences found', '95% interval', 'Average difference', 'Result'], [[
    `at most ${percent(MAX_FALSE_POSITIVES)}`, percent(f.share), `${percent(f.low)} to ${percent(f.high)}`, points(averageDifference), verdict(f.share <= MAX_FALSE_POSITIVES),
  ]]),
]);
save('report.md', report);
console.log(report);
