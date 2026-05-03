const AI_SERVICE_URL = process.env.AI_SERVICE_URL;

if (!AI_SERVICE_URL) {
  throw new Error("AI_SERVICE_URL is not set");
}

type PostToAIOptions = {
  timeoutMs?: number;
};

export async function postToAI(
  path: string,
  token: string,
  body: unknown,
  options: PostToAIOptions = {}
) {
  const url = new URL(path, AI_SERVICE_URL).toString();

  const controller = new AbortController();
  const timeoutMs = options.timeoutMs ?? 45_000;
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(body ?? {}),
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timeout);
  }

  // Some upstream errors return non-JSON bodies; prefer JSON but fall back to text.
  const text = await res.text();
  let data: any = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = {};
  }

  if (!res.ok) {
    const upstreamMsg =
      data?.error ||
      data?.detail ||
      data?.message ||
      (text && text.length < 500 ? text : "AI service error");
    throw new Error(`[AI ${res.status}] ${upstreamMsg} (url: ${url})`);
  }

  return data;
}
