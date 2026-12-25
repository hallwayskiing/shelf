export const percent = (x: number) => `${(100 * x).toFixed(1)}%`;
export const points = (x: number) => `${x >= 0 ? '+' : ''}${(100 * x).toFixed(1)}`;
export const usd = (x: number) => `$${x.toFixed(5)}`;

export function table(head: string[], rows: string[][]): string {
  return [head, head.map(() => '---'), ...rows].map((cells) => `| ${cells.join(' | ')} |`).join('\n');
}
