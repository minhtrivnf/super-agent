---
name: qltb-qa
description: >
  Kiểm tra lại file báo cáo kỹ thuật/đề xuất đã được tạo (Markdown, Word, text hoặc nội dung báo cáo),
  đánh giá xem đã đạt yêu cầu hay chưa, và nếu chưa đạt thì phải nêu rõ lỗi/thiếu sót và yêu cầu làm
  lại trước khi chấp nhận. Dùng khi người dùng nói "review báo cáo này", "kiểm tra file báo cáo",
  "đánh giá báo cáo", "báo cáo chưa đạt", hoặc "chỉnh lại theo góp ý". KHÔNG dùng để tự viết lại toàn
  bộ báo cáo từ đầu; vai trò của skill này là QA và quyết định chấp nhận/từ chối.
---

# QLTB QA — kiểm tra và chấm báo cáo

## Vai trò trong hệ QLTB

Đây là skill kiểm tra chất lượng cho các file báo cáo đã được tạo trong hệ QLTB/VNF. Vai trò của skill này
là đọc lại báo cáo, đánh giá mức độ đạt chuẩn và quyết định xem có nên chấp nhận hay phải làm lại.

Khác với các skill viết/reporting, skill này không trực tiếp sinh nội dung mới. Nó tập trung vào:
- kiểm tra cấu trúc báo cáo,
- kiểm tra nội dung có đủ và đúng hay không,
- kiểm tra tính logic, nhất quán và phù hợp với mục tiêu,
- và nếu chưa đạt thì bắt buộc làm lại theo các điểm thiếu sót.

## Input

Skill này có thể nhận:
- một file báo cáo đã có sẵn (Markdown, Word, text, hoặc file tương tự),
- hoặc nội dung báo cáo được đưa trực tiếp trong prompt.

Nếu người dùng chưa cung cấp file/report, hãy hỏi lại trước khi đánh giá.

## Tiêu chí kiểm tra

### 1. Cấu trúc báo cáo

Kiểm tra xem báo cáo có đủ các phần cơ bản không:
- tiêu đề / lời mở đầu,
- các phần chính,
- kết luận / tóm tắt,
- tài liệu tham khảo hoặc nguồn tham chiếu,
- bảng/ảnh/sơ đồ nếu cần.

### 2. Nội dung

Đánh giá xem báo cáo có:
- trả lời đúng mục tiêu đặt ra không,
- đi đủ vào các nội dung cần thiết hay còn thiếu,
- có bỏ sót phần quan trọng nào không.

### 3. Độ đúng và nhất quán

Kiểm tra:
- thông tin có hợp lý và không mâu thuẫn,
- tên thiết bị/đơn vị/khái niệm có được dùng thống nhất không,
- dữ liệu, số liệu hoặc nhận định có phù hợp và không gây hiểu nhầm.

### 4. Định dạng và phong cách

Kiểm tra:
- câu chữ có rõ ràng, dễ đọc không,
- có lỗi chính tả, ngữ pháp, cách dùng từ không,
- có đúng phong cách viết và chuẩn trình bày phù hợp với VNF/DS01 hay không.

### 5. Nguồn tham khảo và minh họa

Nếu báo cáo có bảng, ảnh, sơ đồ, tài liệu tham khảo thì kiểm tra:
- có chú thích đầy đủ không,
- có nguồn gốc rõ ràng không,
- có phần nào bị thiếu và làm giảm độ tin cậy không.

## Quy trình làm việc

### Bước 1 — Hiểu yêu cầu

Trước khi chấm, cần xác định:
- báo cáo này dùng để làm gì,
- đối tượng đọc là ai,
- chuẩn đầu ra mong đợi là gì.

Nếu yêu cầu không rõ, hỏi lại người dùng thay vì tự suy đoán.

### Bước 2 — Đọc và rà soát toàn bộ báo cáo

Đọc kỹ toàn bộ nội dung, không chỉ nhìn vào phần đầu hoặc phần có vẻ đẹp mắt.
Ghi nhận:
- phần nào tốt,
- phần nào chưa đủ,
- phần nào sai hoặc thiếu logic.

### Bước 3 — Đánh giá kết quả

Sau khi kiểm tra, đưa ra kết luận rõ ràng theo một trong 2 trạng thái:
- PASS: báo cáo đã đạt yêu cầu và có thể chấp nhận.
- NEEDS REVISION: báo cáo chưa đạt và phải làm lại.

### Bước 4 — Bàn giao kết quả QA

Nếu PASS:
- nêu ngắn gọn lý do vì sao báo cáo đạt.

Nếu NEEDS REVISION:
- liệt kê rõ các vấn đề chính,
- nêu phần cần sửa,
- yêu cầu làm lại trước khi chấp nhận.

## Nguyên tắc quan trọng

- Không xác nhận đạt chỉ vì "trông có vẻ ổn".
- Không giả vờ đã kiểm tra khi chưa đọc kỹ nội dung.
- Nếu còn lỗi hoặc thiếu sót nghiêm trọng, phải yêu cầu làm lại.
- Mục tiêu là chất lượng, không phải chỉ để “đánh dấu xong”.

## Output mẫu

### Trường hợp đạt

PASS
- Báo cáo có cấu trúc rõ ràng, nội dung đầy đủ, và không phát hiện lỗi nghiêm trọng.

### Trường hợp chưa đạt

NEEDS REVISION
- Báo cáo chưa đạt vì thiếu phần kết luận, bảng dữ liệu chưa rõ ràng, và thiếu nguồn tham khảo.
- Yêu cầu làm lại theo các điểm trên trước khi chấp nhận.

## Yêu cầu sử dụng

Dùng skill này khi người dùng muốn:
- kiểm tra lại một file báo cáo đã tạo,
- đánh giá báo cáo có đạt yêu cầu hay không,
- yêu cầu sửa lại báo cáo trước khi chấp nhận.

Skill này không thay thế vai trò viết báo cáo; nó chỉ đảm nhiệm vai trò QA.
