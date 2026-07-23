# Schema "Hồ sơ nội dung" (content dossier)

Đây là định dạng đầu ra dùng chung giữa `qltb-web-search` và `qltb-analyst`, để `qltb-template` (hoặc
`bao-cao-ky-thuat-vnf`) đọc vào và dựng file docx mà không cần đoán cấu trúc. Map 1-1 với 5 mục ở
`/mnt/skills/user/qltb-template/references/layout-1-5-muc.md` — đọc file đó nếu cần biết chi tiết nội
dung từng mục cần gì.

Lưu dưới dạng một file markdown, ví dụ `work/dossier-<ten-thiet-bi>.md`, cấu trúc:

```markdown
# Hồ sơ nội dung — <Tên thiết bị/công nghệ>

Nguồn tạo: qltb-web-search | qltb-analyst   <!-- ghi rõ skill nào tạo ra hồ sơ này -->
Độ tin cậy: cao (tài liệu/ảnh thật) | tham khảo (tổng hợp từ web)

## 1. Định nghĩa
<đoạn văn định nghĩa, bản chất, mục đích, phạm vi ứng dụng>

## 2. Phân loại
- Giới thiệu chung: <đoạn văn>
- Tiêu chí phân loại:
  - Theo chế độ hoạt động: <liên tục / theo mẻ / không rõ>
  - Theo số khâu (số cấp): <1 khâu / nhiều khâu / không rõ>
  - <tiêu chí khác nếu có nguồn xác nhận>

## 3. Nguyên lý & Ứng dụng
- Quy trình vận hành: <các bước theo trình tự, thông số kỹ thuật nếu có>
- Ưu điểm:
  - <ý 1>
  - <ý 2>
- Nhược điểm:
  - <ý 1>
  - <ý 2>
- Ảnh minh họa thiết bị/công nghệ: <path file cục bộ, hoặc "chưa có — cần bổ sung">
- Sơ đồ nguyên lý / sơ đồ khối: <path file cục bộ, hoặc mô tả các bước để vẽ mermaid nếu chưa có ảnh thật>

## 4. Các hệ thống thiết bị (HTTB) tại VNF
### Hệ thống <tên, vd "1 nồi">
- Vị trí lắp đặt: <thực tế tại VNF, hoặc "chưa có — cần hỏi người dùng">
- Sơ đồ thiết bị: <path file cục bộ, hoặc "chưa có">
- Lưu đồ vận hành: <mô tả từng bước theo thứ tự để vẽ mermaid, hoặc "chưa có">

### Hệ thống <tên, vd "2 nồi">
<tương tự>

## 5. Nguồn dữ liệu / Tài liệu tham khảo
- <tên nguồn> — <url hoặc mô tả tài liệu> — <1 câu tóm tắt lấy được gì từ nguồn này>
- ...

## Ảnh đã thu thập
| Mô tả | Đường dẫn cục bộ | Nguồn gốc | Loại |
|---|---|---|---|
| <mô tả ngắn> | work/images/xxx.jpg | <url hoặc "user upload"> | ảnh thật / ảnh minh họa web / sơ đồ tự vẽ |

## Cần xác minh / điền thêm
- <liệt kê mục nào còn thiếu, chưa chắc chắn, hoặc suy luận — để skill dựng file biết mục nào phải hỏi
  lại người dùng thay vì tự bịa>
```

## Quy tắc chung khi tạo hồ sơ

- Mục nào không có dữ liệu, ghi rõ "chưa có — cần bổ sung/xác nhận" — **không bịa số liệu, ưu/nhược điểm,
  hay vị trí lắp đặt**. Đây là nguyên tắc xuyên suốt toàn bộ hệ QLTB.
- Ảnh: luôn liệt kê ở bảng "Ảnh đã thu thập" kèm đường dẫn cục bộ thật (đã tải/copy vào `work/images/`),
  không chỉ ghi URL suông — skill dựng file cần path cục bộ để nhúng vào docx.
- Nếu hai hồ sơ (từ `qltb-web-search` và `qltb-analyst`) cùng tồn tại cho một thiết bị, không cần gộp thủ
  công — để `qltb-template`/`bao-cao-ky-thuat-vnf` đọc cả hai và tự ưu tiên (xem SKILL.md của các skill
  đó): nội dung/ảnh thật từ `qltb-analyst` luôn ưu tiên hơn nội dung tổng quát từ `qltb-web-search`.
