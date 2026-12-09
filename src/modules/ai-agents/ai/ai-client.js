const DEFAULT_TIMEOUT_MS = 60_000;
const DEFAULT_MAX_TOKENS = 2000;
const MAX_TOKENS_LIMIT = 4000;

function getAIConfig() {
  const baseURL = process.env.FREELLMAPI_BASE_URL;
  const apiKey = process.env.FREELLMAPI_API_KEY;
  const models = process.env.FREELLMAPI_MODELS;

  if (!baseURL || !apiKey || !models) {
    throw new Error("AI gateway sozlamalari topilmadi.");
  }

  let parsedURL;

  try {
    parsedURL = new URL(baseURL);
  } catch {
    throw new Error("AI gateway manzili noto'g'ri.");
  }

  if (!["http:", "https:"].includes(parsedURL.protocol)) {
    throw new Error("AI gateway protokoli noto'g'ri.");
  }

  const allowedModels = models
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

  if (allowedModels.length === 0) {
    throw new Error("AI modellari ro'yxati bo'sh.");
  }

  return {
    baseURL: baseURL.replace(/\/+$/, ""),
    apiKey,
    models: allowedModels,
  };
}

export async function generateAIResponse({
  system,
  prompt,
  model,
  maxTokens = DEFAULT_MAX_TOKENS,
  signal,
}) {
  if (typeof system !== "string" || !system.trim()) {
    throw new Error("Agent system prompt kiritilmagan.");
  }

  if (typeof prompt !== "string" || !prompt.trim()) {
    throw new Error("AI topshirig'i bo'sh.");
  }

  if (
    !Number.isInteger(maxTokens) ||
    maxTokens < 1 ||
    maxTokens > MAX_TOKENS_LIMIT
  ) {
    throw new Error("Token limiti noto'g'ri.");
  }

  if (signal !== undefined && !(signal instanceof AbortSignal)) {
    throw new Error("Abort signal noto'g'ri.");
  }

  if (signal?.aborted) {
    throw new Error("AI so'rovi bekor qilindi.");
  }

  const config = getAIConfig();
  const selectedModel = model || config.models[0];

  if (!config.models.includes(selectedModel)) {
    throw new Error("Tanlangan model ruxsat etilgan ro'yxatda yo'q.");
  }

  const controller = new AbortController();

  const abortFromParent = () => controller.abort();

  signal?.addEventListener("abort", abortFromParent, { once: true });

  const timeout = setTimeout(() => {
    controller.abort();
  }, DEFAULT_TIMEOUT_MS);

  try {
    const response = await fetch(
      `${config.baseURL}/chat/completions`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${config.apiKey}`,
        },
        body: JSON.stringify({
          model: selectedModel,
          messages: [
            { role: "system", content: system.trim() },
            { role: "user", content: prompt.trim() },
          ],
          max_tokens: maxTokens,
          reasoning_effort: "low",
          stream: false,
        }),
        signal: controller.signal,
      }
    );

    if (!response.ok) {
      throw new Error(`AI gateway xatosi: HTTP ${response.status}`);
    }

    const data = await response.json();
    const choice = data?.choices?.[0];
    const content = choice?.message?.content;

    if (typeof content !== "string" || !content.trim()) {
      throw new Error(
        `AI modeli bo'sh javob qaytardi. Finish reason: ${choice?.finish_reason || "unknown"}`
      );
    }

    return {
      success: true,
      model: data.model || selectedModel,
      content: content.trim(),
      finishReason: choice.finish_reason || null,
      usage: data.usage || null,
    };
  } catch (error) {
    if (error.name === "AbortError") {
      throw new Error(
        signal?.aborted
          ? "AI so'rovi bekor qilindi."
          : "AI gateway so'rovi vaqtida tugamadi."
      );
    }

    throw error;
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener("abort", abortFromParent);
  }
}