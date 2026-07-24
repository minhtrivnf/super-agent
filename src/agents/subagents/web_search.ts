import { callLLM } from "../../llm/llm.js";
import { executeTool } from "../../tools/toolExecutor.js";
import { toolDescriptions } from "../../tools/tools.js";
import { loadSkillRef } from "../../skills/loader.js";
import { mkdir } from "node:fs/promises";
import { writeFile } from "node:fs/promises";
import { dirname } from "node:path";

const SKILL_MD = loadSkillRef("qltb-web-search/SKILL.md");
const DOSSIER_SCHEMA = loadSkillRef("qltb-web-search/references/dossier-schema.md");

async function saveDossier(deviceName: string, content: string): Promise<string> {
  const safeName = deviceName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const path = `work/dossier-web-${safeName}.md`;
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, content, "utf-8");
  return path;
}

function generateDossierName(): string {
  const now = new Date();
  const date = now.toISOString().slice(0, 10);
  const ts = now.getTime();
  return `report-${date}-${ts}`;
}

async function buildDossierFromHistory(history: string[], task: string): Promise<string> {
  const deviceName = generateDossierName();
  const combined = history.join("\n\n---\n\n");

  const prompt = `Từ các kết quả tìm kiếm web bên dưới, hãy tổng hợp thành hồ sơ markdown theo schema QLTB.\n\n${DOSSIER_SCHEMA}\n\n## Dữ liệu tìm kiếm\n${combined}\n\nViết hồ sơ markdown hoàn chỉnh bằng tiếng Việt. Không bịa thông tin. Mục nào không có dữ liệu thì ghi "chưa có — cần bổ sung". Tiêu đề: # Hồ sơ nội dung — ${deviceName}`;

  const dossier = await callLLM(undefined, prompt);
  return dossier;
}

async function runSubAgent(
  systemPrompt: string,
  taskQuery: string,
  toolNames: string[]
): Promise<string> {
  const toolHelp = toolNames.length
    ? `## Các tool được phép dùng
${toolDescriptions(toolNames)}

Tìm kiếm 1 lần duy nhất, thu thập đầy đủ thông tin rồi trả về final.`
    : "";

  const actionFormat = `Trả lời CHỈ MỘT JSON ngắn, sau đó xuống dòng và ghi nội dung chi tiết bên ngoài JSON.
Ví dụ:
{ "action": "call_tool", "toolName": "web_search", "args": { "query": "Ebara DWO 200 thông số kỹ thuật" }, "reasoning": "tìm thông số" }
hoặc:
{ "action": "final", "reasoning": "đã đủ dữ liệu" }
# Nội dung kết quả chi tiết...`;

  const fullPrompt = [systemPrompt, toolHelp, actionFormat].filter(Boolean).join("\n\n");
  const history: string[] = [`Nhiệm vụ: ${taskQuery}`];

  console.log(`  web_search — tìm kiếm 1 lần`);
  const conversation = history.join("\n\n---\n\n");
  const raw = await callLLM(fullPrompt, conversation);

  if (!raw || raw.startsWith("(LLM API error") || raw.startsWith("(LLM API trả")) {
    return raw ? raw : `(LLM không phản hồi)`;
  }

  let decision: any;
  try {
    const parsed = parseJsonAndRest(raw);
    decision = parsed.decision;
  } catch {
    if (raw?.trim()) return `(LLM không trả JSON) ${raw.slice(0, 3000)}`;
    return `(LLM không phản hồi)`;
  }

  if (decision.action === "call_tool") {
    const toolName = decision.toolName;
    const args = decision.args ?? {};

    if (!toolNames.includes(toolName)) {
      history.push(`Tool "${toolName}" không được phép. Chỉ được: ${toolNames.join(", ")}`);
      const dossier = await buildDossierFromHistory(history, taskQuery);
      const dossierPath = await saveDossier(generateDossierName(), dossier);
      return `Đã tạo hồ sơ dossier: ${dossierPath}`;
    }

    try {
      const result = await executeTool(toolName, args);
      history.push(`Kết quả từ ${toolName}:\n${result}`);
    } catch (err: any) {
      history.push(`Tool ${toolName} lỗi: ${err.message}`);
    }
  }

  const dossier = await buildDossierFromHistory(history, taskQuery);
  const dossierPath = await saveDossier(generateDossierName(), dossier);
  return `Đã tạo hồ sơ dossier: ${dossierPath}`;
}

