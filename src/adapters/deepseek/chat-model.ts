import { addUp, NOTHING_SPENT, type Usage } from '../../domain/metering.ts';
import type { Chat, ChatModel, SpendCap, Tool, ToolCall, ToolResult, Turn } from '../../ports.ts';
import { costOf } from '../pricing.ts';
import type { ApiMessage, ApiToolCall, Completion, CompletionApi, CompletionRequest } from './client.ts';

const MODEL = 'deepseek-flash';
/** In tokens, including thinking. */
const MAX_OUTPUT = 8192;
/** A model that thinks cannot be forced to call a tool, so it is reminded if it does not. */
const REMINDER = 'Answer by calling one of the tools.';
const MAX_REMINDERS = 2;

export class DeepSeekChatModel implements ChatModel {
  readonly id = `${MODEL}/low`;
  private readonly api: CompletionApi;
  private readonly cap: SpendCap;
  constructor(api: CompletionApi, cap: SpendCap) {
    this.api = api;
    this.cap = cap;
  }

  open(system: string): Chat {
    const messages: ApiMessage[] = [{ role: 'system', content: system }];
    return {
      send: async (message, tools) => {
        messages.push(...messagesOf(message));
        let spent = NOTHING_SPENT;
        for (let reminders = 0; ; reminders++) {
          const { answer, calls, ...turn } = await this.complete(messages, tools);
          spent = addUp(spent, turn);
          // Kept as received, because the model wants its reasoning back.
          messages.push(answer);
          if (calls.length > 0 || reminders === MAX_REMINDERS) return { ...spent, calls };
          messages.push({ role: 'user', content: REMINDER });
        }
      },
    };
  }

  private complete(messages: ApiMessage[], tools: readonly Tool[]): Promise<Turn & { answer: ApiMessage }> {
    const request: CompletionRequest = {
      model: MODEL,
      messages,
      tools: tools.map((tool) => ({ type: 'function', function: tool })),
      thinking: { type: 'enabled' },
      reasoning_effort: 'low',
      max_tokens: MAX_OUTPUT,
    };
    // One token per character is far more than the text can have.
    const worst = costOf(MODEL, { cachedInput: 0, freshInput: JSON.stringify(request).length, output: MAX_OUTPUT });
    return this.cap.run(MODEL, worst, async () => {
      const completion = await this.api.complete(request);
      const usage = usageOf(completion);
      const answer = completion.choices[0]?.message;
      if (!answer) throw new Error('The model gave no answer');
      return { answer, calls: (answer.tool_calls ?? []).map(callOf), usage, usd: costOf(MODEL, usage) };
    });
  }
}

function messagesOf(message: string | ToolResult[]): ApiMessage[] {
  if (typeof message === 'string') return [{ role: 'user', content: message }];
  return message.map(({ call, output }) => ({ role: 'tool', tool_call_id: call.id!, content: JSON.stringify(output) }));
}

function callOf({ id, function: { name, arguments: text } }: ApiToolCall): ToolCall {
  try {
    return { id, name, args: JSON.parse(text) };
  } catch {
    // Not valid JSON. Whoever receives the call turns it down and tells the model.
    return { id, name, args: text };
  }
}

function usageOf({ usage }: Completion): Usage {
  if (!usage) throw new Error('The model did not report its token usage');
  return { cachedInput: usage.prompt_cache_hit_tokens, freshInput: usage.prompt_cache_miss_tokens, output: usage.completion_tokens };
}
