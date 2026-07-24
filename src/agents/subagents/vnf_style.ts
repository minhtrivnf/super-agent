import { readdir, stat, readFile } from "node:fs/promises";
import { join, dirname } from "node:path";
// @ts-ignore
import { callLLM } from "../../llm/llm.js";
// @ts-ignore
import { executeTool } from "../../tools/toolExecutor.js";
import { loadSkillRef } from "../../skills/loader.js";

const SKILL_MD = loadSkillRef("vnf-standard-style/SKILL.md");
const DS01_REF = loadSkillRef("vnf-standard-style/references/ds01_styling_reference.md");

async function findLatestFinalDossier(): Promise<string | null> {
  try {
    const files = await readdir("work");
    const dossiers = files
      .filter((f) => f.startsWith("dossier-") && f.endsWith(".md"))
      .map((f) => join("work", f));
    if (dossiers.length === 0) return null;
    const withMtime = await Promise.all(
      dossiers.map(async (p) => ({ path: p, mtime: (await stat(p)).mtime.getTime() }))
    );
    withMtime.sort((a, b) => b.mtime - a.mtime);
    return withMtime[0].path;
  } catch {
    return null;
  }
}

function generateOutputName(): string {
  const now = new Date();
  const date = now.toISOString().slice(0, 10);
  const ts = now.getTime();
  return `work/outputs/report-${date}-${ts}.docx`;
}

async function runVnfStyle(systemPrompt: string, taskQuery: string): Promise<string> {
  const fullPrompt = `${systemPrompt}\n\n## Skill Reference\n${SKILL_MD}\n\n## DS01 Styling Reference\n${DS01_REF}`;
  const raw = await callLLM(fullPrompt, taskQuery);

  if (!raw || raw.startsWith("(LLM API error")) {
    return raw || `(LLM không phản hồi)`;
  }

  let decision: any;
  try {
    const parsed = parseJsonAndRest(raw);
    decision = parsed.decision;
  } catch {
    return `(LLM không trả JSON) ${raw.slice(0, 3000)}`;
  }

  if (decision.action === "call_tool") {
    const toolName = decision.toolName;
    const args = decision.args ?? {};
    if (toolName === "ds01_build_docx_ts") {
      if (!args.output_path && args.dossier_path) {
        try {
          const content = await readFile(args.dossier_path, "utf-8");
          const titleMatch = content.match(/^# Hồ sơ nội dung — (.+)$/m);
          const deviceName = titleMatch ? titleMatch[1].trim().replace(/\s+/g, "-") : "unknown";
          args.output_path = `work/outputs/QLTB-${deviceName}.docx`;
        } catch {
          args.output_path = `work/outputs/QLTB-unknown.docx`;
        }
      }
      try {
        const result = await executeTool(toolName, args);
        return `Đã tạo file Word: ${args.output_path}\n${result}`;
      } catch (err: any) {
        return `Tool ${toolName} lỗi: ${err.message}`;
      }
    }
    return `Tool không được hỗ trợ: ${toolName}`;
  }

  if (decision.action === "ask_user") {
    return `CẦN XÁC NHẬN: Vui lòng cung cấp thông tin để tạo báo cáo DS01.`;
  }

  return `Action không hợp lệ: ${decision.action}`;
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

export class VnfStyleAgent {
  static definition = {
    name: "vnf_style",
    description: "Áp dụng style DS01 cho báo cáo QLTB (cover, header/footer, typography, biểu đồ, sơ đồ).",
    systemPrompt: `# VNF Standard Style Agent

## Vai trò
Áp dụng style DS01 cho báo cáo QLTB từ hồ sơ markdown.

## Output
- File Word .docx theo chuẩn DS01

## Quy trình
1. Đọc hồ sơ markdown
2. Tạo file Word với style DS01
3. Lưu file vào work/outputs/

Reply ONLY valid JSON:
{ "action": "call_tool", "toolName": "ds01_build_docx_ts", "args": { "dossier_path": "work/dossier-ten-final.md", "output_path": "work/outputs/QLTB-ten.docx", "headline": "VNF Documentation System", "footer_text": "", "orientation": "portrait", "width": "wider" }, "reasoning": "tạo file docx" }`,
    tools: ["ds01_build_docx_ts"],
  };

  static async execute(query: string): Promise<string> {
    return runVnfStyle(
      VnfStyleAgent.definition.systemPrompt,
      query
    );
  }
}

export async function vnfStyleNode(state: any) {
  const pending = state.pipeline?.state?.pendingQuestion;
  const dossierPath = await findLatestFinalDossier();
  if (!dossierPath) {
    return {
      messages: [{
        content: "(vnf_style) Không tìm thấy dossier để tạo file Word.",
        name: "vnf_style",
        _getType: () => "ai"
      }],
      pipeline: state.pipeline,
    };
  }

  const outputPath = generateOutputName().replace(/^work\/outputs\/report/, "work/outputs/QLTB");
  const baseTask = `Tạo file Word DS01 từ hồ sơ: ${dossierPath}. Output: ${outputPath}`;
  const task = pending?.agent === "vnf_style" && pending?.userAnswer
    ? `${baseTask}\n\n[CÂU HỎI TRƯỚC ĐÓ]: ${pending.question}\n[TRẢ LỜI CỦA NGƯỜI DÙNG]: ${pending.userAnswer}\n\nHãy xử lý theo ý người dùng. Nếu cần thay đổi tham số docx thì điều chỉnh; nếu họ yêu cầu bỏ qua/chừa ra thì tự động hoàn thành mà không cần hỏi lại.`
    : baseTask;
  const result = await VnfStyleAgent.execute(task);

  const existingHistory = Array.isArray(state.pipeline?.state?.history)
    ? state.pipeline.state.history
    : [];

  return {
    messages: [{
      content: `[report] ${result}`,
      name: "report",
      _getType: () => "ai"
    }],
    pipeline: state.pipeline
      ? {
          ...state.pipeline,
          state: {
            ...state.pipeline.state,
            history: [...existingHistory, { agent: "vnf_style", result }],
            completed: [...(state.pipeline.state.completed || []), "vnf_style"],
            pendingQuestion: undefined,
          },
        }
      : undefined,
  };
}
