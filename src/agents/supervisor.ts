import dotenv from "dotenv";
import { AgentStateType } from "./types.js";
import { HumanMessage, BaseMessage } from "@langchain/core/messages";
import { callLLM } from "../llm/llm.js";

dotenv.config();

type AgentName = "web_search" | "report";
type ReportMode = "new" | "edit" | "na";

const MEMBERS: AgentName[] = ["web_search", "report"];
const OPTIONS = ["__end__", ...MEMBERS];
const TURN_LIMIT = 10;
const VALID_MODES = new Set<ReportMode>(["new", "edit", "na"]);

// Các bước sẽ bị reset khi LLM xác định đây là yêu cầu CHỈNH SỬA báo cáo đã có
// (mode = "edit"). Không reset web_search_agent / file_analyst vì đa số yêu cầu
// sửa (nội dung nhỏ, style, ảnh...) không cần tìm/phân tích lại dữ liệu gốc.
const STEPS_TO_RESET_ON_EDIT = ["synthesis", "template", "vnf_style"];

const VALID_NEXT = new Set<AgentName | "__end__">(OPTIONS as (AgentName | "__end__")[]);

export async function supervisorNode(
  state: AgentStateType
): Promise<Partial<AgentStateType> & { next: AgentName | "__end__" }> {
  const turn = state.turn + 1;

  if (turn >= TURN_LIMIT) {
    return {
      messages: [
        new HumanMessage({
          content: `Supervisor chọn __end__: đã đạt giới hạn ${TURN_LIMIT} lượt xử lý.`,
          name: "Supervisor",
        }),
      ],
      next: "__end__",
      turn,
    };
  }

  const lastMsg = state.messages[state.messages.length - 1];

  const lastUserMsg =
    lastMsg && safeGetType(lastMsg) === "human" && !["report", "Supervisor"].includes(safeName(lastMsg))
      ? safeContent(lastMsg)
      : "";

  // --- Phần STRUCTURAL (không phải phân loại ý định, nên không giao cho LLM) ---
  // Tìm câu hỏi pending gần nhất từ sub-agent: nếu report vừa hỏi user một câu
  // "CẦN XÁC NHẬN" và user vừa trả lời, đây là cơ chế nối tiếp kỹ thuật của
  // pipeline (đưa câu trả lời về đúng sub-agent đã hỏi), không phải một quyết
  // định "user muốn agent nào" cần LLM phân tích.
  let pendingQuestion: { agent: string; question: string } | undefined;
  for (let i = state.messages.length - 2; i >= 0; i--) {
    const m = state.messages[i];
    if (safeGetType(m) === "human") break; // chỉ tìm trong phần message của sub-agent sau câu hỏi trước đó
    if (isPendingQuestion(m)) {
      const name = safeName(m);
      if (name) {
        pendingQuestion = { agent: name, question: safeContent(m) };
        break;
      }
    }
  }

  if (lastUserMsg && pendingQuestion) {
    return {
      messages: [
        new HumanMessage({
          content: "Supervisor chọn report: tiếp tục pipeline sau câu trả lời của người dùng.",
          name: "Supervisor",
        }),
      ],
      next: "report",
      turn,
      pipeline: {
        ...state.pipeline,
        state: {
          ...state.pipeline?.state,
          pendingQuestion: { ...pendingQuestion, userAnswer: lastUserMsg },
        },
      },
    };
  }

  // report vừa trả về kết quả cuối / câu hỏi cho user → format lại rồi dừng
  // lượt gọi (KHÔNG phải kết thúc hội thoại — chỉ là chờ tin nhắn tiếp theo).
  if (lastMsg && safeName(lastMsg) === "report" && !safeContent(lastMsg).startsWith("[report]")) {
    const pendingQuestionMsg = [...state.messages].reverse().find(isPendingQuestion);
    const contentToFormat = pendingQuestionMsg
      ? safeContent(pendingQuestionMsg).replace(/^\[[^\]]+\]\s*/, "")
      : safeContent(lastMsg);

    const formatted = await formatForUser(contentToFormat);
    return {
      messages: [new HumanMessage({ content: formatted, name: "Supervisor" })],
      next: "__end__",
      turn,
    };
  }

  // --- Phần PHÂN LOẠI Ý ĐỊNH: giao toàn bộ cho LLM phân tích, không dùng regex/từ khóa cứng ---
  const hasActiveReportContext = Boolean(
    state.pipeline?.state?.completed && state.pipeline.state.completed.length > 0
  );
  const currentTaskSummary = state.pipeline?.state?.currentTask
    ? String(state.pipeline.state.currentTask).slice(0, 300)
    : "(chưa có)";
  const completedStepsSummary = (state.pipeline?.state?.completed || []).join(", ") || "(chưa có bước nào)";

  const systemPrompt = `Bạn là supervisor điều phối một hệ thống multi-agent xử lý yêu cầu QLTB (quản lý thiết bị).

Agent khả dụng:
- web_search: người dùng CHỈ muốn tra cứu/tham khảo thông tin trên web, không liên quan đến việc tạo hay chỉnh sửa báo cáo QLTB.
- report: người dùng muốn tạo báo cáo/hồ sơ/file docx QLTB mới, HOẶC muốn chỉnh sửa/bổ sung/thay đổi bất kỳ khía cạnh nào (nội dung, hình ảnh, định dạng, style, kích thước...) của báo cáo đang có — kể cả khi câu nói không dùng từ "sửa" một cách tường minh (ví dụ: "cho ảnh nhỏ lại", "đổi tên thiết bị", "thêm phần bảo trì").
- __end__: người dùng thể hiện rõ đã hài lòng, muốn dừng, cảm ơn, hoặc không cần hỗ trợ gì thêm.

Ngữ cảnh phiên hiện tại:
- Đã có báo cáo/pipeline đang hoạt động trong phiên: ${hasActiveReportContext ? "CÓ" : "CHƯA"}.
- Yêu cầu/task hiện tại đang lưu: ${currentTaskSummary}
- Các bước đã hoàn thành trong pipeline: ${completedStepsSummary}

Khi next = "report", xác định thêm "mode":
- "new": đây là một yêu cầu tạo báo cáo hoàn toàn mới (thiết bị khác, chủ đề khác), không liên quan tới báo cáo đang có → cần chạy lại toàn bộ pipeline từ đầu.
- "edit": đây là yêu cầu chỉnh sửa/tinh chỉnh báo cáo ĐANG CÓ (nội dung, ảnh, style, định dạng...) → chỉ cần chạy lại phần tổng hợp/định dạng, không cần tìm/phân tích lại dữ liệu gốc.
- "na": dùng khi next khác "report".

Hãy phân tích kỹ ngữ cảnh và nội dung tin nhắn mới nhất của người dùng trước khi quyết định — không dựa vào việc câu nói có chứa từ khóa cụ thể nào hay không, mà dựa vào Ý ĐỊNH thực sự của người dùng trong bối cảnh hội thoại.

Reply ONLY valid JSON, không kèm giải thích ngoài JSON:
{"next": "one of __end__ | web_search | report", "mode": "one of new | edit | na", "reasoning": "short reason"}`;

  // Chỉ lấy tin nhắn của user + supervisor + report, bỏ sub-agent intermediate
  const filteredMessages = state.messages.filter((m) => {
    const type = safeGetType(m);
    if (type === undefined) return false; // bỏ qua message không nhận diện được (plain object lạ)
    if (type === "human") return true;
    const name = safeName(m);
    if (name === "report" || name === "Supervisor") return true;
    return false;
  });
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
    "Dựa vào lịch sử và ngữ cảnh trên, phân tích ý định của người dùng và quyết định agent tiếp theo (và mode nếu là report).",
  ].join("\n");

  const content = await callLLM(systemPrompt, userRequest);

  let next: AgentName | "__end__" = "__end__";
  let mode: ReportMode = "na";
  let reasoning = `Không parse được JSON từ LLM. Raw (300 ký tự đầu): ${content.slice(0, 300)}`;

  try {
    const parsed = parseJsonBlock(content);
    if (VALID_NEXT.has(parsed.next)) {
      next = parsed.next;
      reasoning = String(parsed.reasoning || "");
      if (next === "report") {
        mode = VALID_MODES.has(parsed.mode) ? parsed.mode : "edit"; // an toàn: mặc định coi là edit nếu LLM không trả mode hợp lệ
      }
    } else {
      reasoning = `LLM trả agent không hợp lệ: ${parsed.next}. Raw: ${content.slice(0, 300)}`;
    }
  } catch {
    // fallback to end
  }

  if (next === "report" && lastUserMsg) {
    return {
      messages: [
        new HumanMessage({
          content: `Supervisor chọn report (mode=${mode}): ${reasoning}`,
          name: "Supervisor",
        }),
      ],
      next: "report",
      turn,
      pipeline:
        mode === "new"
          ? {
              // Reset toàn bộ pipeline cho một yêu cầu hoàn toàn mới.
              state: {
                step: 0,
                history: [],
                completed: [],
                currentTask: lastUserMsg,
                pendingQuestion: false,
              },
            }
          : {
              ...state.pipeline,
              state: {
                ...state.pipeline?.state,
                currentTask: lastUserMsg,
                completed: (state.pipeline?.state?.completed || []).filter(
                  (s: string) => !STEPS_TO_RESET_ON_EDIT.includes(s)
                ),
              },
            },
    };
  }

  return {
    messages: [new HumanMessage({ content: `Supervisor chọn ${next}: ${reasoning}`, name: "Supervisor" })],
    next,
    turn,
  };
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
    try {
      return anyM._getType();
    } catch {
      /* rơi xuống fallback bên dưới */
    }
  }
  if (typeof anyM.getType === "function") {
    try {
      return anyM.getType();
    } catch {
      /* rơi xuống fallback */
    }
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
  try {
    return JSON.stringify(c);
  } catch {
    return String(c);
  }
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

function parseJsonBlock(raw: string): any {
  const cleaned = raw.replace(/```(?:json)?/gi, "").trim();
  const start = cleaned.indexOf("{");
  if (start === -1) throw new Error("No JSON found");
  let depth = 0,
    inString = false,
    escape = false,
    end = -1;
  for (let i = start; i < cleaned.length; i++) {
    const ch = cleaned[i];
    if (escape) {
      escape = false;
      continue;
    }
    if (ch === "\\" && inString) {
      escape = true;
      continue;
    }
    if (ch === '"' && !escape) {
      inString = !inString;
      continue;
    }
    if (inString) continue;
    if (ch === "{") depth++;
    else if (ch === "}") {
      depth--;
      if (depth === 0) {
        end = i;
        break;
      }
    }
  }
  if (end === -1) throw new Error("Unbalanced JSON");
  return JSON.parse(cleaned.slice(start, end + 1));
}