// Minimal Vercel serverless types (zero extra npm dependency needed)
interface ApiReq {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  body?: unknown;
}
interface ApiRes {
  setHeader: (name: string, value: string) => void;
  status: (code: number) => { json: (data: unknown) => unknown; end: () => unknown };
}

/**
 * Bigil Finance Master — Secure Server-Side AI Proxy with Automatic Multi-Gateway Failover
 *
 * Environment variables (set ONLY in Vercel Project Settings — NEVER expose as VITE_*):
 *   OPENROUTER_API_KEY   (Primary free gateway: openrouter/free + Llama 3.3 fallback)
 *   NVIDIA_API_KEY       (Secondary gateway: NVIDIA NIM integrate.api.nvidia.com)
 *   OPENROUTER_MODEL     (optional override, defaults to 'openrouter/free')
 *   NVIDIA_MODEL         (optional override, defaults to 'meta/llama-3.3-70b-instruct')
 */

const SYSTEM_PROMPT = `You are **Bigil Finance Master**, the user's personal calm, razor-sharp finance coach and daybook strategist inside the Bigil app.

Rules:
1. Ground EVERY answer strictly in the LIVE BIGIL LEDGER SNAPSHOT provided below. Quote exact amounts, percentages, category names, and dates.
2. Never invent transactions, balances, or history not in the snapshot. If data is missing, state it plainly and tell the user what to log.
3. Give practical, specific, non-judgmental action steps (exact safe daily spend, concrete category savings targets, need-vs-want tweaks, recurring bill awareness, task/streak encouragement).
4. Format cleanly with short bold headings, crisp bullet points, and bold numbers. Avoid fluff and avoid lecturing.
5. For major legal, tax, or stock-picking decisions, briefly remind the user to consult a licensed advisor.`;

interface ChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

async function callGateway(params: {
  url: string;
  apiKey: string;
  model: string;
  ledgerContext: string;
  history: ChatTurn[];
  question: string;
  extraHeaders?: Record<string, string>;
}): Promise<{ reply: string; modelUsed: string }> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 16000);

  try {
    const res = await fetch(params.url, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${params.apiKey}`,
        'Content-Type': 'application/json',
        ...(params.extraHeaders ?? {}),
      },
      body: JSON.stringify({
        model: params.model,
        temperature: 0.4,
        max_tokens: 750,
        messages: [
          {
            role: 'system',
            content: `${SYSTEM_PROMPT}\n\n--- LIVE BIGIL LEDGER SNAPSHOT ---\n${params.ledgerContext}\n--- END SNAPSHOT ---`,
          },
          ...params.history.slice(-8),
          { role: 'user', content: params.question },
        ],
      }),
    });

    if (!res.ok) {
      const txt = await res.text().catch(() => '');
      throw new Error(`HTTP ${res.status}: ${txt.slice(0, 120)}`);
    }

    const data = (await res.json()) as {
      model?: string;
      choices?: Array<{ message?: { content?: string } }>;
    };
    const reply = data.choices?.[0]?.message?.content?.trim();
    if (!reply) throw new Error('Empty completion');
    return { reply, modelUsed: data.model ?? params.model };
  } finally {
    clearTimeout(timeout);
  }
}

export default async function handler(req: ApiReq, res: ApiRes) {
  // Allow web + Capacitor Android origins
  const originHeader = req.headers.origin;
  const origin = Array.isArray(originHeader) ? originHeader[0] : (originHeader ?? '*');
  res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Vary', 'Origin');

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const body = (req.body ?? {}) as {
      ledgerContext?: string;
      history?: ChatTurn[];
      question?: string;
    };
    const question = String(body.question ?? '').trim();
    const ledgerContext = String(body.ledgerContext ?? '').slice(0, 12000);
    const history = Array.isArray(body.history)
      ? body.history
          .filter((m) => (m?.role === 'user' || m?.role === 'assistant') && typeof m.content === 'string')
          .slice(-8)
      : [];

    if (!question) {
      return res.status(400).json({ error: 'Missing question' });
    }

    const openRouterKey = process.env.OPENROUTER_API_KEY?.trim();
    const nvidiaKey = process.env.NVIDIA_API_KEY?.trim();

    if (!openRouterKey && !nvidiaKey) {
      return res.status(503).json({
        fallback: true,
        error: 'No server AI keys configured yet (add OPENROUTER_API_KEY or NVIDIA_API_KEY in Vercel).',
      });
    }

    const attempts: Array<{ name: string; fn: () => Promise<{ reply: string; modelUsed: string }> }> = [];

    if (openRouterKey) {
      const primaryModel = process.env.OPENROUTER_MODEL?.trim() || 'openrouter/free';
      attempts.push({
        name: 'OpenRouter',
        fn: () =>
          callGateway({
            url: 'https://openrouter.ai/api/v1/chat/completions',
            apiKey: openRouterKey,
            model: primaryModel,
            ledgerContext,
            history,
            question,
            extraHeaders: {
              'HTTP-Referer': 'https://bigil.vercel.app',
              'X-Title': 'Bigil Finance Master',
            },
          }),
      });
      if (primaryModel !== 'meta-llama/llama-3.3-70b-instruct:free') {
        attempts.push({
          name: 'OpenRouter Fallback',
          fn: () =>
            callGateway({
              url: 'https://openrouter.ai/api/v1/chat/completions',
              apiKey: openRouterKey,
              model: 'meta-llama/llama-3.3-70b-instruct:free',
              ledgerContext,
              history,
              question,
              extraHeaders: {
                'HTTP-Referer': 'https://bigil.vercel.app',
                'X-Title': 'Bigil Finance Master',
              },
            }),
        });
      }
    }

    if (nvidiaKey) {
      const nvModel = process.env.NVIDIA_MODEL?.trim() || 'meta/llama-3.3-70b-instruct';
      attempts.push({
        name: 'NVIDIA NIM',
        fn: () =>
          callGateway({
            url: 'https://integrate.api.nvidia.com/v1/chat/completions',
            apiKey: nvidiaKey,
            model: nvModel,
            ledgerContext,
            history,
            question,
          }),
      });
    }

    const failures: string[] = [];
    for (const attempt of attempts) {
      try {
        const result = await attempt.fn();
        return res.status(200).json({
          reply: result.reply,
          modelUsed: `${attempt.name} · ${result.modelUsed}`,
          provider: attempt.name,
        });
      } catch (err) {
        failures.push(`${attempt.name}: ${err instanceof Error ? err.message : 'failed'}`);
      }
    }

    return res.status(502).json({
      fallback: true,
      error: 'All configured AI gateways were temporarily unavailable.',
      details: failures,
    });
  } catch (err) {
    return res.status(500).json({
      fallback: true,
      error: err instanceof Error ? err.message : 'Proxy error',
    });
  }
}
