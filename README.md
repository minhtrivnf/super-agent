# Super Agent

Hệ thống multi-agent dùng **LangGraph** + **OpenAI SDK** để điều phối các tác vụ: tìm kiếm web và tạo báo cáo QLTB (Quản lý thiết bị) theo style **DS01 chuẩn VNF**. Kết quả cuối là file `.docx` hoàn chỉnh.

> **Lưu ý bảo mật:** API key, file upload tạm, output tạm và `node_modules` đã được bỏ qua khỏi Git (`src/.gitignore` hoặc `.gitignore`). Không bao giờ commit `.env` hay file chứa secret.

---

## 1. Kiến trúc tổng thể

```mermaid
flowchart TD
    User[Người dùng — CLI] --> Index[src/index.ts<br/>CLI loop]
    Index --> Graph[src/graph/buildGraph.ts<br/>StateGraph]
    Graph --> Supervisor[supervisor node]
    Supervisor -->|tìm kiếm tham khảo| WebSearch[web_search node]
    Supervisor -->|tạo báo cáo QLTB| Report[report node<br/>QLTB Parent Orchestrator]
    WebSearch --> Supervisor
    Report -->|route| WSA[web_search_agent]
    Report -->|route| FA[file_analyst]
    Report -->|route| TMPL[template]
    Report -->|route| DOCX[docx_creator]
    WSA --> Report
    FA --> Report
    TMPL --> Report
    DOCX --> Report
    Supervisor --> __end__
```

- `supervisor`: node điều phối cấp cao, dựa vào câu hỏi người dùng chọn `web_search`, `report` hoặc `__end__`.
- `report`: Parent Agent QLTB, quản lý luồng nội bộ gồm 4 sub-agent.
- `web_search_agent`, `file_analyst`, `template`, `docx_creator`: sub-agent chuyên trách.

---

## 2. Cấu trúc thư mục

```
super-agent/
├── .env.example                      # mẫu biến môi trường (không chứa secret)
├── .gitignore                        # bỏ qua .env, node_modules/, dist/, work/
├── package.json                      # deps: LangGraph, OpenAI SDK, docx, ...
├── src/
│   ├── index.ts                      # CLI chat loop
│   ├── graph/
│   │   └── buildGraph.ts             # StateGraph, state reducers
│   ├── agents/
│   │   ├── agents.ts                 # danh sách top-level agents
│   │   ├── supervisor.ts             # supervisor node
│   │   ├── parents/qltb/
│   │   │   └── orchestrator.ts       # QLTB parent orchestrator
│   │   └── subagents/
│   │       ├── web_search.ts         # qltb-web-search agent
│   │       ├── file_analyst.ts       # qltb-analyst agent
│   │       ├── template.ts           # qltb-template agent
│   │       ├── vnf_style.ts          # vnf-standard-style agent
│   │       └── docx_creator.ts       # wrapper gọi vnf_style → docx
│   ├── llm/
│   │   └── llm.ts                    # OpenAI SDK + Anthropic Messages fallback
│   ├── skills/
│   │   └── loader.ts                 # đọc skill markdown từ src/skill/
│   ├── skill/                        # nội dung skill theo từng agent
│   │   ├── qltb-web-search/
│   │   ├── qltb-analyst/
│   │   ├── qltb-template/
│   │   └── vnf-standard-style/
│   │       └── scripts-ts/           # engine tạo docx DS01 (docx npm)
│   └── tools/
│       ├── tools.ts                  # tool schemas
│       └── toolExecutor.ts           # implement web_search (Tavily) + các stub
└── work/                             # thư mục làm việc tạm (đã ignore)
    ├── dossier-*.md                  # hồ sơ trung gian
    └── outputs/                      # file .docx đầu ra
```

---

## 3. Luồng xử lý chi tiết

### 3.1 CLI loop (`src/index.ts`)

1. Đọc dòng nhập từ người dùng.
2. Tạo `HumanMessage`, gọi `graph.invoke({ messages, turn: 0, pipeline })`.
3. Giữ lại `messages` kết quả để tiếp tục hội thoại.
4. Nếu agent hỏi lại (`CẦN XÁC NHẬN`), CLI giữ pipeline và chờ người dùng trả lời.
5. Giới hạn LangGraph `recursionLimit: 30`.

