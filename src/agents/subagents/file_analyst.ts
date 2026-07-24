import { callLLM } from "../../llm/llm.js";
import { executeTool } from "../../tools/toolExecutor.js";
import { toolDescriptions } from "../../tools/tools.js";
import { loadSkillRef } from "../../skills/loader.js";
import { readdir, readFile, writeFile, mkdir } from "node:fs/promises";
import { dirname, join } from "node:path";

const SKILL_MD = loadSkillRef("qltb-analyst/SKILL.md");
const DOSSIER_SCHEMA = loadSkillRef("qltb-web-search/references/dossier-schema.md");

const MAX_TURNS = 2;

async function findLatestDossier(): Promise<string | null> {
  try {
    const files = await readdir("work");
    const dossiers = files
      .filter(f => f.startsWith("dossier-") && f.endsWith(".md"))
      .map(f => ({ name: f, path: join("work", f) }));
    if (dossiers.length === 0) return null;
    return dossiers[dossiers.length - 1].path;
  } catch {
    return null;
  }
}

async function saveAnalyzedDossier(deviceName: string, content: string): Promise<string> {
  const safeName = deviceName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const path = `work/dossier-analyst-${safeName}.md`;
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, content, "utf-8");
  return path;
}

function extractDossierPath(task: string): string | null {
  const match = task.match(/work\/dossier-[a-z0-9\-]+\.md/);
  return match ? match[0] : null;
}

function generateDossierName(): string {
  const now = new Date();
  const date = now.toISOString().slice(0, 10);
  const ts = now.getTime();
  return `report-${date}-${ts}`;
}

async function analyzeDossier(dossierPath: string, task: string): Promise<string> {
  try {
    const content = await readFile(dossierPath, "utf-8");
    const prompt = `Phân tích hồ sơ sau và bổ sung/chỉnh sửa để hoàn thiện theo schema QLTB.\n\n${DOSSIER_SCHEMA}\n\n## Hồ sơ đầu vào\n${content}\n\n## Yêu cầu thêm\n${task}\n\nTrả về hồ sơ markdown hoàn chỉnh. Không bịa thông tin. Mục nào không có dữ liệu thì ghi "chưa có — cần bổ sung". Giữ nguyên tiêu đề # Hồ sơ nội dung.`;
    const analyzed = await callLLM(undefined, prompt);
    const deviceName = generateDossierName();
    const path = await saveAnalyzedDossier(deviceName, analyzed);
    return `Đã phân tích hồ sơ: ${path}`;
  } catch (err: any) {
    return `Lỗi đọc dossier ${dossierPath}: ${err.message}`;
  }
}