function parseJsonAndRest(raw: string): { decision: any; rest: string } {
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
  const json = cleaned.slice(start, end + 1);
  const rest = cleaned.slice(end + 1).trim();
  return { decision: JSON.parse(json), rest };
}

export class WebSearchAgent {
  static definition = {
    name: "web_search",
    description: "Tìm kiếm thông tin + ảnh thiết bị trên web, tổng hợp hồ sơ 5 mục theo schema QLTB.",
    systemPrompt: `# Web Search Agent — Tìm kiếm tài liệu & hình ảnh thiết bị trên web

## Skill QLTB Web Search
${SKILL_MD}

## Schema đầu ra
${DOSSIER_SCHEMA}

## Vai trò
Tìm kiếm trên web thông tin kỹ thuật (định nghĩa, phân loại, nguyên lý, ưu/nhược điểm) và hình ảnh minh họa cho thiết bị/công nghệ, rồi tổng hợp thành hồ sơ markdown 5 mục theo schema QLTB.

## Quy trình
1. Gọi web_search để tìm thông tin kỹ thuật chi tiết
2. Gọi image_search để tìm ảnh thiết bị/sơ đồ minh họa
3. Tổng hợp tất cả dữ liệu thành hồ sơ markdown đầy đủ

## Trả lời
- Nếu action=final: trả về nội dung hồ sơ markdown (đã tổng hợp web_search + image_search)
- Nếu action=call_tool: gọi tool để tìm kiếm/tải dữ liệu (web_search, image_search, web_fetch, v.v.)`,
    tools: ["web_search", "image_search", "web_fetch", "read_file", "write_file"],
  };

  static async execute(query: string): Promise<string> {
    return runSubAgent(
      WebSearchAgent.definition.systemPrompt,
      query,
      WebSearchAgent.definition.tools
    );
  }
}

export async function webSearchNode(state: any) {
  const pending = state.pipeline?.state?.pendingQuestion;
  const baseTask = state.pipeline?.state?.currentTask ?? "";
  
  // Check nếu web_search_agent đã chạy rồi (completed)
  const completed = new Set(state.pipeline?.state?.completed || []);
  if (completed.has("web_search_agent")) {
    // Đã chạy rồi, không chạy lại. Return kết quả cũ từ history
    const lastWebSearchResult = (state.pipeline?.state?.history || [])
      .reverse()
      .find((h: any) => h.agent === "web_search_agent");
    return {
      messages: [{
        content: lastWebSearchResult?.result || "Đã tìm kiếm trước đó.",
        name: "web_search_agent",
        _getType: () => "ai"
      }],
      pipeline: state.pipeline,
    };
  }
  
  const task = pending?.agent === "web_search_agent" && pending?.userAnswer
    ? `${baseTask}\n\n[CÂU HỎI TRƯỚC ĐÓ]: ${pending.question}\n[TRẢ LỜI CỦA NGƯỜI DÙNG]: ${pending.userAnswer}\n\nHãy xử lý theo ý người dùng. Nếu cần thêm dữ liệu thì tìm kiếm; nếu họ yêu cầu bỏ qua/chừa ra thì tự động final mà không cần hỏi lại.`
    : baseTask;
  const result = await WebSearchAgent.execute(task);
  return {
    messages: [{
      content: result,
      name: "web_search_agent",
      _getType: () => "ai"
    }],
    pipeline: state.pipeline ? {
      ...state.pipeline,
      state: {
        ...state.pipeline.state,
        history: [
          ...(Array.isArray(state.pipeline.state.history) ? state.pipeline.state.history : []),
          { agent: "web_search_agent", result },
        ],
        completed: [...Array.from(completed), "web_search_agent"],
        pendingQuestion: undefined,
      }
    } : undefined
  };
}

export async function simpleWebSearchNode(state: any) {
  const lastMsg = state.messages?.[state.messages.length - 1];
  const task = lastMsg?.content ?? "";
  const result = await WebSearchAgent.execute(String(task));
  return {
    messages: [{
      content: result,
      name: "web_search_agent",
      _getType: () => "ai"
    }],
  };
}