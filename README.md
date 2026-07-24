# Super Agent - QLTB Report Generator

Hệ thống multi-agent dùng **LangGraph** + **LLM API** để tạo báo cáo QLTB (Quản lý thiết bị) theo style **DS01 chuẩn VNF**. Kết quả cuối là file `.docx` hoàn chỉnh.

---

## 1. Kiến trúc tổng thể

```mermaid
flowchart TD
    User[Người dùng — CLI] --> Index[src/index.ts<br/>CLI loop]
    Index --> Graph[src/graph/buildGraph.ts<br/>StateGraph]
    Graph --> Supervisor[supervisor node]
    Supervisor -->|tìm kiếm tham khảo| WebSearch[web_search node]
    Supervisor -->|tạo báo cáo QLTB| Report[report node<br/>QLTB Orchestrator]
    WebSearch --> Supervisor
    Report -->|route| WSA[web_search_agent]
    Report -->|route| FA[file_analyst]
    Report -->|route| Synth[synthesis]
    Report -->|route| TMPL[template]
    Report -->|route| VNF[vnf_style]
    Report -->|route| QA[qa node]
    WSA --> Report
    FA --> Report
    Synth --> Report
    TMPL --> Report
    VNF --> Report
    QA -->|PASS| Supervisor
    QA -->|NEEDS_REVISION| Synth
    Supervisor --> __end__
```

### Các node chính:

| Node | Vai trò | File |
|------|---------|------|
| `supervisor` | Điều phối cấp cao, chọn web_search/report/__end__ | `src/agents/supervisor.ts` |
| `web_search` | Tìm kiếm web đơn giản (tham khảo) | `src/agents/subagents/web_search.ts` |
| `report` | Parent orchestrator QLTB, quản lý pipeline 6 bước | `src/agents/parents/qltb/orchestrator.ts` |
| `web_search_agent` | Tìm thông tin + ảnh thiết bị | `src/agents/subagents/web_search.ts` |
| `file_analyst` | Phân tích file upload (PDF, docx, ảnh) | `src/agents/subagents/file_analyst.ts` |
| `synthesis` | Tổng hợp web + analyst thành markdown | `src/agents/parents/qltb/orchestrator.ts` |
| `template` | Định dạng theo layout 5 mục | `src/agents/subagents/template.ts` |
| `vnf_style` | Tạo file Word DS01 | `src/agents/subagents/vnf_style.ts` |
| `qa` | Kiểm tra chất lượng báo cáo | `src/agents/subagents/qa.ts` |

---

## 2. Pipeline QLTB chi tiết

```
User request → supervisor → report (orchestrator)
                    │
                    ▼
    ┌───────────────────────────────────────────────────────┐
    │  1. web_search_agent                                   │
    │     - Tavily search (40 URLs max)                      │
    │     - Image search                                     │
    │     - Output: work/dossier-web-*.md                    │
    └───────────────────────────────────────────────────────┘
                    │
                    ▼
    ┌───────────────────────────────────────────────────────┐
    │  2. file_analyst (nếu có file upload)                  │
    │     - Đọc PDF, docx, ảnh                               │
    │     - Output: work/dossier-analyst-*.md                │
    └───────────────────────────────────────────────────────┘
                    │
                    ▼
    ┌───────────────────────────────────────────────────────┐
    │  3. synthesis                                          │
    │     - Tổng hợp web + analyst                           │
    │     - Yêu cầu >=4000 ký tự (không tính ảnh)            │
    │     - Tạo Mermaid diagrams nếu thiếu ảnh               │
    │     - Output: work/dossier-*-final.md                  │
    └───────────────────────────────────────────────────────┘
                    │
                    ▼
    ┌───────────────────────────────────────────────────────┐
    │  4. template                                           │
    │     - Định dạng 5 mục layout chuẩn                     │
    │     - Bổ sung subsection nếu thiếu                     │
    └───────────────────────────────────────────────────────┘
                    │
                    ▼
    ┌───────────────────────────────────────────────────────┐
    │  5. vnf_style                                          │
    │     - Gọi tool ds01_build_docx_ts                      │
    │     - Parse markdown → Word                            │
    │     - Render Mermaid → PNG                             │
    │     - Output: work/outputs/QLTB-*.docx                 │
    └───────────────────────────────────────────────────────┘
                    │
                    ▼
    ┌───────────────────────────────────────────────────────┐
    │  6. qa                                                 │
    │     - Kiểm tra 5 mục cấu trúc                          │
    │     - PASS → end                                       │
    │     - NEEDS_REVISION → quay lại synthesis              │
    └───────────────────────────────────────────────────────┘
```

---