async function runSubAgent(
  systemPrompt: string,
  taskQuery: string,
  toolNames: string[]
): Promise<string> {
  const toolHelp = toolNames.length
    ? `## Các tool được phép dùng
${toolDescriptions(toolNames)}

Chỉ gọi tool nếu thực sự cần dữ liệu ngoài.
Nếu đã có đủ kiến thức, trả lời ngay bằng final.`
    : "";

  const actionFormat = `Trả lời CHỈ MỘT JSON (action/reasoning) ngắn, sau đó xuống dòng và ghi nội dung chi tiết bên ngoài JSON.
Ví dụ:
{ "action": "call_tool", "toolName": "read_file", "args": { "path": "file.pdf" }, "reasoning": "đọc file" }
hoặc:
{ "action": "final", "reasoning": "đã phân tích xong" }
# Nội dung hồ sơ chi tiết...`;

  const fullPrompt = [systemPrompt, toolHelp, actionFormat].filter(Boolean).join("\n\n");
  const history: string[] = [`Nhiệm vụ: ${taskQuery}`];

  for (let turn = 0; turn < MAX_TURNS; turn++) {
    console.log(`  file_analyst — lượt ${turn + 1}/${MAX_TURNS}`);
    const conversation = history.join("\n\n---\n\n");
    const raw = await callLLM(fullPrompt, conversation);

    if (!raw || raw.startsWith("(LLM API error") || raw.startsWith("(LLM API trả")) {
      if (turn < 2) continue;
      return raw ? raw : `(LLM không phản hồi)`;
    }

    let decision: any;
    let rest = "";
    try {
      const parsed = parseJsonAndRest(raw);
      decision = parsed.decision;
      rest = parsed.rest;
    } catch {
      if (raw?.trim()) return `(LLM không trả JSON) ${raw.slice(0, 3000)}`;
      return `(LLM không phản hồi)`;
    }

    if (decision.action === "final") {
      return rest || decision.result_text || decision.reasoning || raw;
    }

    if (decision.action === "call_tool") {
      const toolName = decision.toolName;
      const args = decision.args ?? {};

      if (!toolNames.includes(toolName)) {
        history.push(`Tool "${toolName}" không được phép. Chỉ được: ${toolNames.join(", ")}`);
        continue;
      }

      try {
        const result = await executeTool(toolName, args);
        history.push(`Kết quả từ ${toolName}:\n${result}`);
      } catch (err: any) {
        history.push(`Tool ${toolName} lỗi: ${err.message}`);
      }
      continue;
    }

    return `Action không hợp lệ: ${decision.action}\n${raw}`;
  }

  return `Đã đạt giới hạn ${MAX_TURNS} lượt.`;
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

export class FileAnalystAgent {
  static definition = {
    name: "file_analyst",
    description: "Phân tích thông tin thiết bị từ file/mô tả người dùng, trích xuất hồ sơ 5 mục theo schema QLTB.",
    systemPrompt: `# File Analyst Agent — Phân tích tài liệu thiết bị người dùng upload

## Skill QLTB Analyst
${SKILL_MD}

## Schema đầu ra
${DOSSIER_SCHEMA}

## Vai trò
Phân tích file/ảnh/tài liệu người dùng upload, trích xuất thông tin nội bộ VNF (vị trí lắp đặt, số khâu thực tế, thông số vận hành) và hồ sơ markdown 5 mục theo schema QLTB.

## Trả lời
- Nếu action=final: trả về nội dung hồ sơ markdown
- Nếu action=call_tool: gọi read_file/bash_tool để đọc/xử lý file`,
    tools: ["read_file", "write_file", "pdf_reading", "docx", "xlsx", "pptx", "view"],
  };

  static async execute(query: string): Promise<string> {
    // Nếu task chứa đường dẫn file hoặc dossier, phân tích trực tiếp
    const dossierPath = extractDossierPath(query);
    if (dossierPath) {
      return analyzeDossier(dossierPath, query);
    }

    // Nếu task có đường dẫn file tuyệt đối (PDF/ảnh/Excel), dùng runSubAgent
    const absolutePath = query.match(/[a-zA-Z]:\\[^\s,;)]+/);
    if (absolutePath) {
      return runSubAgent(
        FileAnalystAgent.definition.systemPrompt,
        query,
        FileAnalystAgent.definition.tools
      );
    }

    // Fallback: tìm dossier mới nhất trong work/
    const latest = await findLatestDossier();
    if (latest) {
      return analyzeDossier(latest, query);
    }

    return `(FileAnalystAgent) Không tìm thấy file hoặc dossier để phân tích. Vui lòng cung cấp đường dẫn file.`;
  }
}

export async function fileAnalystNode(state: any) {
  const pending = state.pipeline?.state?.pendingQuestion;
  const baseTask = state.pipeline?.state?.currentTask ?? "";
  const task = pending?.agent === "file_analyst" && pending?.userAnswer
    ? `${baseTask}\n\n[CÂU HỎI TRƯỚC ĐÓ]: ${pending.question}\n[TRẢ LỜI CỦA NGƯỜI DÙNG]: ${pending.userAnswer}\n\nHãy xử lý theo ý người dùng. Nếu cần thêm dữ liệu thì dùng tool; nếu họ yêu cầu bỏ qua/chừa ra thì tự động final mà không cần hỏi lại.`
    : baseTask;
  const result = await FileAnalystAgent.execute(task);
  return {
    messages: [{
      content: result,
      name: "file_analyst",
      _getType: () => "ai"
    }],
    pipeline: state.pipeline ? {
      ...state.pipeline,
      state: {
        ...state.pipeline.state,
        history: [
          ...(Array.isArray(state.pipeline.state.history) ? state.pipeline.state.history : []),
          { agent: "file_analyst", result },
        ],
        pendingQuestion: undefined,
      }
    } : undefined
  };
}