const COMMON = new Set('a an the and or for with without of in to on not no by from at is my under all that best rated seller'.split(' '));
/** Keeps "0.38mm" in one piece. */
const WORD = /\d+\.\d+[a-z]*|[a-z0-9]+/gi;

/** The same as in scripts/attributes.py: lower case and without a plural s, so that "Bowls" and "bowl" are the same word. */
function stem(word: string): string {
  const lower = word.toLowerCase();
  const isPlural = lower.length > 3 && lower.endsWith('s') && !lower.endsWith('ss');
  return isPlural ? lower.slice(0, -1) : lower;
}

export const wordsOf = (text: string): Set<string> => new Set((text.match(WORD) ?? []).map(stem));

export const contentWordsOf = (text: string): Set<string> => new Set([...wordsOf(text)].filter((word) => !COMMON.has(word)));

/** Whether taking the word out leaves a visible gap, as in "2- Folder" or "6, & Labels". word: as wordsOf returns it. */
export const leavesGap = (text: string, word: string): boolean =>
  [...text.matchAll(WORD)].some(({ 0: found, index }) => {
    if (stem(found) !== word) return false;
    const [before, after] = [text.slice(0, index), text.slice(index + found.length)];
    return /(?:[-/&+'’.]|\d|\b(?:and|or|with|for|in|of|the|a|an))\s*$/i.test(before) || /^(?:[-/+'’]|\s*(?:&|and\b|or\b))/i.test(after);
  });

/** Also tidies the spaces and commas left behind. word: as wordsOf returns it. */
export const removeWord = (text: string, word: string): string =>
  text
    .replace(WORD, (found) => (stem(found) === word ? '' : found))
    .replace(/\s+(?=[\s,;:.)])/g, '')
    .replace(/([,;:])[,;:]+/g, '$1')
    .replace(/^[\s,;:]+|[\s,;:]+$/g, '');
