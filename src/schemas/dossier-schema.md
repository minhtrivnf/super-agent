# Hồ Sơ Nội Dung QLTB — Schema Chuẩn

## 1. Định nghĩa
- Định nghĩa ngắn gọn thiết bị/công nghệ (1-2 câu)
- Nguồn gốc, mục đích sử dụng
- Ví dụ: "Máy bơm chìm nước thải Ebara DWO 200 là bơm ly tâm một tầng cánh, trục ngang, được thiết kế để hoạt động hoàn toàn chìm trong nước."

## 2. Phân loại
- Loại thiết bị (VD: máy bơm ly tâm, van điều khiển)
- Các model phổ biến
- Tiêu chuẩn áp dụng (VD: ISO 9001, ANSI B16.5)
- Ví dụ:
  ```
  - **Loại thiết bị:** Máy bơm chìm nước thải
  - **Model:** Ebara DWO 200
  - **Tiêu chuẩn:** IP68, ISO 9906
  ```

## 3. Nguyên lý & Ứng dụng
### Nguyên lý hoạt động
- Mô tả nguyên lý kỹ thuật
- Sơ đồ nguyên lý (nếu có)
- Ví dụ:
  ```
  Động cơ điện quay trực tiếp cánh bơm, tạo dòng chảy ly tâm đẩy nước ra họng xả. Van một chiều tích hợp ở họng xả ngăn nước chảy ngược khi dừng bơm.
  ```

### Ứng dụng
- Các lĩnh vực sử dụng
- Ưu điểm
- Nhược điểm
- Ví dụ:
  ```
  - **Ứng dụng:** Bơm nước thải sinh hoạt và công nghiệp, nước mưa, nước ngầm
  - **Ưu điểm:** Không cần mồi nước, hoạt động êm, tiết kiệm không gian
  - **Nhược điểm:** Giá thành cao, khó bảo trì khi lắp chìm
  ```

## 4. Các HTTB tại VNF
- Vị trí lắp đặt (VD: Nhà máy X, Khâu Y)
- Số lượng, model cụ thể
- Tình trạng vận hành
- Ví dụ:
  ```
  - **Vị trí:** Nhà máy xử lý nước thải Tân Bình, Khâu xử lý sơ cấp
  - **Số lượng:** 2 máy (1 chạy + 1 dự phòng)
  - **Model:** Ebara DWO 200 - 7.5 kW
  - **Tình trạng:** Hoạt động ổn định, bảo trì định kỳ 6 tháng/lần
  ```

## 5. Nguồn dữ liệu
- Danh sách nguồn đã tham khảo (URL, tên tài liệu)
- Ví dụ:
  ```
  1. Catalogue Ebara DWO Series (https://www.ebara.com/dwo-catalogue)
  2. File người dùng cung cấp: test-pump.md
  ```

## Bảng Ảnh
| Mô tả | Đường dẫn | Loại | Ghi chú |
|-------|-----------|------|---------|
| Sơ đồ nguyên lý máy bơm | ./work/images/dwo-diagram.png | Sơ đồ | Ảnh minh họa |
| Máy bơm Ebara DWO 200 thực tế | ./work/images/dwo-real.jpg | Ảnh thật | Chụp tại nhà máy Tân Bình |

## Cần xác minh / điền thêm
- Các thông tin còn thiếu cần người dùng bổ sung
- Ví dụ:
  ```
  - Quy trình bảo trì chi tiết
  - Danh sách linh kiện thay thế định kỳ
  - Hình ảnh sơ đồ đấu nối điện
  ```