## 3. Cấu trúc thư mục

```
super-agent/
├── src/
│   ├── index.ts                      # CLI chat loop
│   ├── graph/
│   │   └── buildGraph.ts             # StateGraph definition
│   ├── agents/
│   │   ├── supervisor.ts             # Supervisor node
│   │   ├── parents/qltb/
│   │   │   └── orchestrator.ts       # QLTB pipeline orchestrator
│   │   └── subagents/
│   │       ├── web_search.ts         # Web + image search
│   │       ├── file_analyst.ts       # File analysis
│   │       ├── template.ts           # Layout formatting
│   │       ├── vnf_style.ts          # DOCX generation
│   │       └── qa.ts                 # Quality assurance
│   ├── llm/
│   │   └── llm.ts                    # LLM client (OpenAI-compatible)
│   ├── tools/
│   │   ├── tools.ts                  # Tool schemas
│   │   └── toolExecutor.ts           # Tool implementations (Tavily, docx)
│   ├── skill/                        # Skill definitions
│   │   ├── qltb-web-search/
│   │   ├── qltb-analyst/
│   │   ├── qltb-template/
│   │   ├── qltb-qa/
│   │   ├── qltb-creator/
│   │   └── vnf-standard-style/
│   │       └── scripts-ts/           # DS01 builder (TypeScript)
│   └── skills/
│       └── loader.ts                 # Skill loader
├── work/                             # Working directory (gitignored)
│   ├── dossier-*.md                  # Intermediate dossiers
│   ├── images/                       # Downloaded/generated images
│   └── outputs/                      # Final DOCX files
├── .env                              # Environment variables
├── package.json
└── tsconfig.json
```

---

## 4. Luồng xử lý code

### 4.1 CLI Entry Point (`src/index.ts`)

```typescript
// 1. Đọc input từ user
const userInput = await rl.question("> ");

// 2. Tạo message và invoke graph
const result = await graph.invoke({
  messages: [new HumanMessage(userInput)],
  turn: 0,
  pipeline: undefined
});

// 3. In kết quả
console.log(result.messages[result.messages.length - 1].content);
```

### 4.2 Supervisor Logic (`src/agents/supervisor.ts`)

```typescript
// Supervisor quyết định next node dựa trên LLM
const decision = await callLLM(systemPrompt, conversationHistory);
// Returns: { next: "web_search" | "report" | "__end__", mode: "new" | "edit" | "na" }

// Nếu report node trả về kết quả không bắt đầu bằng "[report]"
// → format và trả về user → __end__
if (lastMsg.name === "report" && !lastMsg.content.startsWith("[report]")) {
  return { next: "__end__", messages: [formatted] };
}
```

### 4.3 QLTB Orchestrator (`src/agents/parents/qltb/orchestrator.ts`)

```typescript
export async function reportNode(state) {
  const completed = new Set(state.pipeline?.state?.completed || []);
  
  // Pipeline cứng theo thứ tự
  if (!completed.has("web_search_agent")) {
    return { next: "web_search_agent", pipeline: {...} };
  }
  if (hasFile && !completed.has("file_analyst")) {
    return { next: "file_analyst", pipeline };
  }
  if (!completed.has("synthesis")) {
    const final = await synthesizeDossiers(...);
    return { next: "template", pipeline: {...} };
  }
  if (!completed.has("template")) {
    return { next: "template", pipeline: {...} };
  }
  if (!completed.has("vnf_style")) {
    return { next: "vnf_style", pipeline: {...} };
  }
  if (!completed.has("qa")) {
    return { next: "qa", pipeline: {...} };
  }
  
  // QA result check
  if (lastQAResult?.status === "NEEDS_REVISION") {
    // Reset synthesis, template, vnf_style, qa → chạy lại từ synthesis
    return { next: "synthesis", pipeline: {...} };
  }
  
  // PASS → end
  return { next: "supervisor", messages: ["Hoàn tất QLTB (QA PASS)"] };
}
```

### 4.4 Synthesis Logic

```typescript
async function synthesizeDossiers(task, webPath, analystPath) {
  // 1. Đọc nội dung từ web + analyst dossiers
  const webContent = await readFile(webPath, "utf-8");
  const analystContent = await readFile(analystPath, "utf-8");
  
  // 2. Tìm ảnh có sẵn
  const availableImages = await findAvailableImages();
  
  // 3. Gọi LLM tổng hợp
  const prompt = `Tổng hợp thành hồ sơ >=4000 ký tự...
    ## Web Search: ${webContent}
    ## File Analyst: ${analystContent}
    ## Ảnh có sẵn: ${availableImages}
  `;
  const final = await callLLM(skill, prompt);
  
  // 4. Validate output
  const textOnly = final.replace(/!\[.*?\]\(.*?\)/g, "");
  console.log(`[Synthesis] Output: ${textOnly.length} characters`);
  
  return final;
}
```

