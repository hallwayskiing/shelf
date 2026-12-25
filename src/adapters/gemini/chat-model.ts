import { FunctionCallingConfigMode, ThinkingLevel, type Content, type GenerateContentResponse, type GoogleGenAI, type Part } from '@google/genai';
import type { Usage } from '../../domain/metering.ts';
import type { Chat, ChatModel, SpendCap, Tool, ToolResult, Turn } from '../../ports.ts';
import { costOf, type PricedModel } from '../pricing.ts';

const DEFAULT_MAX_OUTPUT = 4096;

export type GenerateApi = Pick<GoogleGenAI['models'], 'generateContent'>;

export class GeminiChatModel implements ChatModel {
  readonly id: string;
  private readonly api: GenerateApi;
  private readonly model: PricedModel;
  private readonly cap: SpendCap;
  private readonly maxOutput: number;
  /** maxOutput: in tokens, including thinking. */
  constructor(api: GenerateApi, model: PricedModel, cap: SpendCap, maxOutput = DEFAULT_MAX_OUTPUT) {
    this.api = api;
    this.model = model;
    this.cap = cap;
    this.maxOutput = maxOutput;
    this.id = `${model}/low${maxOutput === DEFAULT_MAX_OUTPUT ? '' : `/${maxOutput}`}`;
  }

  open(system: string): Chat {
    const contents: Content[] = [];
    return {
      send: async (message, tools) => {
        contents.push({ role: 'user', parts: partsOf(message) });
        const { content, ...turn } = await this.generate(system, contents, tools);
        // Kept as received, because it carries signatures that the model wants back.
        contents.push(content);
        return turn;
      },
    };
  }

  private generate(system: string, contents: Content[], tools: readonly Tool[]): Promise<Turn & { content: Content }> {
    const declarations = tools.map(({ name, description, parameters }) => ({ name, description, parametersJsonSchema: parameters }));
    // One token per character is far more than the text can have.
    const mostInput = system.length + JSON.stringify([contents, declarations]).length;
    const worst = costOf(this.model, { cachedInput: 0, freshInput: mostInput, output: this.maxOutput });
    return this.cap.run(this.model, worst, async () => {
      const response = await this.api.generateContent({
        model: this.model,
        contents,
        config: {
          systemInstruction: system,
          maxOutputTokens: this.maxOutput,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          tools: [{ functionDeclarations: declarations }],
          toolConfig: { functionCallingConfig: { mode: FunctionCallingConfigMode.ANY } },
        },
      });
      const usage = usageOf(response);
      const content = response.candidates?.[0]?.content ?? { role: 'model', parts: [] };
      const calls = (content.parts ?? []).flatMap(({ functionCall: call }) =>
        call?.name ? [{ name: call.name, args: call.args, ...(call.id ? { id: call.id } : {}) }] : []);
      return { content, calls, usage, usd: costOf(this.model, usage) };
    });
  }
}

function partsOf(message: string | ToolResult[]): Part[] {
  if (typeof message === 'string') return [{ text: message }];
  return message.map(({ call: { id, name }, output }) => ({ functionResponse: { name, response: output, ...(id ? { id } : {}) } }));
}

function usageOf({ usageMetadata: u }: GenerateContentResponse): Usage {
  if (u?.promptTokenCount === undefined || u.totalTokenCount === undefined) throw new Error('The model did not report its token usage');
  const cachedInput = u.cachedContentTokenCount ?? 0;
  // What is not input is visible output and thinking, both billed as output.
  return { cachedInput, freshInput: u.promptTokenCount - cachedInput, output: u.totalTokenCount - u.promptTokenCount };
}
