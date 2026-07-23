# Layout 1 — Báo cáo kỹ thuật thiết bị (5 mục)

Đặc tả nội dung cần có cho từng mục, dùng để (a) biết cần hỏi người dùng những gì ở Bước 1 của
`SKILL.md`, và (b) biết cần dựng những phần tử nào (heading/bullet/table/figure) qua `DS01ReportBuilder`
ở Bước 3. Đây là bản tổng quát hóa từ cấu trúc trong `bao-cao-ky-thuat-vnf/references/placeholder-map.md`
— khác biệt chính: ở đây số hệ thống con trong mục 4 không cố định ở "1 nồi/2 nồi", và số hàng bảng
ưu/nhược điểm không cố định ở 3.

## 1. Định nghĩa

- Nội dung: định nghĩa công nghệ/thiết bị — khái niệm, bản chất, mục đích, phạm vi ứng dụng trong sản
  xuất.
- Dựng bằng: `add_h1("1. Định nghĩa")` + `add_para(...)`.

## 2. Phân loại

- Nội dung:
  - Giới thiệu chung: tổng quan các loại/nhóm công nghệ thuộc chủ đề báo cáo.
  - Tiêu chí phân loại mặc định (giữ nguyên trừ khi dữ liệu người dùng phủ định rõ ràng):
    "Theo chế độ hoạt động: liên tục / theo mẻ (batch)." và "Theo số khâu (số cấp): 1 khâu / nhiều
    khâu."
  - Tiêu chí khác nếu người dùng cung cấp (ví dụ theo vị trí/bố trí lắp đặt) — chỉ thêm khi có dữ liệu,
    không tự bịa.
- Dựng bằng: `add_h1("2. Phân loại")` + `add_para(...)` cho giới thiệu chung + `add_bullet(...)` cho mỗi
  tiêu chí phân loại.

## 3. Nguyên lý & Ứng dụng

- Nội dung:
  - Quy trình vận hành: các bước theo trình tự, thông số kỹ thuật, công thức tính toán liên quan (nếu
    có).
  - Bảng ưu điểm / nhược điểm: số hàng bằng đúng số ý người dùng cung cấp cho mỗi cột (không cố định 3).
  - Hình ảnh minh họa thiết bị/công nghệ (ưu tiên ảnh thật do người dùng cung cấp).
  - Sơ đồ nguyên lý / sơ đồ khối (ưu tiên tự vẽ bằng `render_mermaid.py` nếu là quy trình dạng chuỗi
    bước; ảnh chụp thật nếu người dùng có).
- Dựng bằng: `add_h1("3. Nguyên lý & Ứng dụng")` + `add_para(...)` (quy trình) + `add_table(["✓ Ưu
  điểm", "✗ Nhược điểm"], rows, ...)` + `add_figure(...)` cho ảnh minh họa và sơ đồ nguyên lý.

## 4. Các hệ thống thiết bị (HTTB) tại VNF

- Nội dung: một hoặc nhiều hệ thống con đang triển khai thực tế tại VNF (ví dụ Hệ thống 1 nồi, Hệ thống
  2 nồi — hoặc tên khác nếu thiết bị thực tế có số khâu khác, như "Hệ thống 3 nồi", "Hệ thống liên
  tục"). Với mỗi hệ thống con, cần:
  - Vị trí lắp đặt thực tế tại VNF.
  - Sơ đồ thiết bị (ảnh chụp/sơ đồ thật, ưu tiên ảnh do người dùng cung cấp).
  - Lưu đồ vận hành (ưu tiên tự vẽ bằng `render_mermaid.py`, đầy đủ các bước, không bỏ/gộp bước).
  - Không tự thêm một hệ thống con "Hệ thống khác" nếu người dùng không xác nhận có — bỏ hẳn heading đó
    thay vì để trống.
- Dựng bằng: `add_h1("4. Các hệ thống thiết bị (HTTB) tại VNF")`, sau đó với mỗi hệ thống con:
  `add_h2("Hệ thống <tên>")` + `add_para("Vị trí lắp đặt: ...")` + `add_figure(...)` (sơ đồ thiết bị) +
  `add_figure(...)` (lưu đồ vận hành).

## 5. Nguồn dữ liệu / Tài liệu tham khảo

- Nội dung: liệt kê nguồn đã dùng cho báo cáo — giáo trình, catalogue nhà cung cấp, tài liệu nội bộ VNF,
  bài báo/patent tham khảo, v.v.
- Dựng bằng: `add_h1("5. Nguồn dữ liệu / Tài liệu tham khảo")` + `add_bullet(...)` cho mỗi nguồn.

## Đánh số lại khi người dùng đổi thứ tự/bỏ mục ở Bước 0

Bảng trên đánh số 1–5 theo thứ tự mặc định. Nếu người dùng xác nhận thứ tự khác hoặc bỏ bớt một mục
(ví dụ bỏ mục 5 vì không cần liệt kê nguồn), đánh lại số H1 tuần tự theo thứ tự cuối cùng đã chốt — nội
dung/cách dựng của từng mục (heading con, bảng, figure) giữ nguyên như mô tả ở trên, chỉ đổi số thứ tự
hiển thị trong `add_h1(...)`.
