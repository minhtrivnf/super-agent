---
name: qltb-creator
description: >
  Điều phối toàn bộ quy trình QLTB từ tên thiết bị đến file báo cáo docx hoàn chỉnh, gọi tuần tự các
  skill con: `qltb-web-search` (tìm tài liệu + hình ảnh trên mạng theo tên thiết bị, dùng nguồn web gợi ý
  nếu người dùng đưa), `qltb-analyst` (phân tích file/ảnh người dùng tải lên, nếu có), rồi tự tổng hợp —
  chắt lọc hai hồ sơ đó thành một hồ sơ cuối, đưa vào `qltb-template` để dựng file theo style DS01.
  Input: TÊN thiết bị/công nghệ (bắt buộc), nguồn web gợi ý (tùy chọn), file tài liệu/ảnh đính kèm (tùy chọn).
  LUÔN dùng khi người dùng muốn "làm báo cáo hoàn chỉnh cho thiết bị X từ đầu đến cuối", "tạo báo cáo QLTB cho X",
  hoặc cần cả tìm kiếm + phân tích + dựng file trong một lần thay vì tự gọi từng skill con.
---

# QLTB Creator — điều phối full quy trình từ tên thiết bị đến file báo cáo

## Vai trò

Đây là skill **điều phối (orchestrator)** đứng trên cùng của hệ QLTB, gọi tuần tự 4 skill đã có sẵn thay
vì tự làm lại việc của chúng:

```
tên máy + nguồn web (nếu có) ──► qltb-web-search ──┐
                                                     ├──► [tổng hợp/chắt lọc] ──► qltb-template ──► file .docx
file/ảnh user upload (nếu có) ──► qltb-analyst ─────┘
```

Không copy lại logic của 4 skill con vào đây — mỗi bước dưới đây chỉ nói **khi nào gọi skill nào và
truyền/nhận gì**, chi tiết cách làm đọc thẳng SKILL.md của skill đó.

## Quy trình

### Bước 0 — Xác nhận input đầu vào

Trước khi bắt đầu, xác định 3 thứ (hỏi ngắn gọn nếu thiếu, không hỏi nếu đã rõ trong prompt):

1. **Tên thiết bị/công nghệ** — bắt buộc phải có để chạy được `qltb-web-search`. Nếu người dùng chưa nói
   rõ, hỏi lại trước khi làm gì khác.
2. **Nguồn web gợi ý** (tùy chọn) — link catalogue nhà cung cấp, tiêu chuẩn, bài báo cụ thể mà người dùng
   đã biết. Không bắt buộc phải có.
3. **File tài liệu/ảnh đính kèm** (tùy chọn) — kiểm tra thật sự có file trong thư mục upload trước khi giả định.

Không cần hỏi thêm gì khác ở bước này — các câu hỏi về headline/footer/orientation, thứ tự mục lục sẽ do
`qltb-template` tự hỏi ở Bước 4.

### Bước 1 — Tìm nội dung + ảnh trên web (`qltb-web-search`)

Luôn chạy bước này (kể cả khi người dùng đã có tài liệu upload). Truyền vào tên thiết bị + nguồn web gợi ý (nếu có).
Kết quả: file hồ sơ `work/dossier-web-<ten-thiet-bi>.md` theo schema chung.

### Bước 2 — Phân tích tài liệu người dùng (`qltb-analyst`) — chỉ khi có file

Nếu Bước 0 xác nhận có file/ảnh đính kèm, chạy `qltb-analyst` trên các file đó. Nếu không có file nào,
bỏ qua bước này hoàn toàn.
Kết quả (nếu chạy): file hồ sơ `work/dossier-analyst-<ten-thiet-bi>.md` theo cùng schema.

### Bước 3 — Tổng hợp, chắt lọc hai hồ sơ

Đây là phần việc riêng của `qltb-creator`. Đọc cả hai file hồ sơ (hoặc chỉ một nếu Bước 2 bị bỏ qua) rồi ghép
thành một file `work/dossier-final-<ten-thiet-bi>.md` duy nhất, theo schema chung. Quy tắc chắt lọc:

- **Mục 4 (Các hệ thống thiết bị tại VNF)**: luôn lấy từ `qltb-analyst` nếu có — đây là thông tin nội bộ
  mà nguồn web không thể biết. Nếu `qltb-analyst` không chạy hoặc mục này vẫn thiếu, ghi rõ "chưa có — cần hỏi
  người dùng".
- **Mục 1–3 (Định nghĩa, Phân loại, Nguyên lý & Ứng dụng)**: ưu tiên `qltb-analyst` nếu tài liệu upload đã nói
  rõ; phần nào thiếu thì lấy từ hồ sơ web để bổ sung.
- **Ảnh**: gộp bảng "Ảnh đã thu thập" của cả hai hồ sơ, ưu tiên ảnh thật của VNF.
- **Mâu thuẫn nội dung**: liệt kê cả hai vào mục "Cần xác minh / điền thêm" và hỏi người dùng chốt trước khi
  qua Bước 4.
- **Nguồn dữ liệu (mục 5)**: gộp danh sách nguồn của cả hai, không trùng lặp.

### Bước 4 — Dựng file báo cáo (`qltb-template`)

Sau khi có `dossier-final-<ten-thiet-bi>.md` và đã được người dùng xác nhận (nếu có mâu thuẫn), chạy
`qltb-template` với hồ sơ này. Để `qltb-template` tự hỏi người dùng các câu hỏi riêng của nó (headline/footer/
orientation, thứ tự 5 mục).

### Bước 5 — Bàn giao

Sau khi có file docx cuối cùng, copy vào thư mục outputs và gọi `present_files`. Tóm tắt ngắn gọn: nguồn nào đã
sử dụng, phần nào trong hồ sơ vẫn còn ghi "chưa có" để người dùng biết cần bổ sung gì sau này.

## Khi nào KHÔNG dùng skill này

- Người dùng chỉ muốn tìm hiểu thông tin trên mạng → dùng thẳng `qltb-web-search`.
- Người dùng chỉ muốn phân tích một file cụ thể → dùng thẳng `qltb-analyst`.
- Người dùng đã có sẵn hồ sơ/nội dung đầy đủ, chỉ cần dựng file → dùng thẳng `qltb-template`.

## Yêu cầu

Không có phụ thuộc kỹ thuật riêng — toàn bộ công cụ cần thiết đã nằm trong 4 skill con.