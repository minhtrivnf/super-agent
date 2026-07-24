import { HumanMessage } from "@langchain/core/messages";
import { callLLM } from "../../../llm/llm.js";
import { loadSkillRef } from "../../../skills/loader.js";
import { readdir, readFile, writeFile, mkdir, stat } from "node:fs/promises";
import { dirname, join } from "node:path";

const QLTB_CREATOR_SKILL = loadSkillRef("qltb-creator/SKILL.md");

async function findAvailableImages(): Promise<string[]> {
  try {
    const imageDirs = ["work/images", "work/extracted-media"];
    const allImages: string[] = [];
    
    for (const dir of imageDirs) {
      try {
        const files = await readdir(dir);
        // Lọc file ảnh (png, jpg, jpeg, gif, webp)
        const imageFiles = files.filter(f => {
          const ext = f.split(".").pop()?.toLowerCase() || "";
          return ["png", "jpg", "jpeg", "gif", "webp"].includes(ext);
        });
        allImages.push(...imageFiles.map(f => join(dir, f)));
        console.log(`[findAvailableImages] Found ${imageFiles.length} images in ${dir}: ${imageFiles.join(", ")}`);
      } catch (err) {
        console.log(`[findAvailableImages] Error reading ${dir}: ${err}`);
      }
    }
    
    console.log(`[findAvailableImages] Total: ${allImages.length} images`);
    return allImages;
  } catch (err) {
    console.log(`[findAvailableImages] Error: ${err}`);
    return [];
  }
}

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
  
  // Tìm danh sách ảnh có sẵn
  const availableImages = await findAvailableImages();
  const imagesSection = availableImages.length > 0 
    ? `\n\n## DANH SÁCH ẢNH CÓ SẴN - HÃY CHÈN VÀO CÁC MỤC THÍCH HỢP:\n${availableImages.map(img => `- ${img}`).join("\n")}`
    : `\n\n## KHÔNG CÓ ẢNH SẴN - GHI PLACEHOLDER > Chèn ảnh: [Tên]`;
  
  const prompt = `NHIỆM VỤ: Tổng hợp thành hồ sơ báo cáo chi tiết, >=4000 ký tự (KHÔNG TÍNH HÌNH ẢNH).

## DỮ LIỆU ĐẦU VÀO

### Web Search
${webContent}

### File Analyst
${analystContent}${imagesSection}

## YÊU CẦU OUTPUT - TUYỆT ĐỐI PHẢI TUÂN THỦ

1. **CẤU TRÚC 5 MỤC (H2 heading):**
   - ## Mục 1. Định nghĩa
   - ## Mục 2. Phân loại
   - ## Mục 3. Nguyên lý & Ứng dụng
   - ## Mục 4. Các hệ thống tại VNF
   - ## Mục 5. Nguồn dữ liệu

2. **NỘI DUNG - >=4000 KỲ TỰ (KHÔNG TÍNH ẢNH):**
   - Mục 1: >=800 ký tự + >=2 subsection (H3)
   - Mục 2: >=800 ký tự + >=4 bullets
   - Mục 3: >=1200 ký tự + bảng (>=2 cột, >=3 hàng) + 1 Mermaid + >=2 subsection
   - Mục 4: >=600 ký tự + >=1 subsystem (H3)
   - Mục 5: >=600 ký tự + >=5 bullets
   - **TỔNG >=4000 ký tự**

3. **HÌNH ẢNH:**
   - CÓ danh sách: Chèn TẤT CẢ vào mục. Format: ![Tên](đường dẫn)
   - KHÔNG có: Ghi > Chèn ảnh: [Tên cần có]
   - KHÔNG chèn ảnh từ mục khác

4. **ĐỊNH DẠNG:**
   - Tiêu đề: # Hồ sơ nội dung — <Tên thiết bị>
   - H2: ## Mục 1. ..., ## Mục 2. ...
   - H3: ### <Subsection>
   - Bảng: | Col | ... | |---|...| |row|
   - Mermaid: \`\`\`mermaid ... \`\`\`
   - Bullets: - Item

**ĐỒNG ĐẠO: ĐẾM TỰ "# Hồ sơ" ĐẾN HẾT (KHÔNG TÍNH HÌNH ẢNH MARKDOWN). NẾU <4000 KỲ TỰ, HÃY THÊM CHI TIẾT.**

CHỈ trả về markdown.`;

  const final = await callLLM(QLTB_CREATOR_SKILL, prompt);
  
  // Validate output length (không tính ảnh)
  const textOnly = final.replace(/!\[.*?\]\(.*?\)/g, "");
  const charCount = textOnly.length;
  console.log(`[Synthesis] Output length: ${charCount} characters (text only, excluding images)`);
  if (charCount < 4000) {
    console.log(`[Synthesis] WARNING: Output only ${charCount} chars, need >=4000.`);
  }
  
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