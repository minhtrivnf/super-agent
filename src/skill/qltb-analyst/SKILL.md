---
name: qltb-analyst
description: >
  Phân tích các file người dùng đã upload về một thiết bị/công nghệ (ghi chú kỹ thuật, tài liệu/báo cáo
  cũ, catalogue nhà cung cấp, ảnh chụp thiết bị thật, bản vẽ/sơ đồ, file Word/PDF/Excel/ảnh bất kỳ) và
  trích xuất thành một "hồ sơ nội dung" (content dossier) dạng markdown theo đúng cấu trúc 5-mục của hệ
  QLTB VNF — sẵn sàng để `qltb-template` hoặc `bao-cao-ky-thuat-vnf` đọc vào và dựng file báo cáo. LUÔN
  dùng skill này khi người dùng upload file/ảnh về thiết bị và nói "phân tích giúp tôi", "trích xuất
  thông tin từ file này", "đọc mấy tài liệu này rồi tổng hợp lại", "tóm tắt catalogue thiết bị này", hoặc
  khi một quy trình QLTB tổng thể (`bao-cao-ky-thuat-vnf`, `qltb-template`) cần bước "đọc file đính kèm
  và rút ra nội dung có cấu trúc" trước khi dựng báo cáo — ngay cả khi người dùng chỉ nói "làm báo cáo từ
  mấy file này giúp tôi" mà không nhắc chữ "phân tích". KHÔNG dùng skill này nếu người dùng chưa có file
  nào, chỉ có tên thiết bị muốn tìm hiểu — trường hợp đó dùng `qltb-web-search`.
---

# QLTB Analyst — trích xuất nội dung từ file thiết bị người dùng upload

## Vai trò trong hệ QLTB

Đây là skill "thu thập nội dung thô" còn lại của hệ QLTB, xử lý chiều ngược với `qltb-web-search`: thay
vì tìm trên mạng, skill này đọc **chính tài liệu/ảnh thật của VNF hoặc nhà cung cấp mà người dùng đã có
sẵn**. Vì là dữ liệu thật (không phải tổng hợp từ web), nội dung skill này trích ra có độ tin cậy cao hơn
và luôn được ưu tiên khi ghép với hồ sơ từ `qltb-web-search` (xem quy tắc ưu tiên trong SKILL.md của
`qltb-template`).

Đầu ra là một hồ sơ nội dung dạng markdown theo schema chung ở
`/mnt/skills/user/qltb-web-search/references/dossier-schema.md` — đọc file đó trước khi bắt đầu để biết
chính xác cấu trúc cần tạo ra. Skill này **không tự dựng file docx**; sau khi có hồ sơ, đề xuất chạy
`qltb-template` hoặc `bao-cao-ky-thuat-vnf` để ra file cuối.

## Quy trình

### Bước 0 — Kiểm tra file thật sự tồn tại

Một prompt nhắc tới file không có nghĩa là file đã được đính kèm — luôn tự kiểm tra
`/mnt/user-data/uploads` trước khi giả định file có sẵn. Nếu không thấy file nào, hỏi lại người dùng thay
vì tự bịa nội dung.

### Bước 1 — Đọc từng loại file đúng công cụ

Trước khi đọc, xem `/mnt/skills/public/file-reading/SKILL.md` để biết công cụ đúng cho từng loại file
chưa nằm sẵn trong context (theo path `/mnt/user-data/uploads/`). Theo loại file:

- **PDF** (tài liệu cũ, catalogue, datasheet quét): dùng skill `pdf-reading`
  (`/mnt/skills/public/pdf-reading/SKILL.md`) — đọc text, và nếu là bản scan/nhiều hình thì rasterize để
  xem trực tiếp bằng `view`.
- **Word/.docx** (báo cáo cũ, ghi chú kỹ thuật): dùng skill `docx`
  (`/mnt/skills/public/docx/SKILL.md`) phần "reading" để trích text, bảng, ảnh nhúng.
- **Excel/.xlsx/.csv** (bảng thông số kỹ thuật, danh sách thiết bị): dùng skill `xlsx`
  (`/mnt/skills/public/xlsx/SKILL.md`) để đọc dữ liệu bảng chính xác thay vì đoán từ mắt.
