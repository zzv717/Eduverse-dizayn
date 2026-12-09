const baseURL = process.env.FREELLMAPI_BASE_URL;
const apiKey = process.env.FREELLMAPI_API_KEY;
const models = (process.env.FREELLMAPI_MODELS || "")
  .split(",")
  .map((model) => model.trim())
  .filter(Boolean);

const response = await fetch(
  `${baseURL.replace(/\/+$/, "")}/chat/completions`,
  {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: models[0],
      messages: [
        {
          role: "user",
          content: "Say hello in one short sentence.",
        },
      ],
      max_tokens: 500,
      stream: false,
      reasoning_effort: "low",
    }),
  }
);

const data = await response.json();

console.log("HTTP:", response.status);
console.log("MODEL:", data.model);
console.log("FINISH:", data.choices?.[0]?.finish_reason);
console.log("CONTENT:", JSON.stringify(data.choices?.[0]?.message?.content));
console.log("REASONING LENGTH:", data.choices?.[0]?.message?.reasoning?.length ?? 0);
console.log("USAGE:", data.usage);