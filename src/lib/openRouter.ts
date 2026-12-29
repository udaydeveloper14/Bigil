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

function getProxyEndpoint(): string {
  const base = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') ?? '';
  return `${base}/api/advisor`;
}

/**
 * Multi-tier zero-error Finance Master request:
 *   Tier 1: Secure Vercel serverless proxy `/api/advisor` (OpenRouter -> NVIDIA NIM failover)
 *           Friends NEVER need to paste any API key!
 *   Tier 2: Optional personal OpenRouter key saved by the user on-device
 *   Tier 3: Returns null so caller falls back gracefully to Bigil's live Local Engine
 */
export async function askFinanceMasterWithFailover(params: {
  ledgerContext: string;
  history: AdvisorMessage[];
  userQuestion: string;
  personalOpenRouterKey?: string;
  personalModel?: string;
}): Promise<{ reply: string; modelUsed: string } | null> {
  const { ledgerContext, history, userQuestion, personalOpenRouterKey, personalModel } = params;
  const recentTurns = history.slice(-8).map((m) => ({ role: m.role, content: m.content }));

  // Tier 1: Secure server proxy (OpenRouter + NVIDIA NIM auto-failover)
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 28000);
    const res = await fetch(getProxyEndpoint(), {
      method: 'POST',
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ledgerContext,
        history: recentTurns,
        question: userQuestion,
      }),
    });
    clearTimeout(timer);

    if (res.ok) {
      const data = (await res.json()) as { reply?: string; modelUsed?: string };
      if (data.reply?.trim()) {
        return {
          reply: data.reply.trim(),
          modelUsed: data.modelUsed ?? 'Bigil Cloud AI',
        };
      }
    }
  } catch {
    // Proxy not reachable (e.g. local dev without vercel dev or offline) — fall through cleanly
  }

  // Tier 2: Optional user-entered personal key
  const key = personalOpenRouterKey?.trim();
  if (key) {
    try {
      const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${key}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': typeof window !== 'undefined' ? window.location.origin : 'https://bigil.vercel.app',
          'X-Title': 'Bigil Finance Master',
        },
        body: JSON.stringify({
          model: personalModel || 'openrouter/free',
          temperature: 0.4,
          max_tokens: 750,
          messages: [
            {
              role: 'system',
              content: `You are Bigil Finance Master. Ground every reply strictly in this live ledger snapshot and cite exact amounts.\n\n${ledgerContext}`,
            },
            ...recentTurns,
            { role: 'user', content: userQuestion },
          ],
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { model?: string; choices?: Array<{ message?: { content?: string } }> };
        const reply = data.choices?.[0]?.message?.content?.trim();
        if (reply) return { reply, modelUsed: data.model ?? personalModel ?? 'OpenRouter' };
      }
    } catch {
      // Gracefully fall through to Tier 3
    }
  }

  // Tier 3: Signal caller to use local analytical engine cleanly without throwing ugly errors
  return null;
}
