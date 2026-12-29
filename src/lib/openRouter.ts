export interface AdvisorMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
  modelUsed?: string;
}

export const FREE_OPENROUTER_MODELS = [
  { id: 'openrouter/free', label: 'Auto Free (Best available)' },
  { id: 'meta-llama/llama-3.3-70b-instruct:free', label: 'Llama 3.3 70B (Free)' },
  { id: 'google/gemma-3-27b-it:free', label: 'Gemma 3 27B (Free)' },
  { id: 'deepseek/deepseek-chat-v3-0324:free', label: 'DeepSeek V3 (Free)' },
] as const;

const KEY_STORAGE = 'bigil_openrouter_api_key';
const MODEL_STORAGE = 'bigil_openrouter_model';
const CHAT_STORAGE = 'bigil_advisor_chat_v1';

export function getSavedOpenRouterKey(): string {
  const envKey = (import.meta.env.VITE_OPENROUTER_API_KEY as string | undefined)?.trim();
  if (envKey) return envKey;
  if (typeof localStorage === 'undefined') return '';
  return localStorage.getItem(KEY_STORAGE)?.trim() ?? '';
}

export function setSavedOpenRouterKey(key: string): void {
  if (typeof localStorage === 'undefined') return;
  const trimmed = key.trim();
  if (!trimmed) localStorage.removeItem(KEY_STORAGE);
  else localStorage.setItem(KEY_STORAGE, trimmed);
}

export function getSavedOpenRouterModel(): string {
  if (typeof localStorage === 'undefined') return FREE_OPENROUTER_MODELS[0].id;
  return localStorage.getItem(MODEL_STORAGE) || FREE_OPENROUTER_MODELS[0].id;
}

export function setSavedOpenRouterModel(modelId: string): void {
  if (typeof localStorage === 'undefined') return;
  localStorage.setItem(MODEL_STORAGE, modelId);
}

export function loadChatHistory(): AdvisorMessage[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(CHAT_STORAGE);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(-40) : [];
  } catch {
    return [];
  }
}

export function saveChatHistory(messages: AdvisorMessage[]): void {
  if (typeof localStorage === 'undefined') return;
  localStorage.setItem(CHAT_STORAGE, JSON.stringify(messages.slice(-40)));
}

const SYSTEM_PROMPT = `You are **Bigil Finance Master**, the user's personal calm, razor-sharp finance coach and daybook strategist inside the Bigil app.

Rules:
1. Ground EVERY answer strictly in the LIVE BIGIL LEDGER SNAPSHOT provided below. Always quote exact amounts, percentages, category names, and dates.
2. Never invent transactions, balances, or history that are not in the snapshot. If data is missing, state it plainly and say what to log.
3. Give practical, specific, non-judgmental action steps (exact safe daily spend, concrete category savings targets, need-vs-want tweaks, recurring bill awareness, task/streak encouragement).
4. Format cleanly using short headings, crisp bullet lists, and bold numbers. Avoid fluff and avoid lecturing.
5. For major legal, tax, or stock-picking decisions, briefly remind the user to consult a licensed advisor.`;

export async function askOpenRouterFinanceMaster(params: {
  apiKey: string;
  model: string;
  ledgerContext: string;
  history: AdvisorMessage[];
  userQuestion: string;
}): Promise<{ reply: string; modelUsed: string }> {
  const { apiKey, model, ledgerContext, history, userQuestion } = params;

  const recentTurns = history.slice(-8).map((m) => ({
    role: m.role,
    content: m.content,
  }));

  const body = {
    model: model || 'openrouter/free',
    temperature: 0.4,
    max_tokens: 800,
    messages: [
      {
        role: 'system',
        content: `${SYSTEM_PROMPT}\n\n--- LIVE BIGIL LEDGER SNAPSHOT ---\n${ledgerContext}\n--- END SNAPSHOT ---`,
      },
      ...recentTurns,
      { role: 'user', content: userQuestion },
    ],
  };

  const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': typeof window !== 'undefined' ? window.location.origin : 'https://bigil.app',
      'X-Title': 'Bigil Finance Master',
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(
      res.status === 401
        ? 'Invalid OpenRouter API key. Double-check your key in the settings button above.'
        : res.status === 429
          ? 'This free model is briefly rate-limited. Try again in a few seconds or switch models.'
          : `OpenRouter error (${res.status}): ${errText.slice(0, 140)}`
    );
  }

  const data = (await res.json()) as {
    model?: string;
    choices?: Array<{ message?: { content?: string } }>;
  };

  const reply = data.choices?.[0]?.message?.content?.trim();
  if (!reply) {
    throw new Error('Received an empty response from the model. Try another free model.');
  }

  return { reply, modelUsed: data.model ?? model };
}
