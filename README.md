# Super Agent

Multi-Agent system dùng **LangGraph** + **axios** gọi LLM. Mỗi top-level agent là một node; `supervisor` điều phối. `report` là Parent Agent cho quy trình QLTB, bên trong chứa các sub-agent tương ứng với từng skill.

---

## 1. Kiến trúc tổng thể

```
User input (CLI)
    │
    ▼
┌──────────────────┐
│  src/index.ts    │  entry point, CLI chat loop
└──────┬───────────┘
       │
       ▼
┌──────────────────┐
│  graph/buildGraph │  StateGraph định nghĩa luồng
└──────┬───────────┘
       │
       ▼
┌──────────────────┐
│  supervisor      │  gọi LLM → chọn agent tiếp theo
└──────┬───────────┘
       │
       ├────────────────┐
       ▼                ▼
┌────────────┐  ┌────────────┐
│ web_search │  │   report   │  report = Parent Agent QLTB
└─────┬──────┘  └─────┬──────┘
                     │
        ┌─────────────┼─────────────┐
        ▼             ▼             ▼
   qltb-web-search  qltb-analyst  qltb-template
        │             │             │
        └─────────────┴─────────────┘
                      │
                      ▼
              vnf-standard-style
                      │
                      ▼
                    file .docx
       │               │
       └───────┬───────┘
               ▼
        ┌──────────────┐
        │  supervisor   │  chạy lại nếu cần
        └──────┬───────┘
               │
               ▼
             __end__  kết thúc
```

---

## 2. Cấu trúc thư mục

```
src/
├── index.ts                        # CLI entry (chat loop)
├── app.ts                          # placeholder (API/UI sau này)
├── agents/
│   ├── index.ts                    # public exports
│   ├── types.ts                    # AgentState (LangGraph Annotation)
│   ├── agents.ts                   # top-level agent definitions (web_search, report)
│   ├── supervisor.ts               # node điều phối top-level
│   ├── webSearchAgent.ts           # web_search node + class
│   ├── reportAgent.ts              # report parent agent (QLTB orchestrator)
│   └── qltbAgents.ts               # 4 sub-agents: web-search, analyst, template, standard-style
├── graph/
│   └── buildGraph.ts               # StateGraph khởi tạo
├── llm/
│   └── llm.ts                      # axios call LLM (OpenAI/Anthropic)
├── orchestrator/
│   └── orchestrator.ts             # orchestrator cũ (legacy)
└── tools/
    ├── tools.ts                    # defined tool schema (OpenAI function format)
    ├── toolExecutor.ts             # implement tool logic (stubs + web_search thật)
    └── competitorReport.ts         # synthesize helper
```

---

## 3. Agent Definitions

Các agent top-level được khai báo trực tiếp trong `src/agents/agents.ts`. Hiện tại có 2 top-level agent:

- `web_search`: tìm kiếm web đơn giản.
- `report`: Parent Agent điều phối quy trình QLTB. Bên trong `report` có 4 sub-agent được khai báo trong `src/agents/qltbAgents.ts`:
  - `qltb-web-search`: tìm tài liệu + ảnh trên web.
  - `qltb-analyst`: phân tích file/ảnh người dùng upload.
  - `qltb-template`: dựng file `.docx` báo cáo từ hồ sơ.
  - `vnf-standard-style`: engine style DS01 chuẩn VNF (được qltb-template tự gọi).

Mỗi sub-agent hardcode system prompt từng skill trực tiếp trong code, không qua file `.skill` hay loader.

```ts
export interface AgentDefinition {
  name: string;
  description: string;
  systemPrompt: string;
  tools?: { name: string; description: string; parameters?: Record<string, unknown> }[];
}

export const agents: AgentDefinition[] = [
  {
    name: "web_search",
    description: "Tìm kiếm thông tin trên web theo từ khóa",
    systemPrompt: "Bạn là agent tìm kiếm web...",
    tools: [ { name: "web_search", ... } ],
  },
  // ...
];
```

| Field | Mô tả |
|-------|-------|
| `name` | Tên agent, dùng để routing |
| `description` | Mô tả ngắn, supervisor đọc để quyết định |
| `tools` | (tùy chọn) Danh sách tool function schema |
| `systemPrompt` | Prompt hệ thống cho agent |

---

## 4. State (AgentState)

```ts
AgentState
├── messages: BaseMessage[]   // lịch sử hội thoại
├── next: string              // agent tiếp theo (supervisor chọn)
└── turn: number              // đếm số vòng lặp
```

---

## 5. Supervisor Node

File: `src/agents/supervisor.ts`

