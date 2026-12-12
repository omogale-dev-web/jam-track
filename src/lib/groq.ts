import { parseModelJson } from "./ai-json";

export class GenerationError extends Error {}

export const DEFAULT_MODEL = "openai/gpt-oss-120b";

interface ChatOptions {
  system: string;
  user: string;
  model: string;
  effort: "low" | "medium";
  /** Epoch ms after which we give up. */
  until: number;
  /** Prompt + this must stay under the free plan's 8,000 tokens per minute. */
  maxTokens?: number;
}

/** One Groq chat completion returning parsed JSON. Waits out per-minute rate limits. */
export async function groqJson(o: ChatOptions): Promise<unknown> {
  const key = process.env.GROQ_API_KEY;
  if (!key) throw new GenerationError("GROQ_API_KEY is not set on the server.");
  const base = process.env.GROQ_BASE_URL || "https://api.groq.com/openai/v1";

  let lastProblem = "no reply";
  for (let tries = 0; tries < 8; tries++) {
    const remaining = o.until - Date.now();
    if (remaining < 5000) break;
    let res: Response;
    try {
      res = await fetch(`${base}/chat/completions`, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        signal: AbortSignal.timeout(Math.min(remaining, 90_000)),
        cache: "no-store",
        body: JSON.stringify({
          model: o.model,
          messages: [
            { role: "system", content: o.system },
            { role: "user", content: o.user },
          ],
          temperature: 0.6,
          max_completion_tokens: o.maxTokens ?? 6000,
          ...(o.model.includes("gpt-oss") ? { reasoning_effort: o.effort, include_reasoning: false } : {}),
        }),
      });
    } catch (e) {
      // A slow or dropped request is retried instead of ending the whole exam.
      lastProblem = (e as Error).name === "TimeoutError" ? "Groq took too long to answer" : `network error: ${(e as Error).message}`;
      console.warn("Groq request failed:", lastProblem);
      continue;
    }

    if (res.status === 429) {
      lastProblem = "rate limit (429)";
      const wait = (Number(res.headers.get("retry-after")) || 20) * 1000 + 500;
      if (Date.now() + wait > o.until - 10_000) {
        throw new GenerationError("Groq's rate limit has been reached. Wait a while, or ask for fewer questions.");
      }
      await new Promise((r) => setTimeout(r, wait));
      continue;
    }
    if (res.status === 401) throw new GenerationError("Groq rejected the API key. Check GROQ_API_KEY.");
    if (res.status === 404) throw new GenerationError(`Groq does not offer the model "${o.model}". Check GROQ_MODEL.`);
    if (res.status >= 500) {
      lastProblem = `Groq server error (${res.status})`;
      console.warn("Groq error", res.status, "- retrying");
      await new Promise((r) => setTimeout(r, 2000 * (tries + 1)));
      continue;
    }
    if (!res.ok) {
      const body = await res.text();
      console.error("Groq error", res.status, body.slice(0, 500));
      throw new GenerationError(`Groq request failed (${res.status}). See the server log.`);
    }
    const json = await res.json();
    return parseModelJson(json.choices?.[0]?.message?.content ?? "");
  }
  throw new GenerationError(`The AI service did not respond in time (last problem: ${lastProblem}). Please try again, or ask for fewer questions.`);
}
