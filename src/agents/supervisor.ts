import dotenv from "dotenv";
import { AgentStateType } from "./types.js";
import { agents, type AgentName } from "./agents.js";
import { HumanMessage, BaseMessage } from "@langchain/core/messages";
import { callLLM } from "../llm/llm.js";

dotenv.config();

function parseJsonBlock(raw: string): any {
  const cleaned = raw.replace(/```(?:json)?/gi, "").trim();
  const start = cleaned.indexOf("{");
  if (start === -1) throw new Error("No JSON found");
  let depth = 0, inString = false, escape = false, end = -1;
  for (let i = start; i < cleaned.length; i++) {
    const ch = cleaned[i];
    if (escape) { escape = false; continue; }
    if (ch === "\\" && inString) { escape = true; continue; }
    if (ch === '"' && !escape) { inString = !inString; continue; }
    if (inString) continue;
    if (ch === "{") depth++;
    else if (ch === "}") { depth--; if (depth === 0) { end = i; break; } }
  }
  if (end === -1) throw new Error("Unbalanced JSON");
  return JSON.parse(cleaned.slice(start, end + 1));
}

/**
 * Lấy "type" của một message một cách an toàn, bất kể nó có phải instance
 * BaseMessage thật (có ._getType()) hay chỉ là plain object (do một node nào
 * đó push message dạng {content, name} thay vì new HumanMessage(...)).
 *
 * Đây là điểm sửa chính: KHÔNG bao giờ gọi thẳng m._getType() nữa ở bất kỳ
 * đâu trong file này — luôn đi qua hàm này.
 */
function safeGetType(m: unknown): string | undefined {
  if (!m || typeof m !== "object") return undefined;
  const anyM = m as any;
  if (m instanceof BaseMessage) return m._getType();
  if (typeof anyM._getType === "function") {
    try { return anyM._getType(); } catch { /* rơi xuống fallback bên dưới */ }
  }
  if (typeof anyM.getType === "function") {
    try { return anyM.getType(); } catch { /* rơi xuống fallback */ }
  }
  // Fallback cho plain object: BaseMessage.toJSON()/serialize thường có "type",
  // hoặc message dạng OpenAI-style có "role".
  if (typeof anyM.type === "string") {
    if (anyM.type === "human" || anyM.type === "ai" || anyM.type === "system") return anyM.type;
  }
  if (anyM.role === "user") return "human";
  if (anyM.role === "assistant") return "ai";
  return undefined;
}

function safeContent(m: unknown): string {
  if (!m || typeof m !== "object") return "";
  const c = (m as any).content;
  if (typeof c === "string") return c;
  if (c === null || c === undefined) return "";
  try { return JSON.stringify(c); } catch { return String(c); }
}

function safeName(m: unknown): string {
  if (!m || typeof m !== "object") return "";
  const n = (m as any).name;
  return typeof n === "string" ? n : "";
}

/** Có phải message này là câu hỏi "CẦN XÁC NHẬN" từ một sub-agent không. */
function isPendingQuestion(m: unknown): boolean {
  return safeGetType(m) === "ai" && safeContent(m).includes("CẦN XÁC NHẬN");
}

async function formatForUser(content: string): Promise<string> {
  const internalContent = content;
  const prompt = `Bạn là trợ lý giao tiếp với người dùng. Hãy viết lại nội dung sau thành câu hỏi hoặc thông báo tự nhiên, lịch sự, bằng tiếng Việt. KHÔNG dùng thuật ngữ nội bộ (agent, sub-agent, tool, report). Nếu là câu hỏi, hãy hỏi rõ ràng để người dùng biết cần trả lời gì.

Nội dung nội bộ:
"""
${internalContent}
"""

Trả lời bằng tiếng Việt (chỉ 1-2 câu):`;

  const formatted = await callLLM(undefined, prompt);
  return formatted.trim() || "Supervisor chọn __end__";
}

const MEMBERS = agents.map((a) => a.name);
const OPTIONS = ["__end__", ...MEMBERS];
const TURN_LIMIT = 10;

const descriptionList = agents
  .map((a) => `- ${a.name}: ${a.description}`)
  .join("\n");

const systemPrompt = `Bạn là supervisor. Chọn agent tiếp theo hoặc __end__.

Options: __end__, web_search, report.

- web_search: Dùng KHI NGƯỜI DÙNG chỉ muốn tìm kiếm thông tin tham khảo trên web (không tạo báo cáo).
- report: Dùng KHI NGƯỜI DÙNG yêu cầu tạo báo cáo kỹ thuật, làm file docx, hoặc điều phối quy trình QLTB. report sẽ tự động gọi các sub-agent (web_search_agent, file_analyst, template, docx_creator) bên trong.

Rules:
- Nếu người dùng yêu cầu tạo báo cáo / file docx / QLTB → LUÔN chọn report.
- Nếu người dùng chỉ muốn tìm thông tin tham khảo → chọn web_search.
- __end__ chỉ khi người dùng nói xong, thoát, hoặc không cần hỗ trợ gì thêm.

Reply ONLY valid JSON:
{"next": "one of __end__ | web_search | report", "reasoning": "short reason"}`;

const VALID_NEXT = new Set<AgentName | "__end__">(OPTIONS as (AgentName | "__end__")[]);

export async function supervisorNode(
  state: AgentStateType
): Promise<Partial<AgentStateType> & { next: AgentName | "__end__" }> {
  const turn = state.turn + 1;

  if (turn >= TURN_LIMIT) {
    return {
      messages: [new HumanMessage({ content: `Supervisor chọn __end__: đã đạt giới hạn ${TURN_LIMIT} lượt xử lý.` })],
      next: "__end__",
      turn,
    };
  }

  // Nếu tin nhắn cuối của report là câu hỏi / kết quả, format rồi thoát luôn
  const lastMsg = state.messages[state.messages.length - 1];

  // Nếu có câu hỏi đang pending từ sub-agent và user vừa trả lời, chuyển về report tiếp tục
  const pendingQuestion = [...state.messages].reverse().find(isPendingQuestion);
  if (pendingQuestion && lastMsg && safeGetType(lastMsg) === "human") {
    return {
      messages: [new HumanMessage({ content: `Supervisor chọn report: tiếp tục pipeline sau câu trả lời của người dùng.` })],
      next: "report",
      turn,
    };
  }

  if (
    lastMsg &&
    safeName(lastMsg) === "report" &&
    !safeContent(lastMsg).startsWith("[report]")
  ) {
    // Ưu tiên format câu hỏi từ sub-agent (có marker CẦN XÁC NHẬN)
    const pendingQuestionMsg = [...state.messages].reverse().find(isPendingQuestion);

    const contentToFormat = pendingQuestionMsg
      ? safeContent(pendingQuestionMsg).replace(/^\[[^\]]+\]\s*/, "")
      : safeContent(lastMsg);

    const formatted = await formatForUser(contentToFormat);
    return {
      messages: [new HumanMessage({ content: formatted })],
      next: "__end__",
      turn,
    };
  }

  // Chỉ lấy tin nhắn của user + supervisor + report, bỏ sub-agent intermediate
  const filteredMessages = state.messages.filter((m) => {
    const type = safeGetType(m);
    if (type === undefined) return false; // bỏ qua message không nhận diện được (plain object lạ)
    if (type === "human") return true;
    const name = safeName(m);
    if (name === "report" || name === "Supervisor") return true;
    return false;
  });
  // Lấy tối đa 10 tin nhắn gần nhất
  const recentMessages = filteredMessages.slice(-10);
  const conversationHistory = recentMessages
    .map((m) => {
      const role = safeGetType(m) === "human" ? "user" : "assistant";
      const name = safeName(m) ? ` (${safeName(m)})` : "";
      return `${role}${name}: ${safeContent(m)}`;
    })
    .join("\n");

  const userRequest = [
    "Lịch sử hội thoại:",
    conversationHistory,
    "",
    "Dựa vào lịch sử trên, quyết định agent tiếp theo hoặc __end__.",
  ].join("\n");

  const content = await callLLM(systemPrompt, userRequest);

  let next: AgentName | "__end__" = "__end__";
  let reasoning = `Không parse được JSON từ LLM. Raw (300 ký tự đầu): ${content.slice(0, 300)}`;

  try {
    const parsed = parseJsonBlock(content);
    if (VALID_NEXT.has(parsed.next)) {
      next = parsed.next;
      reasoning = String(parsed.reasoning || "");
    } else {
      reasoning = `LLM trả agent không hợp lệ: ${parsed.next}. Raw: ${content.slice(0, 300)}`;
    }
  } catch {
    // fallback to end
  }

  return {
    messages: [new HumanMessage({ content: `Supervisor chọn ${next}: ${reasoning}` })],
    next,
    turn,
  };
}