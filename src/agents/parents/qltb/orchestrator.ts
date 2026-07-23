import { HumanMessage } from "@langchain/core/messages";
import { callLLM } from "../../../llm/llm.js";
import { loadSkillRef } from "../../../skills/loader.js";
import { readdir, readFile, writeFile, mkdir } from "node:fs/promises";
import { dirname, join } from "node:path";

const QLTB_CREATOR_SKILL = loadSkillRef("qltb-creator/SKILL.md");

const SUB_AGENTS = ["web_search_agent", "file_analyst", "template", "docx_creator"];

const STEP_LABELS: Record<string, string> = {
  web_search_agent: "Tìm kiếm thông tin thiết bị trên web",
  file_analyst: "Phân tích tài liệu / hồ sơ thiết bị",
  template: "Dựng báo cáo theo template QLTB",
  docx_creator: "Áp dụng style DS01 và tạo file docx",
  synthesis: "Tổng hợp và chắt lọc hồ sơ",
};

function toStr(v: unknown): string {
  if (typeof v === "string") return v;
  if (v === null || v === undefined) return "";
  try { return JSON.stringify(v); } catch { return String(v); }
}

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

async function findLatestDossier(pattern: RegExp): Promise<string | null> {
  try {
    const files = await readdir("work");
    const matches = files
      .filter((f) => pattern.test(f))
      .sort();
    if (matches.length === 0) return null;
    return join("work", matches[matches.length - 1]);
  } catch {
    return null;
  }
}

function generateDossierName(): string {
  const now = new Date();
  const date = now.toISOString().slice(0, 10);
  const ts = now.getTime();
  return `report-${date}-${ts}`;
}

async function saveFinalDossier(content: string): Promise<string> {
  const name = generateDossierName();
  const path = `work/dossier-${name}-final.md`;
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, content, "utf-8");
  return path;
}

async function synthesizeDossiers(task: string, webPath: string | null, analystPath: string | null): Promise<string> {
  if (!webPath && !analystPath) {
    return "(synthesis) Không có dossier nào để tổng hợp.";
  }

  const webContent = webPath ? await readFile(webPath, "utf-8") : "(không có)";
  const analystContent = analystPath ? await readFile(analystPath, "utf-8") : "(không có)";
  const prompt = `Yêu cầu: ${task}\n\n## web_search\n${webContent}\n\n## file_analyst\n${analystContent}\n\nTổng hợp thành hồ sơ cuối. Trả về CHỈ markdown.`;

  const final = await callLLM(QLTB_CREATOR_SKILL, prompt);
  return final;
}

const decisionSystemPrompt = `${QLTB_CREATOR_SKILL}\n\nBạn là QLTB Creator Orchestrator. Quyết định bước tiếp theo dưới dạng JSON: { "next": "web_search_agent | file_analyst | template | docx_creator | supervisor | __end__", "reasoning": "...", "task": "..." }`;

export async function reportNode(state: any): Promise<Partial<any>> {
  let pipeline = state.pipeline ?? {
    state: {
      step: 0,
      history: [] as { agent: string; result: string }[],
      completed: [] as string[],
      currentTask: "",
      pendingQuestion: false,
    },
  };

  // Lấy yêu cầu từ user nếu chưa có
  if (!pipeline.state.currentTask) {
    const lastUserMsg = [...state.messages]
      .reverse()
      .find((m: any) => m._getType?.() === "human");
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
  if (lastName && [...SUB_AGENTS, "Synthesis"].includes(lastName)) {
    const agentName = lastName === "Synthesis" ? "synthesis" : lastName;
    pipeline = {
      ...pipeline,
      state: {
        ...pipeline.state,
        history: [...(pipeline.state.history || []), { agent: agentName, result: toStr(lastMsg?.content) }],
        completed: Array.from(new Set([...(pipeline.state.completed || []), agentName])),
      },
    };
  }

  // Quét tất cả messages để xác định sub-agent nào đã chạy xong
  const completedFromMessages = new Set<string>();
  for (const m of state.messages || []) {
    const name = m.name;
    if (SUB_AGENTS.includes(name)) {
      completedFromMessages.add(name);
    } else if (name === "Synthesis") {
      completedFromMessages.add("synthesis");
    }
  }

  const completed = new Set<string>([...(pipeline.state.completed || []), ...completedFromMessages]);
  const hasFile = /[a-zA-Z]:\\[^\s,;)]+|\/mnt\/user-data\/uploads|uploads\//i.test(pipeline.state.currentTask);

  // Nếu cần hỏi user, trả về supervisor
  if (pipeline.state.pendingQuestion) {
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
      pipeline,
    };
  }

  if (!completed.has("docx_creator")) {
    return {
      messages: [new HumanMessage({ content: `[report] ${STEP_LABELS.docx_creator}`, name: "report" })],
      next: "docx_creator",
      pipeline,
    };
  }

  // Kết thúc pipeline
  const finalSummary = pipeline.state.history
    ? `Hoàn tất QLTB.\n\n${pipeline.state.history.map((h: any) => `- ${STEP_LABELS[h.agent] || h.agent}: ${toStr(h.result).slice(0, 200)}`).join("\n")}`
    : "Hoàn tất QLTB.";

  return {
    messages: [new HumanMessage({ content: finalSummary, name: "report" })],
    next: "supervisor",
    pipeline,
  };
}

export function routeQltbNext(state: any): string | string[] {
  const next = state.next;
  if (Array.isArray(next)) return next;
  if (SUB_AGENTS.includes(next)) return next;
  if (next === "supervisor" || next === "__end__") return next;
  return "supervisor";
}
