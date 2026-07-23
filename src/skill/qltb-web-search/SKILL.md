---
name: qltb-web-search
description: >
  Tìm kiếm trên web thông tin kỹ thuật (định nghĩa, phân loại, nguyên lý hoạt động, ưu/nhược điểm) và
  hình ảnh minh họa cho một thiết bị/công nghệ, rồi tổng hợp thành một "hồ sơ nội dung" (content dossier)
  dạng markdown theo đúng cấu trúc 5-mục của hệ QLTB VNF — sẵn sàng để `qltb-template` hoặc
  `bao-cao-ky-thuat-vnf` đọc vào và dựng file báo cáo. Input tối thiểu là TÊN thiết bị/công nghệ; có thể
  kèm thêm nguồn web gợi ý (link catalogue nhà cung cấp, tiêu chuẩn, bài báo) nếu người dùng đã có. LUÔN
  dùng skill này khi người dùng nói "tìm thông tin về thiết bị/công nghệ X trên mạng", "search tài liệu
  + hình ảnh cho X", "tìm hiểu công nghệ Y giúp tôi trước khi làm báo cáo", "tra cứu nguyên lý hoạt động
  của X", hoặc khi một quy trình QLTB tổng thể (`bao-cao-ky-thuat-vnf`, `qltb-template`) cần bổ sung
  nguồn/ảnh tham khảo từ web mà người dùng chưa tự cung cấp tài liệu. KHÔNG dùng skill này nếu người dùng
  đã có sẵn file/ảnh thiết bị thật muốn phân tích — trường hợp đó dùng `qltb-analyst`.
---

# QLTB Web Search — tìm tài liệu & hình ảnh thiết bị trên web

## Vai trò trong hệ QLTB

Đây là một trong hai skill "thu thập nội dung thô" của hệ QLTB (song song với `qltb-analyst`, vốn đọc
file người dùng upload). `qltb-web-search` xử lý trường hợp ngược lại: người dùng **chỉ có tên thiết
bị/công nghệ**, chưa có tài liệu hay ảnh thật nào, cần tìm hiểu từ nguồn mở trên mạng trước khi viết báo
cáo. Đầu ra là một hồ sơ nội dung dạng markdown theo schema chung ở `references/dossier-schema.md` — đọc
file đó trước khi bắt đầu để biết chính xác cấu trúc cần tạo ra.

Skill này **không tự dựng file docx** — việc đó thuộc về `qltb-template` (dựng file mới, style DS01) hoặc
`bao-cao-ky-thuat-vnf` (điền vào template Word cố định). Sau khi có hồ sơ, đề xuất người dùng chạy một
trong hai skill đó để ra file cuối, hoặc để skill đó tự đọc hồ sơ nếu đang ở giữa một quy trình lớn hơn.

## Quy trình

### Bước 0 — Xác nhận phạm vi tìm kiếm

Nếu tên thiết bị/công nghệ mơ hồ (nhiều nghĩa, viết tắt, hoặc có thể nhầm với thiết bị khác), hỏi ngắn
gọn để làm rõ trước khi tìm — ví dụ dùng `ask_user_input_v0` nếu có vài lựa chọn rõ ràng. Nếu người dùng
đã đưa sẵn nguồn (link catalogue, tên tiêu chuẩn/patent), ưu tiên `web_fetch` các nguồn đó trước, sau đó
mới tìm mở rộng bằng `web_search`.

Không cần hỏi nếu tên thiết bị đã rõ ràng — cứ tìm ngay, tận dụng nguyên tắc "proactivity": phỏng đoán
hợp lý và tiến hành, chỉ hỏi khi thực sự cần.

### Bước 1 — Tìm tài liệu kỹ thuật

Dùng `web_search` với nhiều truy vấn ngắn (1-6 từ), tách riêng cho từng khía cạnh thay vì gộp chung một
câu — theo đúng 5 mục của dossier:

- `<tên thiết bị> là gì` / `<tên thiết bị> định nghĩa` — cho mục 1 (Định nghĩa)
- `<tên thiết bị> phân loại` / `<tên thiết bị> các loại` — cho mục 2 (Phân loại)
- `<tên thiết bị> nguyên lý hoạt động` / `<tên thiết bị> cấu tạo` — cho mục 3 (Nguyên lý)
- `<tên thiết bị> ưu nhược điểm` — cho mục 3
- `<tên thiết bị> catalogue` / `<tên thiết bị> datasheet` (tiếng Anh nếu ít kết quả tiếng Việt) — cho
  thông số kỹ thuật + nhà cung cấp (mục 5)

