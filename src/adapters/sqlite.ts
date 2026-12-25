// One SQLite file per run holds finished work and money.
import { DatabaseSync } from 'node:sqlite';
import type { Metered } from '../domain/metering.ts';
import { BudgetExceeded, type Journal, type SpendCap } from '../ports.ts';

export function openRunFile(file: string): DatabaseSync {
  const db = new DatabaseSync(file);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA synchronous = FULL;
    CREATE TABLE IF NOT EXISTS results (key TEXT PRIMARY KEY, result TEXT NOT NULL) WITHOUT ROWID;
    CREATE TABLE IF NOT EXISTS spend (id INTEGER PRIMARY KEY, what TEXT NOT NULL, usd REAL NOT NULL, settled INTEGER NOT NULL DEFAULT 0);`);
  return db;
}

export class SqliteJournal implements Journal {
  private readonly db: DatabaseSync;
  constructor(db: DatabaseSync) {
    this.db = db;
  }

  find<T>(key: string): T | undefined {
    const row = this.db.prepare('SELECT result FROM results WHERE key = ?').get(key);
    return row && (JSON.parse(row.result as string) as T);
  }

  save(key: string, result: unknown): void {
    this.db.prepare('INSERT OR REPLACE INTO results VALUES (?, ?)').run(key, JSON.stringify(result));
  }
}

/** The limit covers the whole run, however often it is restarted. */
export class SqliteSpendCap implements SpendCap {
  private readonly db: DatabaseSync;
  private readonly limitUsd: number;
  constructor(db: DatabaseSync, limitUsd: number) {
    this.db = db;
    this.limitUsd = limitUsd;
  }

  spentUsd(): number {
    return this.db.prepare('SELECT coalesce(sum(usd), 0) AS usd FROM spend').get()!.usd as number;
  }

  /**
   * Sets the worst case aside before the call, so that parallel calls cannot overspend together.
   * If the call fails or the process dies, the amount stays, because the call may have been billed.
   */
  async run<T extends Metered>(what: string, worstUsd: number, call: () => Promise<T>): Promise<T> {
    const spent = this.spentUsd();
    if (spent + worstUsd > this.limitUsd) {
      throw new BudgetExceeded(`${what} may cost $${worstUsd.toFixed(4)}, but $${spent.toFixed(4)} of $${this.limitUsd.toFixed(2)} is used`);
    }
    const { lastInsertRowid } = this.db.prepare('INSERT INTO spend (what, usd) VALUES (?, ?)').run(what, worstUsd);
    const result = await call();
    this.db.prepare('UPDATE spend SET usd = ?, settled = 1 WHERE id = ?').run(result.usd, lastInsertRowid);
    return result;
  }
}
