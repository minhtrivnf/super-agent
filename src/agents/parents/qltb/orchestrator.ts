import { HumanMessage } from "@langchain/core/messages";
import { callLLM } from "../../../llm/llm.js";
import { loadSkillRef } from "../../../skills/loader.js";
import { readdir, readFile, writeFile, mkdir } from "node:fs/promises";
import { dirname, join } from "node:path";

const QLTB_CREATOR_SKILL = loadSkillRef("qltb-creator/SKILL.md");

const SUB_AGENTS = ["web_search_agent", "file_analyst", "template", "vnf_style", "qa"];

const STEP_LABELS = {
  web_search_agent: "Tìm kiếm thông tin thiết bị trên web",
  file_analyst: "Phân tích tài liệu / hồ sơ thiết bị",
  template: "Dựng báo cáo theo template QLTB",
  vnf_style: "Áp dụng style DS01 và tạo file docx",
  qa: "Kiểm tra chất lượng báo cáo",
  synthesis: "Tổng hợp và chắt lọc hồ sơ",
};

function toStr(v:any) {
  if (typeof v === "string") return v;
  if (v === null || v === undefined) return "";
  try {
    return JSON.stringify(v);
  } catch {
    return String(v);
  }
}

function parseJsonBlock(raw:any) {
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

async function findLatestDossier(pattern:any) {
  try {
    const files = await readdir("work");
    const matches = files.filter((f) => pattern.test(f)).sort();
    if (matches.length === 0) return null;
    return join("work", matches[matches.length - 1]);
  } catch {
    return null;
  }
}

function generateDossierName() {
  const now = new Date();
  const date = now.toISOString().slice(0, 10);
  const ts = now.getTime();
  return `report-${date}-${ts}`;
}

async function saveFinalDossier(content:any) {
  const name = generateDossierName();
  const path = `work/dossier-${name}-final.md`;
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, content, "utf-8");
  return path;
}

// Tổng hợp nội dung từ web search và file analyst, trả về markdown
async function synthesizeDossiers(task:any, webPath:any, analystPath:any) {
  if (!webPath && !analystPath) {
    return "(synthesis) Không có dossier nào để tổng hợp.";
  }

  const webContent = webPath ? await readFile(webPath, "utf-8") : "(không có)";
  const analystContent = analystPath ? await readFile(analystPath, "utf-8") : "(không có)";
  const prompt = `Yêu cầu: ${task}\n\n## web_search\n${webContent}\n\n## file_analyst\n${analystContent}\n\nTổng hợp thành hồ sơ cuối chi tiết và toàn diện. Trả về CHỈ markdown.\n\nYÊU CẦU CHI TIẾT:\n- Viết đầy đủ, chi tiết, không rút gọn.\n- Bao gồm tất cả thông tin kỹ thuật, thông số, đặc tính, ứng dụng từ các nguồn.\n- Sử dụng heading (H2, H3) để phân chia nội dung rõ ràng.\n- Gom nhóm thông tin liên quan vào các section có ý nghĩa.\n- Thêm bảng so sánh, danh sách, đặc tính nếu có dữ liệu.\n- Giữ lại chi tiết kỹ thuật, con số, số liệu thống kê.\n- Nếu có dữ liệu về quy trình, flow, nguyên lý hoạt động → TẠO sơ đồ Mermaid flowchart dạng \`\`\`mermaid ... \`\`\` để minh họa.\n\nQUY TẮC HÌNH ẢNH:\n- Có ảnh: chèn trực tiếp \`![Tên ảnh](đường dẫn hoặc URL)\`\n- Không có ảnh: dùng 1 dòng \`> Chèn ảnh: [Tên ảnh cần có]\`\n- KHÔNG ghi nguồn, trạng thái, hay bảng thiếu/đủ.\n- Giữ nguyên các khối \`\`\`mermaid\`\`\` nếu đã có.\n\nGiữ nguyên tiêu đề # Hồ sơ nội dung — <Tên thiết bị>.`;

  const final = await callLLM(QLTB_CREATOR_SKILL, prompt);
  return final;
}

