import { GoogleGenAI } from '@google/genai';

const TIMEOUT_MS = 120_000;

export function openGemini(apiVersion?: string): GoogleGenAI {
  // Passed explicitly because the SDK would otherwise prefer GOOGLE_API_KEY.
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error('GEMINI_API_KEY is missing. Put it in .env');
  return new GoogleGenAI({ apiKey, ...(apiVersion ? { apiVersion } : {}), httpOptions: { timeout: TIMEOUT_MS, retryOptions: { attempts: 4 } } });
}
