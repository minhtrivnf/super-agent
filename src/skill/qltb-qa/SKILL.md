---
name: qltb-qa
description: >
  Kiểm tra xem báo cáo QLTB đã có đủ 5 mục theo layout chuẩn hay chưa, đánh giá cấu trúc nội dung.
  Không kiểm tra lời mở, chào, hay các yếu tố hình thức. Chỉ tập trung vào: (1) có đủ 5 mục không,
  (2) mỗi mục có nội dung bắt buộc không, (3) dữ liệu có hợp lý không.
---

# QLTB QA — Kiểm tra cấu trúc báo cáo theo layout 5 mục

## Vai trò

Kiểm tra xem báo cáo QLTB đã tuân theo **Layout 1 — Báo cáo kỹ thuật thiết bị (5 mục)** hay chưa.
Không đánh giá văn phong, lời mở hay các yếu tố hình thức. Chỉ tập trung vào **cấu trúc nội dung**.

## Tiêu chí kiểm tra

### Mục 1: Định nghĩa
- **Bắt buộc:** Có heading "1. Định nghĩa" (hoặc số khác nếu người dùng thay đổi thứ tự mục)
- **Nội dung:** Định nghĩa công nghệ/thiết bị — khái niệm, bản chất, mục đích, phạm vi ứng dụng
- **Hình thức:** Là đoạn văn bản (paragraph), có thể có bullet list

**Kiểm tra:** Có heading + có nội dung định nghĩa (không để trống) → ✓ PASS

### Mục 2: Phân loại
- **Bắt buộc:** Có heading "2. Phân loại"
- **Nội dung:**
  - Giới thiệu chung về các loại/nhóm công nghệ
  - Tiêu chí phân loại mặc định: "Theo chế độ hoạt động: liên tục / batch" + "Theo số khâu: 1 khâu / nhiều khâu"
  - Các tiêu chí khác nếu có dữ liệu (không tự bịa)
- **Hình thức:** Paragraph + bullet list

**Kiểm tra:** Có heading + có tiêu chí phân loại (tối thiểu 2) → ✓ PASS

### Mục 3: Nguyên lý & Ứng dụng
- **Bắt buộc:** Có heading "3. Nguyên lý & Ứng dụng"
- **Nội dung:**
  - Quy trình vận hành: các bước theo trình tự + thông số kỹ thuật (nếu có)
  - Bảng ưu điểm / nhược điểm: có 2 cột, số hàng >= 1
  - Hình ảnh minh họa thiết bị (ảnh thật hoặc sơ đồ)
  - Sơ đồ nguyên lý / lưu đồ (Mermaid hoặc ảnh)
- **Hình thức:** Paragraph + Table + Figure (ảnh + sơ đồ)

**Kiểm tra:** 
- Có heading + quy trình → ✓
- Có bảng ưu/nhược điểm (2 cột, >=1 hàng) → ✓
- Có ít nhất 1 hình ảnh → ✓
- Có ít nhất 1 sơ đồ (Mermaid / ảnh) → ✓
- Nếu thiếu hình ảnh hoặc sơ đồ → ✗ NEEDS REVISION

### Mục 4: Các hệ thống thiết bị (HTTB) tại VNF
- **Bắt buộc:** Có heading "4. Các hệ thống thiết bị (HTTB) tại VNF"
- **Nội dung:** Một hoặc nhiều hệ thống con (ví dụ: Hệ thống 1 nồi, Hệ thống 2 nồi)
  - Với mỗi hệ thống: vị trí lắp đặt + sơ đồ thiết bị + lưu đồ vận hành
  - Không tự thêm hệ thống nếu không có dữ liệu từ người dùng
- **Hình thức:** Heading H2 con cho mỗi hệ thống + Paragraph (vị trí) + Figure (sơ đồ) + Figure (lưu đồ)

**Kiểm tra:**
- Có heading mục 4 → ✓
- Có ít nhất 1 hệ thống con (H2) → ✓
- Hệ thống con có: vị trí (paragraph) + sơ đồ thiết bị (figure) + lưu đồ (figure) → ✓
- Nếu hệ thống con thiếu vị trí / sơ đồ / lưu đồ → ✗ NEEDS REVISION

### Mục 5: Nguồn dữ liệu / Tài liệu tham khảo
- **Bắt buộc:** Có heading "5. Nguồn dữ liệu / Tài liệu tham khảo"
- **Nội dung:** Liệt kê nguồn — giáo trình, catalogue, tài liệu VNF, bài báo, v.v.
- **Hình thức:** Bullet list

**Kiểm tra:** Có heading + có bullet list nguồn (>=1) → ✓ PASS

## Quy trình QA

1. **Quét toàn bộ báo cáo** — đếm số heading cấp 1, tìm 5 mục theo thứ tự logic (không nhất thiết phải H1 = "1. Định nghĩa" nếu người dùng đã thay đổi thứ tự)
2. **Kiểm tra từng mục** theo tiêu chí trên
3. **Xác định trạng thái:**
   - **PASS:** Tất cả 5 mục có đủ nội dung bắt buộc, cấu trúc đúng
   - **NEEDS REVISION:** Thiếu mục, hoặc mục nào thiếu nội dung bắt buộc (hình ảnh, sơ đồ, bảng, v.v.)

## Output

### Trường hợp PASS
```
PASS
- Báo cáo đã có đủ 5 mục theo layout chuẩn.
- Mỗi mục có nội dung và cấu trúc đúng.
```

### Trường hợp NEEDS REVISION
```
NEEDS REVISION
- Mục 3 (Nguyên lý & Ứng dụng): thiếu bảng ưu/nhược điểm hoặc sơ đồ nguyên lý.
- Mục 4 (Các HTTB tại VNF): hệ thống con thiếu lưu đồ vận hành.
- Yêu cầu bổ sung các phần thiếu trên trước khi chấp nhận.
```

## Nguyên tắc quan trọng

- **Không kiểm tra:** lời mở, chào, phần kết, phần giới thiệu chung, văn phong, chính tả, định dạng.
- **Chỉ kiểm tra:** cấu trúc 5 mục + nội dung bắt buộc của mỗi mục + dữ liệu hợp lý (không để trống).
- **Nếu báo cáo bỏ một mục** (ví dụ không cần mục 5): chỉ kiểm tra 4 mục còn lại, không yêu cầu mục bị bỏ.
- **Mục đích:** Chắc chắn báo cáo có đủ thông tin kỹ thuật cần thiết, không bỏ sót dữ liệu quan trọng.
