// Work that is done at most once, also when it is asked for twice at the same time or again after a restart.
import { createHash } from 'node:crypto';
import type { Journal } from '../ports.ts';

export class Memory {
  private readonly journal: Journal;
  private readonly running = new Map<string, Promise<unknown>>();
  constructor(journal: Journal) {
    this.journal = journal;
  }

  /** question: everything the result depends on, so that a changed prompt, model or listing is never answered from memory. */
  once<T>(question: unknown, work: () => Promise<T>): Promise<T> {
    const key = createHash('sha256').update(JSON.stringify(question)).digest('hex');
    const running = this.running.get(key) as Promise<T> | undefined;
    if (running) return running;
    const started = this.findOrDo(key, work).finally(() => this.running.delete(key));
    this.running.set(key, started);
    return started;
  }

  private async findOrDo<T>(key: string, work: () => Promise<T>): Promise<T> {
    const known = this.journal.find<T>(key);
    if (known) return known;
    const result = await work();
    this.journal.save(key, result);
    return result;
  }
}
