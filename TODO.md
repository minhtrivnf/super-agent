# To-Do

## Hiện tại — Refactor QLTB pipeline

### 1. Supervisor chỉ điều phối top-level
- `supervisor` chỉ route giữa `web_search` (tìm thông tin tham khảo) và `report` (QLTB orchestrator).
- `report` chính là `orchestrator.ts`, chịu trách nhiệm điều phối toàn bộ sub-agent QLTB.

### 2. Inject skill đầy đủ cho sub-agent
Các sub-agent phải load đúng skill tương ứng, bỏ các custom text prompt trùng lặp:
- `web_search_agent` → `qltb-web-search/SKILL.md` + `references/dossier-schema.md`
- `file_analyst` → `qltb-analyst/SKILL.md` + `references/dossier-schema.md`
- `template` → `qltb-template/SKILL.md` + `references/layout-1-5-muc.md`
- `docx_creator` / `vnf_style` → `vnf-standard-style/SKILL.md` + `references/ds01_styling_reference.md`

### 3. Chạy song song web_search + file_analyst
- `web_search_agent` luôn chạy.
- `file_analyst` chỉ chạy khi có file user upload.
- Cả 2 chạy **song song** (fan-out từ orchestrator), không tuần tự.
- LangGraph: dùng `Send` hoặc conditional edges trả về mảng node names.

### 4. Node tổng hợp + chắt lọc (do orchestrator)
- Sau khi web_search và file_analyst hoàn tất, gọi node AI tổng hợp.
- Đọc `dossier-web-<ten>.md` và `dossier-analyst-<ten>.md` (nếu có).
- Ghép thành `dossier-final-<ten>.md`.
- **Ưu tiên nội dung file user upload** theo `qltb-creator/SKILL.md`:
  - Mục 4 (HTTB tại VNF): luôn lấy từ `file_analyst`.
  - Mục 1–3: ưu tiên `file_analyst`, thiếu thì bổ sung từ web_search.
  - Ảnh: ưu tiên ảnh thật VNF từ file upload.
  - Mâu thuẫn: liệt kê vào "Cần xác minh / điền thêm", yêu cầu user xác nhận.

### 5. Phân biệt rõ template vs style
- `qltb-template`: chỉ xử lý **nội dung** — làm phong phú dossier, xác nhận intake, định dạng 5 mục Layout 1.
- `vnf-standard-style`: chứa **engine** DS01 — `DS01ReportBuilder`, `finalize`, chart, citation, logo.
- `template` không gọi trực tiếp `vnf_style` tool; chỉ chuẩn bị dossier đầu ra.
- `docx_creator` (node riêng) gọi tool/style để tạo file Word.

### 6. Khai báo scripts vnf-standard-style thành tools
- Các script trong `src/skill/vnf-standard-style/scripts-ts/` cần exposed dưới dạng tool hoặc được gọi từ `docx_creator`:
  - `ds01_helpers.ts` — `DS01ReportBuilder`
  - `finalize.ts` — `finalizeDocx`
  - `create_citation_excel.ts` — tạo file Excel tài liệu tham khảo
  - `render_mermaid.ts` — render sơ đồ

### 7. Fix tool `ds01_build_docx_ts`
- Hiện tại tool chưa parse dossier markdown để gọi `DS01ReportBuilder` đúng.
- Cần viết parser chuyển dossier markdown → các `rb.addH1/addPara/addBullet/addTable/addFigure`.
- Hoặc để `docx_creator` gọi trực tiếp `DS01ReportBuilder` từ `ds01_helpers.ts`.

### 8. Cập nhật `buildGraph.ts`
- Supervisor → `web_search` | `report`.
- `report` (orchestrator) fan-out song song → `web_search_agent` + `file_analyst` (nếu có file).
- Các sub-agent quay về `report`.
- `report` gọi `synthesis` → `template` → `docx_creator` → kết thúc / quay lại supervisor nếu cần hỏi user.

### 9. Xử lý interrupt / pendingQuestion
- Nếu thiếu tên thiết bị, thiếu file, hoặc có mâu thuẫn cần xác nhận → orchestrator trả về `supervisor` để hỏi user.
- Sau khi user trả lời, pipeline tiếp tục từ bước đang dở.

## Done recently
- [x] Bỏ cache LLM.
- [x] Thay axios bằng OpenAI SDK trong `callLLM`.
- [x] Bỏ `axios` và `fetch` khỏi dependencies.
- [x] Khởi tạo lại `orchestrator.ts` theo hướng orchestrator điều phối sub-agent.
- [x] Thêm `docx_creator` node.