### 4.5 VNF Style (DOCX Generation)

```typescript
export async function vnfStyleNode(state) {
  // 1. Tìm dossier markdown mới nhất
  const dossierPath = await findLatestFinalDossier();
  
  // 2. Tạo output path
  const outputPath = `work/outputs/QLTB-${timestamp}.docx`;
  
  // 3. Gọi LLM để quyết định tool call
  const decision = await callLLM(systemPrompt, task);
  // decision = { action: "call_tool", toolName: "ds01_build_docx_ts", args: {...} }
  
  // 4. Execute tool
  const result = await executeTool("ds01_build_docx_ts", {
    dossier_path: dossierPath,
    output_path: outputPath
  });
  
  return { messages: [{ content: `[report] ${result}`, name: "report" }] };
}
```

### 4.6 QA Logic

```typescript
export async function qaNode(state) {
  const docxPath = await findLatestDocx();
  
  // Gọi LLM kiểm tra 5 mục
  const task = `Kiểm tra file: ${docxPath}
    - Mục 1: Định nghĩa?
    - Mục 2: Phân loại?
    - Mục 3: Nguyên lý?
    - Mục 4: HTTB VNF?
    - Mục 5: Nguồn dữ liệu?
    
    Output: PASS hoặc NEEDS REVISION ở dòng đầu
  `;
  
  const result = await QAAgent.execute(task);
  const { status } = parseQAResult(result);
  
  if (status === "PASS") {
    return { messages: [{ content: result, name: "report" }] };
  }
  // NEEDS_REVISION → orchestrator sẽ route về synthesis
  return { messages: [{ content: result, name: "qa" }], qaStatus: "NEEDS_REVISION" };
}
```

---

## 5. Tools

### 5.1 Web Search (`toolExecutor.ts`)

```typescript
const webSearch = async (query: string) => {
  const tvly = tavily({ apiKey: process.env.TAVILY_API_KEY });
  
  // 1. Search 40 URLs
  const searchResult = await tvly.search(query, {
    searchDepth: "advanced",
    maxResults: 40
  });
  
  // 2. Extract content from all URLs
  const urls = searchResult.results.map(r => r.url);
  const extracted = await tvly.extract(urls);
  
  // 3. Synthesize results
  const rawContent = extracted.results
    .map(r => `Nguồn: ${r.url}\n${r.rawContent}`)
    .join("\n\n---\n\n");
  
  return await synthesizeSearchResults(rawContent, query);
};
```

### 5.2 DS01 DOCX Builder

```typescript
const ds01BuildDocxTsTool = async (args) => {
  const { dossier_path, output_path } = args;
  
  // 1. Import DS01ReportBuilder
  const { DS01ReportBuilder } = await import("./ds01_helpers.js");
  
  // 2. Read markdown content
  const content = await readFile(dossier_path, "utf-8");
  
  // 3. Create builder
  const rb = new DS01ReportBuilder({
    outputPath: output_path,
    docCode: "QLTB",
    docTitle: deviceName,
    orientation: "portrait",
    width: "wider"
  });
  
  // 4. Add cover + TOC
  rb.addCoverPage(...);
  rb.beginContentSection();
  rb.addH1("Mục lục");
  rb.addTocPlaceholder();
  
  // 5. Parse markdown → add to docx
  await parseMarkdownToDocx(rb, content, deviceName);
  
  // 6. Save + finalize
  await rb.save();
  await finalizeDocx(output_path);
  
  return `Đã tạo file Word: ${output_path}`;
};
```

---

## 6. Biến môi trường

```bash
# .env
AI_API_KEY=sk-...
AI_API_URL=https://api.mistral.ai/v1/chat/completions
MODEL=mistral-small-latest
TAVILY_API_KEY=tvly-...
```

---

## 7. Cách chạy

```bash
# Install
pnpm install

# Build
pnpm build

# Run CLI
pnpm dev

# Input example
Tạo báo cáo cho máy bơm d:\path\to\file.md, ảnh đính kèm d:\path\to\image.png
```

---

## 8. Hạn chế & Lỗi chưa fix

### 8.1 LLM Rate Limit (429)

**Mô tả:** Khi gọi LLM quá nhiều lần liên tục, API trả về lỗi 429 (rate limit).

**Vị trí:** `src/llm/llm.ts`, `src/agents/supervisor.ts`

**Hiện tượng:**
```
(LLM API error: 429 status code (no body))
```

