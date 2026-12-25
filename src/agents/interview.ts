// A conversation in which the model answers every message by filling in a form, that is, by calling the one tool it is given.
import { z } from 'zod';
import { addUp, NOTHING_SPENT, type Metered } from '../domain/metering.ts';
import type { Chat, ChatModel, Tool, ToolCall } from '../ports.ts';
import { toolFrom } from '../tools.ts';

export type Form<T> = { tool: Tool; schema: z.ZodType<T> };
export const formOf = <T>(name: string, description: string, schema: z.ZodType<T>): Form<T> => ({ tool: toolFrom(name, description, schema), schema });

const MAX_ATTEMPTS = 3;

export class Interview {
  private readonly chat: Chat;
  private total = NOTHING_SPENT;
  /** The last calls. The model expects the next message as their result. */
  private open: ToolCall[] = [];
  constructor(model: ChatModel, system: string) {
    this.chat = model.open(system);
  }

  get spent(): Metered {
    return this.total;
  }

  async ask<T>(message: Record<string, unknown>, { tool, schema }: Form<T>): Promise<T> {
    let next = message;
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      const { calls, ...spent } = await this.chat.send(this.open.length === 0 ? JSON.stringify(next) : this.open.map((call) => ({ call, output: next })), [tool]);
      this.total = addUp(this.total, spent);
      this.open = calls;
      const [answer] = calls;
      if (!answer) throw new Error(`The model did not call ${tool.name}`);
      const parsed = schema.safeParse(answer.args);
      if (answer.name === tool.name && parsed.success) return parsed.data;
      next = { error: parsed.success ? `Call ${tool.name}` : z.prettifyError(parsed.error) };
    }
    throw new Error(`The model did not fill in ${tool.name} correctly in ${MAX_ATTEMPTS} attempts`);
  }
}
