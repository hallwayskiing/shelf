/** What a product page says about a need of a customer. */
export const NEED_ANSWERS = {
  met: 'The page says so, or it follows from what the page says',
  unmet: 'The page says something that rules it out',
  unstated: 'The page does not say enough to tell',
} as const;
export type NeedAnswer = keyof typeof NEED_ANSWERS;