**Giải pháp tạm thời:** Chờ vài giây rồi chạy lại.

**Cần fix:** Thêm retry logic với exponential backoff.

---

### 8.2 QA Response Parsing

**Mô tả:** QA agent đôi khi trả về response ngắn (<500 chars) không chứa rõ "PASS" hoặc "NEEDS REVISION", khiến parse fail.

**Vị trí:** `src/agents/subagents/qa.ts:parseQAResult()`

**Hiện tượng:**
```
[QA] LLM response received (415 chars)
[QA] Result unclear, defaulting to NEEDS_REVISION
```

**Cần fix:** Cải thiện prompt QA để buộc LLM trả PASS/NEEDS REVISION ở dòng đầu tiên.

---

### 8.3 Synthesis Output ngắn

**Mô tả:** Đôi khi synthesis output <4000 ký tự dù prompt yêu cầu >=4000.

**Vị trí:** `src/agents/parents/qltb/orchestrator.ts:synthesizeDossiers()`

**Nguyên nhân:**
- Web search không đủ dữ liệu
- LLM không tuân thủ yêu cầu độ dài

**Cần fix:**
- Thêm validation sau synthesis → nếu <4000, gọi web search lại với query khác
- Thêm retry synthesis với prompt yêu cầu mở rộng thêm

---

### 8.4 Ảnh không được chèn

**Mô tả:** Dù có ảnh trong thư mục `work/images` hoặc `work/extracted-media`, synthesis đôi khi không chèn vào markdown.

**Vị trí:** `src/agents/parents/qltb/orchestrator.ts:findAvailableImages()`, synthesis prompt

**Hiện tượng:** Báo cáo có placeholder `> Chèn ảnh: [...]` thay vì `![...](path)`

**Cần fix:**
- Log danh sách ảnh rõ hơn
- Prompt synthesis nhấn mạnh CHÈN TẤT CẢ ảnh có sẵn

---

### 8.5 Mermaid Parse Error

**Mô tả:** Mermaid diagram với diamond node `{}` bị parse lỗi do quote không đúng.

**Vị trí:** `src/tools/toolExecutor.ts:sanitizeMermaidSource()`

**Đã fix:** Diamond node `{}` không có quote, chỉ `[]` và `()` có quote.

**Nhưng:** Một số Mermaid phức tạp vẫn lỗi (nested quotes, special chars).

---

### 8.6 Pipeline Repeat Loop (Đã fix một phần)

**Mô tả:** Sau khi QA NEEDS_REVISION, pipeline quay lại synthesis nhưng đôi khi không cải thiện output.

**Vị trí:** `src/agents/parents/qltb/orchestrator.ts`

**Đã fix:**
- QA NEEDS_REVISION → quay synthesis (không phải template)
- Giữ lại web_search_agent, file_analyst completed

**Vẫn còn:** Nếu synthesis không đủ dữ liệu → lặp vô tận.

---

### 8.7 File Analyst Rate Limit

**Mô tả:** File analyst giới hạn 2 lượt (MAX_TURNS = 2), đôi khi không đủ để phân tích file lớn.

**Vị trí:** `src/agents/subagents/file_analyst.ts`

**Hiện tượng:** "Đã đạt giới hạn 2 lượt"

**Cần fix:** Tăng MAX_TURNS hoặc batch processing cho file lớn.

---

### 8.8 Supervisor Turn Limit

**Mô tả:** Supervisor có TURN_LIMIT = 10, với pipeline dài (QA retry) dễ đạt giới hạn.

**Vị trí:** `src/agents/supervisor.ts`

**Hiện tượng:** "đã đạt giới hạn 10 lượt xử lý"

**Cần fix:** Tăng TURN_LIMIT hoặc optimize pipeline để ít lượt hơn.

---

## 9. Hướng phát triển

1. **Retry Logic:** Thêm exponential backoff cho LLM API calls
2. **Better QA:** QA nên kiểm tra số ký tự thực tế trong DOCX, không chỉ qua LLM
3. **Image Auto-Search:** Nếu thiếu ảnh, tự động gọi image_search thay vì placeholder
4. **Streaming:** Hỗ trợ streaming output cho LLM calls
5. **Web UI:** Thêm giao diện web bên cạnh CLI
6. **Caching:** Cache web search results để tránh gọi Tavily lại
7. **Multi-language:** Hỗ trợ báo cáo tiếng Anh

---

## 10. Thông tin repo

- Remote: `https://github.com/minhtrivnf/super-agent.git`
- Branch hiện tại: `add/AgentQA`
- Tech stack: TypeScript, LangGraph, docx (npm), Tavily, Mistral API
