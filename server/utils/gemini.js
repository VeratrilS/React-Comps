import axios from "axios";

// Tried in order: flash-lite is fast and rarely overloaded; flash is the fallback
const GEMINI_MODELS = (process.env.GEMINI_MODELS || "gemini-flash-lite-latest,gemini-flash-latest")
  .split(",")
  .map((m) => m.trim())
  .filter(Boolean);

// 429 = rate limited, 500/503 = overloaded: worth retrying or trying the next model
const RETRYABLE = new Set([429, 500, 503]);

const callGemini = async (model, messages) => {
  // Gemini takes system prompts separately and calls the assistant role "model"
  const system = messages.filter((m) => m.role === "system").map((m) => m.content).join("\n\n");
  const contents = messages
    .filter((m) => m.role !== "system")
    .map((m) => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content }] }));

  const response = await axios.post(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
    {
      ...(system && { systemInstruction: { parts: [{ text: system }] } }),
      contents,
      generationConfig: {
        temperature: 0.7,
        maxOutputTokens: 8192,
        responseMimeType: "application/json", // ← enforce JSON output
      },
    },
    {
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": process.env.GEMINI_API_KEY,
      },
      timeout: 25000,
    }
  );

  const content = response?.data?.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("");

  if (!content || !content.trim()) {
    throw new Error("Gemini returned empty response.");
  }

  return content;
};

export const askGemini = async (messages) => {
  let lastError;

  for (const model of GEMINI_MODELS) {
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        return await callGemini(model, messages);
      } catch (error) {
        lastError = error;
        const status = error.response?.status;
        console.error(`Gemini Error (${model}, attempt ${attempt}):`, status, error.response?.data?.error?.message || error.message);
        if (!RETRYABLE.has(status)) break; // e.g. bad request: no point retrying this model
        if (attempt === 1) await new Promise((r) => setTimeout(r, 1500));
      }
    }
  }

  throw lastError || new Error("Gemini API Error");
};