### 3.2 StateGraph (`src/graph/buildGraph.ts`)

State gồm 3 trường chính:

| Trường | Kiểu | Ý nghĩa |
|--------|------|---------|
| `messages` | `any[]` | Lịch sử hội thoại; reducer giữ tối đa 10 tin nhắn gần nhất, truncate >2000 ký tự |
| `turn` | `number` | Số lượt xử lý của supervisor |
| `pipeline` | `any` | Trạng thái nội bộ của QLTB parent agent |
| `next` | `string \| undefined` | Tên node tiếp theo do supervisor/parent chọn |

Các node:

- `supervisor` → `web_search` / `report` / `__end__`
- `web_search` → `supervisor`
- `report` → `web_search_agent` / `file_analyst` / `template` / `docx_creator` / `supervisor` / `__end__`
- Các sub-agent luôn quay về `report`

### 3.3 Supervisor (`src/agents/supervisor.ts`)

- System prompt cố định: chỉ được chọn `__end__`, `web_search`, `report`.
- Lọc tin nhắn đầu vào: chỉ giữ `human`, `report`, `Supervisor` (loại bỏ intermediate messages của sub-agent).
- Parse JSON an toàn: chịu được markdown fence, nested braces.
- Nếu tin nhắn cuối từ `report` không phải marker `[report]`, format lại bằng LLM và trả về người dùng → `__end__`.
- Nếu phát hiện `CẦN XÁC NHẬN` và user vừa trả lời, chuyển tiếp về `report`.
- `TURN_LIMIT = 10`, vượt quá tự động `__end__`.

### 3.4 QLTB Parent Orchestrator (`src/agents/parents/qltb/orchestrator.ts`)

Pipeline cứng (hardcoded) theo thứ tự:

1. `web_search_agent`: tìm kiếm web → lưu `work/dossier-web-*.md`
2. `file_analyst`: (chỉ nếu user có đường dẫn file) → lưu `work/dossier-analyst-*.md`
3. `synthesis`: tổng hợp dossier web + analyst → lưu `work/dossier-*-final.md`
4. `template`: làm phong phú, cấu trúc đúng 5 mục Layout 1
5. `docx_creator`: gọi `VnfStyleAgent` tạo file Word DS01

Sub-agent chạy xong đều trả về `report`; orchestrator kiểm tra `completed` và quyết định bước tiếp.

### 3.5 Sub-agents

| Sub-agent | Vai trò | File chính | Kết quả |
|-----------|---------|-----------|---------|
| `web_search_agent` | Tìm thông tin/ảnh thiết bị trên web | `web_search.ts` | `work/dossier-web-*.md` |
| `file_analyst` | Phân tích file/PDF/ảnh user upload | `file_analyst.ts` | `work/dossier-analyst-*.md` |
| `template` | Làm phong phú, sắp xếp đúng 5 mục | `template.ts` | `work/dossier-*-final.md` |
| `vnf_style` | Engine style DS01, gọi tool `ds01_build_docx_ts` | `vnf_style.ts` | `work/outputs/QLTB-*.docx` |
| `docx_creator` | Wrapper tìm dossier mới nhất + gọi `vnf_style` | `docx_creator.ts` | file `.docx` |

Tất cả sub-agent đều:
- Parse JSON an toàn (bỏ markdown fence, xử lý nested braces).
- Giới hạn số lượt (`MAX_TURNS = 2`).
- Không tự ý gọi tool ngoài danh sách cho phép.
- Ghi rõ `chưa có — cần bổ sung` nếu thiếu dữ liệu.

---

## 4. LLM Client (`src/llm/llm.ts`)

- Sử dụng `openai` npm package với `baseURL` từ `AI_API_URL`.
- Hỗ trợ 2 mode:
  - **OpenAI-compatible**: dùng `openai.chat.completions.create`.
  - **Anthropic Messages API**: dùng `fetch` nếu URL chứa `/messages` và model không phải Mistral.
