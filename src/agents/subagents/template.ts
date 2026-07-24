// @ts-ignore
import { callLLM } from "../../llm/llm.js";
// @ts-ignore
import { executeTool } from "../../tools/toolExecutor.js";
// @ts-ignore
import { toolDescriptions } from "../../tools/tools.js";
import { loadSkillRef } from "../../skills/loader.js";
import { readdir, readFile, writeFile, mkdir, stat } from "node:fs/promises";
import { dirname, join } from "node:path";

const LAYOUT_REF = loadSkillRef("qltb-template/references/layout-1-5-muc.md");
const TEMPLATE_SKILL = loadSkillRef("qltb-template/SKILL.md");

async function findFinalDossier(): Promise<string | null> {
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

async function findLatestDossier(): Promise<string | null> {
  return findFinalDossier();
}

async function extractDeviceNameFromDossier(path: string): Promise<string> {
  try {
    const content = await readFile(path, "utf-8");
    const match = content.match(/^# Hồ sơ nội dung — (.+)$/m);
    return match ? match[1].trim().replace(/\s+/g, "-") : "unknown";
  } catch {
    return "unknown";
  }
}

async function enrichDossier(dossierPath: string, task: string): Promise<string> {
  try {
    const content = await readFile(dossierPath, "utf-8");
    const prompt = `Bạn là Template Agent. Dựa vào hồ sơ nội dung bên dưới và yêu cầu "${task}", hãy làm phong phú, hoàn thiện và cấu trúc hóa lại hồ sơ theo đúng 5 mục của Layout 1.

## Layout 1 (5 mục)
${LAYOUT_REF}

## Hồ sơ đầu vào
${content}

## Yêu cầu
- Viết lại hồ sơ markdown hoàn chỉnh, mạch lạc, kỹ thuật.
- Không bịa thông số, ưu/nhược điểm, vị trí lắp đặt.
- Mục nào thiếu dữ liệu thì ghi "chưa có — cần bổ sung".
- Giữ nguyên tiêu đề # Hồ sơ nội dung — <Tên thiết bị>.
- Đảm bảo đủ 5 mục: 1.Định nghĩa, 2.Phân loại, 3.Nguyên lý & Ứng dụng, 4.Các HTTB tại VNF, 5.Nguồn dữ liệu.

HÌNH ẢNH VÀ SƠ ĐỒ:\n- Có ảnh: chèn trực tiếp \`![Tên ảnh](đường dẫn hoặc URL)\`\n- Không có ảnh: dùng 1 dòng \`> Chèn ảnh: [Tên ảnh cần có]\`\n- KHÔNG ghi nguồn, trạng thái, hay bảng thiếu/đủ.\n- Giữ nguyên các khối \`\`\`mermaid\`\`\` nếu đã có.`;

    const enriched = await callLLM(undefined, prompt);
    return enriched;
  } catch (err: any) {
    return `Lỗi đọc dossier ${dossierPath}: ${err.message}`;
  }
}

async function saveFinalDossier(deviceName: string, content: string): Promise<string> {
  const safeName = deviceName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const path = `work/dossier-${safeName}-final.md`;
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, content, "utf-8");
  return path;
}

async function runTemplate(
  systemPrompt: string,
  taskQuery: string
): Promise<string> {
  console.log(`  template — bắt đầu`);
  let dossierPath = await findFinalDossier();
  if (!dossierPath) {
    return `Không tìm thấy dossier đã tổng hợp để dựng template. Vui lòng chạy synthesis trước.`;
  }

  const enriched = await enrichDossier(dossierPath, taskQuery);
  if (enriched.startsWith("Lỗi đọc dossier")) {
    return enriched;
  }

  const deviceName = await extractDeviceNameFromDossier(dossierPath);
  const finalDossierPath = await saveFinalDossier(deviceName, enriched);
  return `Đã lưu dossier hoàn chỉnh: ${finalDossierPath}`;
}

export class TemplateAgent {
  static definition = {
    name: "template",
    description: "Dựng báo cáo QLTB từ hồ sơ nội dung, gọi VnfStyleAgent để áp dụng style DS01.",
    systemPrompt: `# Template Agent — Dựng báo cáo QLTB

## Skill QLTB Template
${TEMPLATE_SKILL}

## Layout mẫu (5 mục)
${LAYOUT_REF}

## Vai trò
Dựng báo cáo QLTB từ hồ sơ nội dung đã được tổng hợp, làm phong phú theo 5 mục Layout 1, rồi lưu thành file work/dossier-<ten>-final.md.`,
    tools: [] as string[], // Không cần tool; chỉ gọi LLM để làm phong phú dossier
  };

  static async execute(query: string): Promise<string> {
    return runTemplate(
      TemplateAgent.definition.systemPrompt,
      query
    );
  }
}

export async function templateNode(state: any) {
  const pending = state.pipeline?.state?.pendingQuestion;
  const baseTask = state.pipeline?.state?.currentTask ?? "";
  const task = pending?.agent === "template" && pending?.userAnswer
    ? `${baseTask}\n\n[CÂU HỎI TRƯỚC ĐÓ]: ${pending.question}\n[TRẢ LỜI CỦA NGƯỜI DÙNG]: ${pending.userAnswer}\n\nHãy xử lý theo ý người dùng. Nếu cần chỉnh sửa dossier thì làm; nếu họ yêu cầu bỏ qua/chừa ra thì tự động hoàn thành mà không cần hỏi lại.`
    : baseTask;
  const result = await TemplateAgent.execute(task);
  return {
    messages: [{
      content: result,
      name: "template",
      _getType: () => "ai"
    }],
    pipeline: state.pipeline ? {
      ...state.pipeline,
      state: {
        ...state.pipeline.state,
        history: [
          ...(Array.isArray(state.pipeline.state.history) ? state.pipeline.state.history : []),
          { agent: "template", result },
        ],
        pendingQuestion: undefined,
      }
    } : undefined
  };
}