export async function reportNode(state:any) {
  let pipeline = state.pipeline ?? {
    state: {
      step: 0,
      history: [],
      completed: [],
      currentTask: "",
      pendingQuestion: false,
    },
  };

  // Lấy yêu cầu từ user nếu chưa có
  if (!pipeline.state.currentTask) {
    const lastUserMsg = [...state.messages].reverse().find((m) => m._getType?.() === "human");
    pipeline = {
      ...pipeline,
      state: {
        ...pipeline.state,
        currentTask: toStr(lastUserMsg?.content ?? ""),
      },
    };
  }

  // Lưu kết quả từ sub-agent vừa chạy
  const lastMsg = state.messages?.[state.messages.length - 1];
  const lastName = lastMsg?.name;
  const lastContent = toStr(lastMsg?.content ?? "");
  const isQuestion = /CẦN XÁC NHẬN/i.test(lastContent);
  if (lastName && [...SUB_AGENTS, "Synthesis"].includes(lastName)) {
    const agentName = lastName === "Synthesis" ? "synthesis" : lastName;
    pipeline = {
      ...pipeline,
      state: {
        ...pipeline.state,
        history: [...(pipeline.state.history || []), { agent: agentName, result: lastContent }],
        completed: isQuestion
          ? pipeline.state.completed || []
          : Array.from(new Set([...(pipeline.state.completed || []), agentName])),
        pendingQuestion: isQuestion
          ? { agent: agentName, question: lastContent, userAnswer: undefined }
          : pipeline.state.pendingQuestion ?? undefined,
      },
    };
  }

  // FIX: KHÔNG tự suy luận lại `completed` bằng cách quét toàn bộ state.messages
  // theo tên sub-agent nữa. `messages` chỉ bị cắt còn 10 tin gần nhất (không xóa
  // hẳn), nên các message tên "Synthesis"/"template"/"vnf_style" của LẦN CHẠY
  // TRƯỚC vẫn còn nằm trong 10 tin gần nhất và sẽ bị quét lại, "hồi sinh" các
  // bước đã completed ngay cả sau khi supervisor đã chủ động reset
  // pipeline.state.completed để chạy lại pipeline cho yêu cầu chỉnh sửa.
  // pipeline.state.completed (được chính reportNode cập nhật ở khối phía trên)
  // là nguồn duy nhất đáng tin cậy cho biết bước nào đã xong.
  const completed = new Set(pipeline.state.completed || []);
  const hasFile = /[a-zA-Z]:\\[^\s,;)]+|\/mnt\/user-data\/uploads|uploads\//i.test(pipeline.state.currentTask);

  // Nếu có câu hỏi pending chưa xử lý + user đã trả lời, route về đúng agent đã hỏi
  const pending = pipeline.state.pendingQuestion;
  if (pending && pending.userAnswer && SUB_AGENTS.includes(pending.agent)) {
    return {
      messages: [
        new HumanMessage({
          content: `[report] ${STEP_LABELS[pending.agent as keyof typeof STEP_LABELS] || pending.agent} (tiếp tục sau câu trả lời của người dùng)`,
          name: "report",
        }),
      ],
      next: pending.agent,
      pipeline: {
        ...pipeline,
        state: { ...pipeline.state, currentTask: pending.userAnswer },
      },
    };
  }

  // Nếu cần hỏi user, trả về supervisor
  if (pipeline.state.pendingQuestion && !pipeline.state.pendingQuestion.userAnswer) {
    return {
      messages: [new HumanMessage({ content: toStr(lastMsg?.content), name: "report" })],
      next: "supervisor",
      pipeline: {
        ...pipeline,
        state: { ...pipeline.state, pendingQuestion: false },
      },
    };
  }

  // Hardcoded pipeline flow
  if (!completed.has("web_search_agent")) {
    return {
      messages: [new HumanMessage({ content: `[report] ${STEP_LABELS.web_search_agent}`, name: "report" })],
      next: hasFile ? ["web_search_agent", "file_analyst"] : "web_search_agent",
      pipeline: {
        ...pipeline,
        state: { ...pipeline.state, currentTask: pipeline.state.currentTask },
      },
    };
  }

  if (hasFile && !completed.has("file_analyst")) {
    return {
      messages: [new HumanMessage({ content: `[report] ${STEP_LABELS.file_analyst}`, name: "report" })],
      next: "file_analyst",
      pipeline,
    };
  }

  if (!completed.has("synthesis")) {
    const webPath = await findLatestDossier(/^dossier-web-.*\.md$/);
    const analystPath = hasFile ? await findLatestDossier(/^dossier-analyst-.*\.md$/) : null;

    const final = await synthesizeDossiers(pipeline.state.currentTask, webPath, analystPath);
    const finalPath = await saveFinalDossier(final);

    return {
      messages: [new HumanMessage({ content: `[report] ${STEP_LABELS.synthesis}: ${finalPath}`, name: "Synthesis" })],
      next: "template",
      pipeline: {
        ...pipeline,
        state: {
          ...pipeline.state,
          history: [...(pipeline.state.history || []), { agent: "synthesis", result: finalPath }],
          completed: [...Array.from(completed), "synthesis"],
        },
      },
    };
  }

  if (!completed.has("template")) {
    return {
      messages: [new HumanMessage({ content: `[report] ${STEP_LABELS.template}`, name: "report" })],
      next: "template",
      pipeline: {
        ...pipeline,
        state: {
          ...pipeline.state,
          completed: [...Array.from(completed), "template"],
        },
      },
    };
  }

  if (!completed.has("vnf_style")) {
    return {
      messages: [new HumanMessage({ content: `[report] ${STEP_LABELS.vnf_style}`, name: "report" })],
      next: "vnf_style",
      pipeline: {
        ...pipeline,
        state: {
          ...pipeline.state,
          completed: [...Array.from(completed), "vnf_style"],
        },
      },
    };
  }

  if (!completed.has("qa")) {
    return {
      messages: [new HumanMessage({ content: `[report] ${STEP_LABELS.qa}`, name: "report" })],
      next: "qa",
      pipeline: {
        ...pipeline,
        state: {
          ...pipeline.state,
          completed: [...Array.from(completed), "qa"],
        },
      },
    };
  }

  // QA kết quả: nếu NEEDS_REVISION, quay lại template để sửa
  const lastQAResult = (pipeline.state.history || [])
    .reverse()
    .find((h: any) => h.agent === "qa");
  
  if (lastQAResult?.status === "NEEDS_REVISION") {
    // Reset template, vnf_style, qa để chạy lại
    return {
      messages: [
        new HumanMessage({
          content: `[report] QA feedback:\n${toStr(lastQAResult.result)}\n\nQuay lại bước template để sửa lại báo cáo.`,
          name: "report",
        }),
      ],
      next: "template",
      pipeline: {
        ...pipeline,
        state: {
          ...pipeline.state,
          completed: Array.from(completed).filter((s: any) => !["template", "vnf_style", "qa"].includes(s)),
          pendingQuestion: false,
        },
      },
    };
  }

  // QA đạt (PASS) → kết thúc pipeline
  const summaryHistory = (pipeline.state.history || [])
    .slice(-10)
    .map((h:any) => `- ${STEP_LABELS[h.agent as keyof typeof STEP_LABELS] || h.agent}: ${toStr(h.result).slice(0, 100)}`);
  const finalSummary = summaryHistory.length ? `Hoàn tất QLTB (QA PASS).\n\n${summaryHistory.join("\n")}` : "Hoàn tất QLTB (QA PASS).";

  return {
    messages: [new HumanMessage({ content: finalSummary, name: "report" })],
    next: "supervisor",
    pipeline: {
      ...pipeline,
      state: {
        ...pipeline.state,
        completed: Array.from(completed),
      },
    },
  };
}

export function routeQltbNext(state:any) {
  const next = state.next;
  if (Array.isArray(next)) return next;
  if (SUB_AGENTS.includes(next)) return next;
  if (next === "supervisor" || next === "__end__") return next;
  return "supervisor";
}