- Temperature mặc định `0.2`.
- Có xử lý lỗi: trả về chuỗi `(LLM API error: ...)` thay vì throw, giúp pipeline không bị crash.
- `analyzeQueryToSelectTool`: hỏi LLM chọn tool + parse JSON, có fallback về tool mặc định.

---

## 5. Tools (`src/tools/`)

- `tools.ts`: khai báo schemas cho `web_search`, `web_fetch`, `image_search`, `read_file`, `write_file`, `bash_tool`, `python`, `view`, `ds01_build_docx_ts`, ...
- `toolExecutor.ts`: implement thực tế `web_search` qua Tavily (`TAVILY_API_KEY`); các tool khác là stub/log để mở rộng sau.

---

## 6. Biến môi trường

Sao chép `.env.example` thành `.env` và điền giá trị:

```bash
# File .env — KHÔNG commit lên Git
AI_API_KEY=sk-...
AI_API_URL=https://api.mistral.ai/v1/chat/completions
MODEL=mistral-large-latest
TAVILY_API_KEY=tvly-...
```

| Biến | Mô tả | Ví dụ |
|------|-------|-------|
| `AI_API_KEY` | API key của LLM provider | `sk-...` |
| `AI_API_URL` | Endpoint chat completions | `https://api.mistral.ai/v1/chat/completions` |
| `MODEL` | Tên model | `mistral-large-latest`, `gpt-4o`, `claude-3-5-sonnet` |
| `TAVILY_API_KEY` | API key Tavily dùng cho web search | `tvly-...` |

> **Bảo mật:** `.env` và `work/` đã nằm trong `.gitignore`. Không bao giờ đưa secret vào log hay message trả về người dùng.

---

## 7. Cách chạy

```bash
# Cài đặt
cp .env.example .env
# Sau đó sửa .env bằng key thật
pnpm install

# Chạy CLI
pnpm start

# Build TypeScript
pnpm build

# Chạy từ dist
pnpm start
```

---

## 8. Lưu ý an toàn & vận hành

1. **Secret**: chỉ lưu trong `.env`; không hardcode, không log.
2. **File tạm**: dossier và output nằm trong `work/`; thư mục này đã bị ignore.
3. **Giới hạn lượt**: supervisor `TURN_LIMIT=10`, sub-agent `MAX_TURNS=2`, graph `recursionLimit=30`.
4. **Không bịa thông tin**: prompt yêu cầu ghi `chưa có — cần bổ sung` nếu thiếu dữ liệu.
5. **Tool allowlist**: sub-agent chỉ được gọi tool trong danh sách cho phép.
6. **JSON parsing an toàn**: dùng brace counter, bỏ markdown fence, fallback khi parse lỗi.
7. **Message type safety**: `supervisor.ts` dùng `safeGetType` để xử lý cả BaseMessage lẫn plain object, tránh crash do `_getType` undefined.

---

## 9. Thêm agent mới (hướng dẫn ngắn)

1. Thêm `AgentDefinition` trong `src/agents/agents.ts`.
2. Tạo node xử lý trong `src/agents/`.
3. Export node trong `src/agents/index.ts`.
4. Thêm node + edge vào `src/graph/buildGraph.ts`.
5. Supervisor tự động nhận agent mới vì đọc từ `agents.ts`.

---

## 10. Sơ đồ luồng QLTB tóm tắt

```
User: "Tạo báo cáo QLTB bơm Ebara DWO 200"
        │
        ▼
supervisor ──chọn──> report
        │
        ▼
report orchestrator
   ├─> web_search_agent → work/dossier-web-*.md
   ├─> file_analyst (nếu có file) → work/dossier-analyst-*.md
   ├─> synthesis → work/dossier-*-final.md
   ├─> template  → làm phong phú dossier
   └─> docx_creator → work/outputs/QLTB-*.docx
        │
        ▼
supervisor nhận kết quả → __end__ → CLI in kết quả cho user
```

---

## 11. Thông tin repo

- Remote: `https://github.com/minhtrivnf/super-agent.git`
- Branch chính: `main`
- Lần commit gần nhất: `feat: refactor QLTB pipeline, OpenAI SDK, DS01 docx builder`