- **Ảnh** (.jpg/.png — ảnh chụp thiết bị, bản vẽ, sơ đồ): nếu đã hiện trong context thì xem trực tiếp;
  nếu chỉ có path thì dùng `view` để xem. Đây thường là nguồn ảnh **quan trọng nhất** của cả hồ sơ, vì là
  ảnh thiết bị thật tại VNF — luôn ưu tiên giữ lại thay vì thay bằng ảnh minh họa từ web.
- **PowerPoint/.pptx** (nếu có, ví dụ slide đào tạo về thiết bị): dùng skill `pptx`
  (`/mnt/skills/public/pptx/SKILL.md`) phần đọc nội dung.

Đọc hết tất cả file trước khi bắt đầu tổng hợp — đừng phân tích từng file riêng lẻ rồi báo cáo rời rạc,
vì nhiều file có thể bổ sung cho nhau (ví dụ ảnh trong 1 file khớp với mô tả quy trình trong file khác).

### Bước 2 — Trích xuất ảnh dùng được

Với mỗi file có ảnh/sơ đồ nhúng (docx, pptx, pdf) hoặc là ảnh độc lập:

1. Copy/export ảnh gốc ra `work/images/` với tên rõ nghĩa (`thiet_bi_1noi.jpg`,
   `so_do_nguyen_ly.png`...) — dùng script export ảnh có sẵn trong skill `docx`/`pptx`/`pdf-reading` nếu
   file nguồn là các định dạng đó, không chụp màn hình hay vẽ lại thủ công.
2. Đánh giá nhanh từng ảnh: đây là ảnh chụp thiết bị thật, sơ đồ kỹ thuật, hay chỉ là logo/trang trí
   không liên quan? Chỉ giữ ảnh có giá trị minh họa thật cho báo cáo.
3. Nếu một sơ đồ nguyên lý/lưu đồ trong tài liệu cũ chỉ là ảnh chất lượng thấp (scan mờ, chữ khó đọc),
   vẫn giữ ảnh gốc trong hồ sơ nhưng ghi chú thêm mô tả bằng lời các bước trong lưu đồ đó, để skill dựng
   file có thể chọn vẽ lại bằng mermaid nếu cần chất lượng tốt hơn.

### Bước 3 — Tổng hợp thành hồ sơ nội dung

Đọc kỹ `dossier-schema.md` (đường dẫn ở trên) rồi viết file `work/dossier-<ten-thiet-bi>.md` theo đúng
schema — đủ 5 mục. Vài lưu ý riêng cho skill này:

- Mục 4 (Các hệ thống thiết bị tại VNF) là mục skill này có lợi thế nhất — vì tài liệu/ảnh thật của VNF
  thường mô tả chính xác vị trí lắp đặt, số khâu thực tế (1 nồi/2 nồi/khác), nên **điền chi tiết mục này
  trước tiên**, không để trống rồi mới quay lại các mục lý thuyết (1-3).
- Không suy diễn thông số kỹ thuật hay ưu/nhược điểm nếu tài liệu không nói rõ — ghi "chưa có — cần bổ
  sung" trong mục "Cần xác minh / điền thêm" thay vì tự viết theo hiểu biết chung, vì mục đích của skill
  này là phản ánh đúng dữ liệu thật, không phải viết nội dung chung chung (việc đó là của
  `qltb-web-search`).
- Ghi rõ ở phần "Nguồn dữ liệu / Tài liệu tham khảo" tên file gốc người dùng đã upload (không phải URL),
  để người đọc báo cáo sau này biết truy ngược về đâu.

### Bước 4 — Bàn giao

Tóm tắt ngắn gọn: đã đọc được bao nhiêu file, trích ra được gì cho từng mục trong 5 mục, mục nào còn
thiếu. Hỏi người dùng có muốn:
- Bổ sung phần lý thuyết/khái quát còn thiếu bằng tìm kiếm web (→ gợi ý `qltb-web-search`), hoặc
- Dựng file báo cáo ngay (→ gợi ý `qltb-template` hoặc `bao-cao-ky-thuat-vnf`).

Không tự động chuyển sang dựng file docx trừ khi người dùng xác nhận muốn vậy trong cùng lượt yêu cầu.

## Yêu cầu

Các skill public `file-reading`, `pdf-reading`, `docx`, `xlsx`, `pptx` (đọc sẵn có trong
`/mnt/skills/public/`); `view` để xem ảnh; `bash_tool` để copy/export ảnh vào `work/images/`.
