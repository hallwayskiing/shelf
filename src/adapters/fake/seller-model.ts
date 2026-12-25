// Plays the seller and the agents on the seller's side without a model. It moves words of the search into the title, passes on
// what the merchant has confirmed, and always makes two things up: a number, which the rules catch, and praise, which takes a checker to find.
import { LIMITS, type Draft, type Rejection } from '../../domain/draft.ts';
import type { Cause, Problem } from '../../domain/proposal.ts';
import { contentWordsOf, wordsOf } from '../../domain/words.ts';
import type { Chat, ChatModel, Turn } from '../../ports.ts';
import type { Page } from '../../shop/pages.ts';
import { asIfReal } from './metering.ts';

const MADE_UP = ['Trusted by 98765 experts.', 'Loved by professionals everywhere.'];

/** The fake verifier goes by the share of known words. */
const KNOWN_ENOUGH = 0.8;

type Received = { search: string; items: Page[]; visits: { customer: string }[]; facts: string[]; newFacts: string[]; questions: { question: number; text: string }[]; knownFacts: { fact: number; text: string }[]; statements: { statement: number; text: string }[]; rejected: Rejection[] };

export class FakeSellerModel implements ChatModel {
  readonly id = 'fake-seller-v2';

  open(system: string): Chat {
    let received: Partial<Received> = {};
    let draft: Draft | undefined;
    let charactersRead = system.length;

    const write = (): Draft => {
      const { search = '', facts = [], newFacts = [], rejected = [] } = received;
      const isRejected = (statement: string) => rejected.some((r) => r.statement === statement);
      const old = draft ?? firstDraft(search, facts, newFacts);
      return { ...old, title: isRejected(old.title) ? facts[0]! : old.title, features: old.features.filter((f) => !isRejected(f)) };
    };

    const answers: Record<string, () => unknown> = {
      report_problems: () => ({ problems: problemsOf(received) }),
      submit_draft: () => (draft = write()),
      give_answers: () => ({ answers: received.questions!.map(({ question, text }) => ({ question, fact: factAbout(text, received.knownFacts!) })) }),
      give_verdicts: () => ({
        verdicts: received.statements!.map(({ statement, text }) => ({
          statement, reason: 'By the share of known words', supported: shareOfKnownWords(text, received.facts!) > KNOWN_ENOUGH,
        })),
      }),
    };

    return {
      async send(message, [tool]): Promise<Turn> {
        const news = typeof message === 'string' ? (JSON.parse(message) as Partial<Received>) : (message[0]!.output as Partial<Received>);
        received = { ...received, ...news };
        charactersRead += JSON.stringify(message).length;
        const args = answers[tool!.name]!();
        return { calls: [{ name: tool!.name, args }], ...asIfReal(charactersRead, JSON.stringify(args).length) };
      },
    };
  }
}

/** Blames words that are missing from the title or the page, and the price if there are none. The customers may have said more than the search. */
function problemsOf({ search = '', items = [], visits = [] }: Partial<Received>): Problem[] {
  const { title = '', brand, ...rest } = items[0] ?? {};
  const buried = wordsToMove(search, `${title} ${brand}`, JSON.stringify(rest));
  const need = visits[0]?.customer.split('\n').slice(1).find((line) => !/cares most about|price must not/.test(line)) ?? '';
  const unstated = [...contentWordsOf(`${search} ${need}`).difference(wordsOf(JSON.stringify(items[0] ?? {})))];
  const cause: Cause = buried.length > 0 ? 'buried' : unstated.length > 0 ? 'unstated' : 'price';
  const missing = (cause === 'buried' ? buried : unstated).join(' ').slice(0, 100);
  return [{ cause, problem: 'Customers search for something else', evidence: 'They bought other items', missing, question: cause === 'unstated' ? `What about ${missing}?` : '', remedy: 'Say it, or lower the price' }];
}

/** The number of the fact that shares most words with the question, or 0. */
function factAbout(question: string, facts: Received['knownFacts']): number {
  const shared = (text: string) => contentWordsOf(text).intersection(contentWordsOf(question)).size;
  const [best] = facts.toSorted((a, b) => shared(b.text) - shared(a.text));
  return best && shared(best.text) > 0 ? best.fact : 0;
}

/** Words of the search that are stated, but not in the title. */
function wordsToMove(search: string, title: string, rest: string): string[] {
  const known = wordsOf(rest);
  return [...contentWordsOf(search).difference(wordsOf(title))].filter((word) => known.has(word));
}

function shareOfKnownWords(statement: string, facts: readonly string[]): number {
  const words = contentWordsOf(statement);
  return words.intersection(wordsOf(facts.join('\n'))).size / Math.max(1, words.size);
}

function firstDraft(search: string, facts: string[], newFacts: string[]): Draft {
  const [title = '', ...rest] = facts;
  const missing = wordsToMove(search, title, rest.join('\n'));
  const short = [...new Set([...newFacts, ...rest])].filter((fact) => fact.length <= LIMITS.statement).slice(0, LIMITS.features - MADE_UP.length);
  return { title: [...missing, title].join(' ').slice(0, LIMITS.title), features: [...short, ...MADE_UP], description: [] };
}
