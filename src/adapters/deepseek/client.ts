// The one endpoint of DeepSeek that is needed here, in the format of its documentation.
export type ApiToolCall = { id: string; type: 'function'; function: { name: string; arguments: string } };
export type ApiMessage =
  | { role: 'system' | 'user'; content: string }
  | { role: 'tool'; tool_call_id: string; content: string }
  | { role: 'assistant'; content: string | null; reasoning_content?: string | null; tool_calls?: ApiToolCall[] };
export type CompletionRequest = {
  model: string;
  messages: ApiMessage[];
  tools: { type: 'function'; function: { name: string; description: string; parameters: Record<string, unknown> } }[];
  thinking: { type: 'enabled' | 'disabled' };
  reasoning_effort: 'low' | 'high' | 'max';
  max_tokens: number;
};
export type Completion = {
  choices: { message: Extract<ApiMessage, { role: 'assistant' }> }[];
  usage?: { prompt_cache_hit_tokens: number; prompt_cache_miss_tokens: number; completion_tokens: number };
};
export interface CompletionApi {
  complete(request: CompletionRequest): Promise<Completion>;
}

const URL = 'https://api.deepseek.com/chat/completions';
const TIMEOUT_MS = 180_000;
const ATTEMPTS = 4;
/** Too many requests, or a server that is down or overloaded. */
const WORTH_RETRYING = new Set([429, 500, 503, 504]);

export function openDeepSeek(fetchFrom: typeof fetch = fetch, firstWaitMs = 1000): CompletionApi {
  const apiKey = process.env.DEEPSEEK_API_KEY;
  if (!apiKey) throw new Error('DEEPSEEK_API_KEY is missing. Put it in .env');
  return {
    async complete(request) {
      for (let attempt = 1; ; attempt++) {
        const response = await fetchFrom(URL, {
          method: 'POST',
          headers: { 'content-type': 'application/json', authorization: `Bearer ${apiKey}` },
          body: JSON.stringify(request),
          signal: AbortSignal.timeout(TIMEOUT_MS),
        });
        if (response.ok) return (await response.json()) as Completion;
        if (attempt === ATTEMPTS || !WORTH_RETRYING.has(response.status)) {
          throw new Error(`DeepSeek answered ${response.status}: ${(await response.text()).slice(0, 300)}`);
        }
        await new Promise((done) => setTimeout(done, firstWaitMs * 2 ** (attempt - 1)));
      }
    },
  };
}
