---
name: qltb-template
description: "Dựng file .docx báo cáo kỹ thuật thiết bị/công nghệ theo cấu trúc 5-mục Layout 1, dùng engine DS01ReportBuilder của vnf-standard-style để áp dụng style VNF (cover, header/footer, TOC field thật, bảng/callout/figure chuẩn navy/gold). Nhận nội dung từ hồ sơ markdown (dossier) đã tổng hợp sẵn."
---

# QLTB Template — dựng báo cáo từ hồ sơ nội dung

## Vai trò

Skill này **dựng file docx** từ hồ sơ nội dung markdown (dossier) đã tổng hợp sẵn, theo đúng bố cục 5 mục của Layout 1 và style DS01 chuẩn VNF.

- **Input**: Hồ sơ markdown (dossier) theo schema QLTB, đã được tổng hợp và xác nhận bởi người dùng.
- **Output**: File `.docx` hoàn chỉnh theo style DS01.
- **Độc lập**: Không tự thu thập nội dung hay xử lý file — chỉ fill dữ liệu vào layout và gọi `vnf-standard-style` để dựng file.

## Layout hiện có

Hiện tại chỉ có **Layout 1 — Báo cáo kỹ thuật thiết bị (5 mục)**, xem chi tiết nội dung từng mục ở `references/layout-1-5-muc.md`.

Layout này gồm 5 mục cố định:
1. Định nghĩa
2. Phân loại
3. Nguyên lý & Ứng dụng
4. Các hệ thống thiết bị (HTTB) tại VNF
5. Nguồn dữ liệu / Tài liệu tham khảo

## Quy trình

### Bước 0 — Xác nhận intake

Trước khi build, xác nhận với người dùng:

1. **Headline / footer / orientation & width** — mặc định: headline "VNF Documentation System", footer "Confidential", orientation "portrait", width "wider".
2. **Thứ tự & phạm vi mục lục** — đưa ra thứ tự mặc định (1-5 như trên), hỏi người dùng có muốn đổi thứ tự hoặc bỏ bớt mục nào không.

Chỉ bắt đầu build sau khi người dùng xác nhận.

### Bước 1 — Build bằng DS01ReportBuilder

Đọc hồ sơ markdown đầu vào, fill vào layout 5 mục theo thứ tự đã chốt ở Bước 0, rồi gọi `vnf-standard-style` để dựng file docx.

```python
# Ví dụ code gọi DS01ReportBuilder (Python)
from ds01_helpers import DS01ReportBuilder

rb = DS01ReportBuilder(
    out_path, doc_code="QLTB", doc_title="<Tên thiết bị>",
    orientation="portrait", width="wider",
    headline="VNF Documentation System", footer_text="Confidential"
)
rb.add_cover_page("<Tên thiết bị>", "", "", version_date, logo_path="logo-vnf.png")
rb.begin_content_section()

# Mục lục placeholder (finalize.py sẽ thay bằng Word TOC field)
rb.add_h1("Mục lục", page_break_before=True)

# Fill từng mục theo thứ tự đã chốt
rb.add_h1("1. Định nghĩa", page_break_before=True)
rb.add_para("...")

rb.add_h1("2. Phân loại", page_break_before=True)
rb.add_para("...")
rb.add_bullet("Theo chế độ hoạt động: liên tục / theo mẻ")

# ... (các mục còn lại)

rb.save()
```

Sau khi build, gọi `finalize.py` để hoàn thiện file (chèn TOC field thật, kiểm tra lỗi).

## Yêu cầu

- Phụ thuộc: `vnf-standard-style` (DS01ReportBuilder, finalize.py, logo-vnf.png).
- Không tự thu thập nội dung hay xử lý file — chỉ fill dữ liệu vào layout.