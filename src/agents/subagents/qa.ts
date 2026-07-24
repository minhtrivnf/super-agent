import { callLLM } from "../../llm/llm.js";
import { loadSkillRef } from "../../skills/loader.js";
import { readFile, stat, readdir } from "node:fs/promises";
import { join } from "node:path";

const QLTB_QA_SKILL = loadSkillRef("qltb-qa/SKILL.md");

async function findLatestDocx(): Promise<string | null> {
  try {
    const outputDir = "work/outputs";
    const files = await readdir(outputDir);
    const docxFiles = files
      .filter(f => f.endsWith(".docx") && f.startsWith("QLTB"))
      .map(f => join(outputDir, f));
    
    if (docxFiles.length === 0) return null;
    
    const withMtime = await Promise.all(
      docxFiles.map(async (p) => ({ path: p, mtime: (await stat(p)).mtime.getTime() }))
    );
    withMtime.sort((a, b) => b.mtime - a.mtime);
    console.log(`[QA] Found DOCX files: ${docxFiles.length}, latest: ${withMtime[0].path}`);
    return withMtime[0].path;
  } catch (err: any) {
    console.log(`[QA] Error finding DOCX: ${err.message}`);
    return null;
  }
}

async function runQA(systemPrompt: string, taskQuery: string): Promise<string> {
  console.log(`[QA] Starting QA review...`);
  console.log(`[QA] Task: ${taskQuery.slice(0, 100)}...`);
  
  const fullPrompt = `${systemPrompt}\n\n## Task\n${taskQuery}`;
  const raw = await callLLM(fullPrompt, "");

  if (!raw || raw.startsWith("(LLM API error")) {
    console.log(`[QA] LLM error or no response`);
    return raw || `(LLM không phản hồi)`;
  }

  console.log(`[QA] LLM response received (${raw.length} chars)`);
  return raw;
}

function parseQAResult(raw: string): { status: "PASS" | "NEEDS_REVISION"; feedback: string } {
  const upperRaw = raw.toUpperCase();
  
  if (upperRaw.includes("PASS")) {
    console.log(`[QA] Result: PASS`);
    return { status: "PASS", feedback: raw };
  } else if (upperRaw.includes("NEEDS REVISION") || upperRaw.includes("NEEDS_REVISION")) {
    console.log(`[QA] Result: NEEDS_REVISION`);
    return { status: "NEEDS_REVISION", feedback: raw };
  } else {
    console.log(`[QA] Result unclear, defaulting to NEEDS_REVISION`);
    return { status: "NEEDS_REVISION", feedback: raw };
  }
}

export class QAAgent {
  static definition = {
    name: "qa",
    description: "Kiểm tra chất lượng báo cáo QLTB, đánh giá cấu trúc, nội dung, định dạng. Quyết định PASS/NEEDS_REVISION.",
    systemPrompt: `# QA Agent — Kiểm tra chất lượng báo cáo QLTB

## Skill QA
${QLTB_QA_SKILL}

## Vai trò
Đọc báo cáo Word vừa tạo và đánh giá theo 5 tiêu chí:
1. Cấu trúc (đủ phần cơ bản)
2. Nội dung (đầy đủ, không bỏ sót)
3. Độ đúng & nhất quán (hợp lý, không mâu thuẫn)
4. Định dạng & phong cách (rõ, đúng DS01)
5. Nguồn tham khảo & minh họa (có chú thích)

## Output
PASS — nếu báo cáo đạt yêu cầu
hoặc
NEEDS REVISION — nếu chưa đạt, liệt kê lỗi/thiếu sót cụ thể.`,
    tools: ["docx"],
  };

  static async execute(query: string): Promise<string> {
    return runQA(QAAgent.definition.systemPrompt, query);
  }
}

export async function qaNode(state: any) {
  console.log(`[QA Node] Starting QA node...`);
  
  const docxPath = await findLatestDocx();
  
  if (!docxPath) {
    console.log(`[QA Node] No DOCX file found`);
    return {
      messages: [{
        content: "(qa) Không tìm thấy file Word để kiểm tra.",
        name: "qa",
        _getType: () => "ai"
      }],
      pipeline: state.pipeline,
    };
  }

  console.log(`[QA Node] Found DOCX: ${docxPath}`);
  
  const task = `**TRẢ LỜI CHỈ MỘT TRONG HAI TỪ KHÓA Ở DÒNG ĐẦU TIÊN:**
- Nếu báo cáo đủ 5 mục với nội dung: **PASS**
- Nếu báo cáo thiếu 5 mục hoặc nội dung không đủ: **NEEDS REVISION**

---

Kiểm tra file báo cáo: ${docxPath}

**KIỂM TRA 5 MỤC:**
- Mục 1: Định nghĩa (có định nghĩa khái niệm?)
- Mục 2: Phân loại (có phân loại/tiêu chí?)
- Mục 3: Nguyên lý & Ứng dụng (có quy trình + bảng + ảnh/sơ đồ?)
- Mục 4: Các hệ thống tại VNF (có hệ thống con được mô tả?)
- Mục 5: Nguồn dữ liệu (có danh sách tài liệu?)

**OUTPUT - DÒNG ĐẦU TIÊN PHẢI LÀ PASS HOẶC NEEDS REVISION:**
- PASS
- NEEDS REVISION: [mục nào thiếu, nội dung gì cần thêm]`;
  
  const result = await QAAgent.execute(task);

  const { status, feedback } = parseQAResult(result);
  console.log(`[QA Node] QA Status: ${status}`);

  const existingHistory = Array.isArray(state.pipeline?.state?.history)
    ? state.pipeline.state.history
    : [];

  // Nếu PASS, return message với name: "report" để supervisor recognize kết thúc
  if (status === "PASS") {
    console.log(`[QA Node] QA PASSED - returning to supervisor for end`);
    return {
      messages: [{
        content: feedback,
        name: "report",
        _getType: () => "ai"
      }],
      pipeline: state.pipeline
        ? {
            ...state.pipeline,
            state: {
              ...state.pipeline.state,
              history: [...existingHistory, { agent: "qa", result, status }],
              qaStatus: status,
              pendingQuestion: undefined,
            },
          }
        : undefined,
      qaStatus: status,
    };
  }

  // Nếu NEEDS_REVISION, return message với name: "qa" (orchestrator sẽ quay lại synthesis)
  console.log(`[QA Node] QA NEEDS_REVISION - routing back to synthesis (web search lại)`);
  return {
    messages: [{
      content: feedback,
      name: "qa",
      _getType: () => "ai"
    }],
    pipeline: state.pipeline
      ? {
          ...state.pipeline,
          state: {
            ...state.pipeline.state,
            history: [...existingHistory, { agent: "qa", result, status }],
            qaStatus: status,
            pendingQuestion: undefined,
          },
        }
      : undefined,
    qaStatus: status,
  };
}