- Đọc danh sách agent từ `agents.ts` (đã load từ skills)
- Tự động sinh system prompt với tất cả agent + mô tả
- Gọi LLM qua `callLLM()` bằng axios (hỗ trợ cả OpenAI format và Anthropic Messages API)
- LLM trả về JSON: `{ "next": "agent_name|__end__", "reasoning": "..." }`
- Nếu message cuối là từ agent con → tự động `__end__` (chống lặp vô hạn)
- Fallback: nếu `turn >= 5` → buộc `__end__`

---

## 6. Worker Nodes

```ts
// webSearchNode: agent đơn giản, chọn 1 tool và chạy
export async function webSearchNode(state: AgentStateType) {
  const query = state.messages[state.messages.length - 1].content;
  const { toolName, args } = await analyzeQueryToSelectTool(query, "web_search", ["web_search"]);
  const result = await executeTool(toolName, args);
  return { messages: [new AIMessage({ content: result, name: "web_search" })] };
}

// reportNode: Parent Agent QLTB, bên trong điều phối nhiều sub-agent
export async function reportNode(state: AgentStateType) {
  const agent = new ReportAgent();
  const result = await agent.execute(state.messages[state.messages.length - 1].content);
  return { messages: [new AIMessage({ content: result, name: "report" })] };
}
```

- `webSearchNode` hỏi LLM chọn 1 tool từ danh sách tool của agent, thực thi, trả về `AIMessage`.
- `reportNode` khởi tạo `ReportAgent` (Parent Agent QLTB). Parent Agent tự điều phối các sub-agent (`qltb-web-search`, `qltb-analyst`, `qltb-template`, `vnf-standard-style`) qua nhiều lượt, mỗi lượt trả về JSON `{action, args, reasoning}`.

---

## 7. LLM Client

File: `src/llm/llm.ts`

- `callLLM(systemPrompt, userContent, extra?)` — gọi axios tới `AI_API_URL`
- Tự động detect: nếu URL chứa `/messages` → dùng **Anthropic Messages format**
- Ngược lại → dùng **OpenAI chat completions format**
- `analyzeQueryToSelectTool(query, agentName, availableTools?)` — hỏi LLM chọn tool từ danh sách tool của agent, parse JSON, có fallback
- `callLLMWithTools(query)` — gọi LLM với tool definitions (dùng cho orchestrator cũ)

---

## 8. Tools

| File | Mô tả |
|------|-------|
| `tools/tools.ts` | Định nghĩa toàn bộ tool schema: `web_search`, `web_fetch`, `image_search`, `bash_tool`, `python`, `view`, `read_pdf`, `read_docx`, `read_xlsx`, `read_pptx`, `present_files`, `ask_user_input`, `generate_report` |
| `tools/toolExecutor.ts` | Implement tool: `web_search` (Tavily), các tool còn lại là stub để tích hợp sau |

---

## 9. Graph

File: `src/graph/buildGraph.ts`

```ts
new StateGraph(AgentState)
  .addNode("supervisor", supervisorNode)
  .addNode("web_search", webSearchNode)
  .addNode("report", reportNode)
  .addEdge(START, "supervisor")
  .addConditionalEdges("supervisor", (state) => state.next)
  .addEdge("web_search", "supervisor")
  .addEdge("report", "supervisor")
  .compile()
```

Luồng: `START → supervisor → [web_search | report | __end__] → supervisor → ...`

---

## 10. Cách thêm agent mới

Ví dụ thêm `coder`:

### Bước 1 — Tạo skill file

`src/agents/skills/coder.skill` (ZIP chứa SKILL.md):

```yaml
---
name: coder
description: Viết code theo yêu cầu
---

Bạn là agent lập trình. Nhiệm vụ duy nhất là viết, review và debug code.
```

### Bước 2 — Tạo node

`src/agents/coderAgent.ts`:

```ts
export async function coderNode(state: AgentStateType) {
  // logic xử lý
  return { messages: [new AIMessage({ content: result, name: "coder" })] };
}
```

### Bước 3 — Export + thêm vào graph

`src/agents/index.ts` → export `coderNode`
`src/graph/buildGraph.ts` → `.addNode("coder", coderNode) .addEdge("coder", "supervisor")`

### Kết quả

Supervisor tự động thấy agent mới (vì đọc từ loader), graph có node mới.

---

## 11. Biến môi trường

```env
AI_API_KEY=sk-xxx
AI_API_URL=https://api.mistral.ai/v1/chat/
MODEL=mistral-small-latest
```

- `AI_API_URL`: endpoint LLM (hỗ trợ OpenAI `/v1/chat/completions` và Anthropic `/v1/messages`)
- `AI_API_KEY`: API key
- `MODEL`: model name

---

## 12. Lệnh

```bash
pnpm dev "câu hỏi của bạn"     # chạy dev (tsx)
pnpm build                      # compile TypeScript
pnpm start "câu hỏi"           # chạy từ dist/
```
