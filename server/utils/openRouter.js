import axios from "axios";
import { askGemini } from "./gemini.js";

export const askAI = async (messages) => {
  try {
    if (!messages || !Array.isArray(messages) || messages.length === 0) {
      throw new Error("Messages array is empty.");
    }

    // Gemini (free tier) is the primary model; OpenRouter is the fallback
    if (process.env.GEMINI_API_KEY) {
      try {
        return await askGemini(messages);
      } catch (error) {
        console.error("Gemini failed, falling back to OpenRouter:", error.message);
      }
    }

    const response = await axios.post(
      "https://openrouter.ai/api/v1/chat/completions",
      {
       model: "deepseek/deepseek-chat",  // ← free DeepSeek V3
        messages: messages,
        temperature: 0.7,
        max_tokens: 2000,
        response_format: { type: "json_object" }       // ← enforce JSON output
      },
      {
        headers: {
          Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
          "Content-Type": "application/json",
          "X-Title": "Component Generator"
        }
      }
    );

    const content = response?.data?.choices?.[0]?.message?.content;

    if (!content || !content.trim()) {
      throw new Error("AI returned empty response.");
    }

    return content;

  } catch (error) {
    console.error("OpenRouter Error:", error.response?.data || error.message);
    throw new Error("OpenRouter API Error");
  }
};