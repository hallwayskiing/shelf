// What all commands share: the models by name, the run folder and the spending cap.
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { ParseArgsOptionsConfig } from 'node:util';
import { loadCatalog } from '../src/adapters/data-files.ts';
import { DeepSeekChatModel } from '../src/adapters/deepseek/chat-model.ts';
import { openDeepSeek } from '../src/adapters/deepseek/client.ts';
import { FakeChatModel } from '../src/adapters/fake/chat-model.ts';
import { FakeGapFinder } from '../src/adapters/fake/gap-finder.ts';
import { FakeJudge } from '../src/adapters/fake/judge.ts';
import { FakePredictor } from '../src/adapters/fake/predictor.ts';
import { FakeSellerModel } from '../src/adapters/fake/seller-model.ts';
import { GeminiChatModel } from '../src/adapters/gemini/chat-model.ts';
import { openGemini } from '../src/adapters/gemini/client.ts';
import { DecisionsGapFinder } from '../src/adapters/gemini/decisions-gap-finder.ts';
import { DecisionsJudge } from '../src/adapters/gemini/decisions-judge.ts';
import { DecisionsPredictor } from '../src/adapters/gemini/decisions-predictor.ts';
import { openRunFile, SqliteJournal, SqliteSpendCap } from '../src/adapters/sqlite.ts';
import { AgentBuyer } from '../src/agents/buyer.ts';
import type { Catalog } from '../src/domain/catalog.ts';
import type { Buyer, ChatModel, GapFinder, Judge, Predictor, SpendCap } from '../src/ports.ts';

export const ROOT = join(import.meta.dirname, '..');
/** Sellers write several drafts in one answer. */
const SELLER_MAX_OUTPUT = 12_000;

/** Of the paid pilot. Later runs use the same products, so that its trips count for them too. */
export const PILOT_SCENARIOS = '175';

export const COMMON_OPTIONS = {
  models: { type: 'string', default: 'fake' },
  budget: { type: 'string', default: '0' },
  seed: { type: 'string', default: '1' },
  concurrency: { type: 'string', default: '8' },
  run: { type: 'string' },
} as const satisfies ParseArgsOptionsConfig;
type CommonArgs = { models: string; budget: string; run?: string | undefined };

export function positive(name: string, text: string): number {
  const value = Number(text);
  if (!Number.isInteger(value) || value < 1) throw new Error(`--${name} must be a whole number above 0`);
  return value;
}

type Models = { buyer: Buyer; predictor: Predictor; seller: ChatModel; judge: Judge; gapFinder: GapFinder };

/** The one role that a model from another provider can take. */
export function connectBuyer(models: string, cap: SpendCap): Buyer {
  switch (models) {
    case 'fake': return new AgentBuyer(new FakeChatModel());
    case 'gemini': return new AgentBuyer(new GeminiChatModel(openGemini().models, 'gemini-3.8-flash', cap));
    case 'deepseek': return new AgentBuyer(new DeepSeekChatModel(openDeepSeek(), cap));
    default: throw new Error(`--models must be fake, gemini or deepseek, not ${models}`);
  }
}

function connect(models: string, cap: SpendCap): Models {
  switch (models) {
    case 'fake':
      return { buyer: connectBuyer(models, cap), predictor: new FakePredictor(), seller: new FakeSellerModel(), judge: new FakeJudge(), gapFinder: new FakeGapFinder() };
    case 'gemini': {
      const { models: chat } = openGemini();
      const { decisions } = openGemini('v1beta');
      return {
        buyer: connectBuyer(models, cap),
        predictor: new DecisionsPredictor(decisions, 'gemini-decision-2', cap),
        seller: new GeminiChatModel(chat, 'gemini-3.8-flash', cap, SELLER_MAX_OUTPUT),
        judge: new DecisionsJudge(decisions, 'gemini-decision-2', cap),
        gapFinder: new DecisionsGapFinder(decisions, 'gemini-decision-2', cap),
      };
    }
    default:
      throw new Error(`--models must be fake or gemini, not ${models}`);
  }
}

/** The real products. They are not part of the repository. */
export function openCatalog(): Catalog {
  const dir = join(ROOT, 'data/processed');
  if (!existsSync(dir)) throw new Error('This command needs the real products. See "Real products" in README.md, or start with: npm run loop');
  return loadCatalog(dir);
}

/** command: names the run folder unless --run does. */
export function openRun(command: string, args: CommonArgs) {
  const budgetUsd = Number(args.budget);
  if (!(budgetUsd >= 0)) throw new Error('--budget must be an amount in USD');
  if (args.models !== 'fake' && budgetUsd === 0) throw new Error('Paid models need --budget, in USD for the whole run');

  const dir = join(ROOT, 'runs', args.run ?? `${command}-${args.models}`);
  mkdirSync(dir, { recursive: true });
  const db = openRunFile(join(dir, 'run.sqlite'));
  const cap = new SqliteSpendCap(db, budgetUsd);
  return {
    cap,
    journal: new SqliteJournal(db),
    simulated: args.models === 'fake',
    spentUsd: () => cap.spentUsd(),
    save: (file: string, content: string) => writeFileSync(join(dir, file), content),
    close: () => db.close(),
  };
}

/** A run in which one provider plays every role. */
export function startRun(command: string, args: CommonArgs) {
  const { cap, ...run } = openRun(command, args);
  return { ...run, ...connect(args.models, cap) };
}