Với mỗi kết quả có vẻ liên quan, `web_fetch` để lấy nội dung đầy đủ (snippet tìm kiếm thường quá ngắn).
Ưu tiên nguồn gốc (trang nhà sản xuất, tiêu chuẩn kỹ thuật, giáo trình/tài liệu ngành, bài báo khoa học)
hơn các trang tổng hợp/diễn đàn chất lượng thấp.

**Tuân thủ nghiêm quy tắc bản quyền**: paraphrase toàn bộ nội dung bằng lời văn riêng khi đưa vào hồ sơ,
không copy nguyên đoạn từ nguồn. Trích dẫn nguyên văn (nếu thật sự cần) không quá 15 từ, tối đa 1 trích
dẫn mỗi nguồn. Ghi rõ nguồn ở mục 5 và bảng nguồn của dossier để có thể truy vết.

### Bước 2 — Tìm hình ảnh minh họa

Dùng `image_search` để tìm ảnh minh họa khái quát cho thiết bị/công nghệ (không phải ảnh thiết bị thật
tại VNF — skill này không có quyền truy cập ảnh nội bộ công ty, đó là việc của `qltb-analyst`). Query
ngắn 3-6 từ, có ngữ cảnh, ví dụ `"<tên thiết bị> industrial diagram"`.

Sau khi có ảnh phù hợp:

1. Thử `web_fetch` trực tiếp URL ảnh để lấy nội dung — nếu công cụ trả về được dữ liệu ảnh, lưu vào
   `work/images/` bằng `bash_tool` (viết file từ nội dung đã lấy được, không cần gọi mạng ngoài lần nữa).
2. Nếu không tải được (do giới hạn mạng của môi trường, ảnh yêu cầu đăng nhập, hoặc định dạng không hỗ
   trợ), **không cố lách qua** — ghi rõ trong hồ sơ: mô tả ảnh, URL nguồn, và ghi chú "chưa tải được file
   — người dùng có thể tự tải về và upload lại nếu muốn dùng ảnh này trong báo cáo".
3. Với sơ đồ nguyên lý/lưu đồ vận hành (khác ảnh chụp thật): ưu tiên tự mô tả các bước bằng văn bản trong
   hồ sơ để skill dựng file (`qltb-template`, dùng `render_mermaid.py` của `vnf-standard-style`) vẽ lại
   thành sơ đồ thật, thay vì cố tìm ảnh có sẵn trên mạng — vừa tránh vấn đề bản quyền vừa rõ ràng hơn.

Luôn tuân thủ `content_safety` khi tìm ảnh: không tìm ảnh bạo lực/gây khó chịu, không tìm ảnh có nhân vật/
thương hiệu bản quyền không liên quan đến thiết bị công nghiệp đang tìm.

### Bước 3 — Tổng hợp thành hồ sơ nội dung

Đọc kỹ `references/dossier-schema.md` rồi viết file `work/dossier-<ten-thiet-bi>.md` đúng theo schema đó
— đủ 5 mục, bảng nguồn, bảng ảnh, và mục "Cần xác minh / điền thêm" liệt kê rõ những gì chưa tìm được
(ví dụ: vị trí lắp đặt tại VNF luôn thuộc phần "chưa có", vì đó là thông tin nội bộ chỉ `qltb-analyst`
hoặc người dùng mới cung cấp được — **không suy đoán** thông tin nội bộ công ty từ nguồn web chung).

### Bước 4 — Bàn giao

Sau khi có file dossier, tóm tắt ngắn gọn cho người dùng: đã tìm được gì (mục nào đầy đủ, mục nào còn
thiếu), và hỏi họ có muốn:
- Bổ sung thêm tài liệu/ảnh thật của VNF (→ gợi ý `qltb-analyst` nếu họ có file để upload), hoặc
- Dựng file báo cáo ngay từ hồ sơ hiện có (→ gợi ý `qltb-template` hoặc `bao-cao-ky-thuat-vnf`).

Không tự động chuyển sang dựng file docx trừ khi người dùng xác nhận muốn vậy trong cùng lượt yêu cầu.

## Yêu cầu

`web_search`, `web_fetch`, `image_search` (đều là tool sẵn có, không cần cài thêm); `bash_tool` để lưu
ảnh đã tải về vào `work/images/`.
