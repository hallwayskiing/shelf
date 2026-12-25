import { z } from 'zod';
import type { Tool } from './ports.ts';

export function toolFrom(name: string, description: string, args: z.ZodType): Tool {
  const { $schema: _, ...parameters } = z.toJSONSchema(args);
  return { name, description, parameters };
}
