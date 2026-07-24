import OpenAI from "openai";
import dotenv from "dotenv";

dotenv.config();
const AI_API_KEY = process.env.AI_API_KEY;
const AI_API_URL = process.env.AI_API_URL || "";
const MODEL = process.env.MODEL || "mistral-large-latest";

const openai = new OpenAI({
  apiKey: AI_API_KEY,
  baseURL: AI_API_URL.replace(/\/v1\/chat\/completions$/, "/v1").replace(/\/v1\/messages$/, "/v1") || undefined,
});

interface LLMMessage {
  role: "user" | "assistant" | "system";
  content: string;
}

interface LLMMessage {
  role: "user" | "assistant" | "system";
  content: string;
}

export async function callLLM(
  systemPrompt: string | undefined,
  userContent: string,
  extra: { tools?: any[]; tool_choice?: string; max_tokens?: number } = {}
): Promise<string> {
  console.log(`[LLM] ${MODEL} — gọi API...`);

  // Anthropic / Messages API format
  if (AI_API_URL.includes("/messages") && !MODEL.startsWith("mistral")) {
    const payload: any = {
      model: MODEL,
      max_tokens: extra.max_tokens || 1024,
      messages: [{ role: "user", content: userContent }],
      temperature: 0.2,
    };
    if (systemPrompt) payload.system = systemPrompt;

    const response = await fetch(AI_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${AI_API_KEY}`,
      },
      body: JSON.stringify(payload),
    });
    const data = await response.json();
    const content = data.content;
    let result: string;
    if (Array.isArray(content)) {
      const textParts = content.filter((c: any) => c.type === "text" || typeof c === "string");
      result = textParts
        .map((c: any) => typeof c === "string" ? c : (c.text ?? c.content ?? ""))
        .join("");
      if (!result) {
        const thinking = content
          .filter((c: any) => c.type === "thinking" && (c.thinking || c.text || c.content))
          .map((c: any) => c.thinking ?? c.text ?? c.content ?? "")
          .join("\n");
        result = thinking || "(empty)";
      }
    } else {
      result = String(content || "(empty)");
    }
    return result;
  }

  // OpenAI-compatible format via OpenAI SDK
  const messages: LLMMessage[] = [];
  if (systemPrompt) messages.push({ role: "system", content: systemPrompt });
  messages.push({ role: "user", content: userContent });

  try {
    const completion = await openai.chat.completions.create({
      model: MODEL,
      messages: messages as any,
      temperature: 0.2,
      max_tokens: extra.max_tokens,
      tools: extra.tools,
      tool_choice: extra.tool_choice as any,
    });

    const text = completion.choices?.[0]?.message?.content;
    if (text) return text;
    return `(LLM API trả response rỗng hoặc sai cấu trúc: ${JSON.stringify(completion).slice(0, 500)})`;
  } catch (err: any) {
    return `(LLM API error: ${err.message})`;
  }
}