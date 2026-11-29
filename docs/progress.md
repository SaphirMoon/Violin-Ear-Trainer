# Tiến độ MVP

Báo cáo của từng milestone: đã làm gì (kèm FR-ID), cách tự thử, còn thiếu gì hoặc rủi ro. Mới nhất ở trên cùng.

## UI · Giao diện kính lỏng (liquid glass)

**Đã làm**
- Bộ token thiết kế trong `src/index.css`: nền gỗ mun có ánh sáng vecni hổ phách, đỏ sẫm, xanh vân sam trôi chậm; màu phản hồi cao độ (non xanh lạnh, đúng xanh lá, già cam ấm); một màu riêng cho mỗi tầng; bo góc theo cấp bậc.
- Font: Be Vietnam Pro (chữ thường, thiết kế cho tiếng Việt) và Fraunces (tiêu đề, số lớn). Cả hai đóng gói trong app (`@fontsource`), chạy được khi offline.
- Component dùng chung trong `src/ui/`: `Glass` (kính mờ, viền sáng, chiều sâu), `Backdrop`, `TierBadge`, `PageHeader`; nút `.btn--primary`, `.btn--glass`, `.btn--answer` (cao 76 px cho nút trả lời, NFR-03).
- Điều hướng: thanh bên kính lỏng trên desktop (nhóm Luyện tập / Công cụ), dock 4 mục trên điện thoại.
- Trang chủ "Buổi tập hôm nay": dải thời lượng 13 phút theo FR-SE-01 (`src/training/sessionPlan.ts`), bốn thẻ tầng, lối vào bài đo ngưỡng.
- Khúc xạ thật (SVG `backdrop-filter`) chỉ bật trên Chromium; Firefox/Zen dùng kính mờ thường. Có chế độ dự phòng cho giảm trong suốt, giảm chuyển động và trình duyệt không hỗ trợ `backdrop-filter`.

**Cách thử**
- `npm run dev`, mở http://localhost:5173 trên Chrome/Edge và Zen. Thu hẹp cửa sổ dưới 1024 px để thấy dock.
- Bật "Reduce transparency" hoặc "Reduce motion" trong hệ điều hành để kiểm tra chế độ dự phòng.

**Còn thiếu / rủi ro**
- `backdrop-filter` tốn GPU: chỉ dùng hiệu ứng khúc xạ cho thanh điều hướng. Nếu máy yếu bị giật, có thể tắt bằng cách bỏ class `glass--liquid`.
- Chỉ có giao diện tối.
