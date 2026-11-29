# Tiến độ MVP

Báo cáo của từng milestone: đã làm gì (kèm FR-ID), cách tự thử, còn thiếu gì hoặc rủi ro. Mới nhất ở trên cùng.

## M2 · Staircase và người nghe giả lập

**Đã làm** (nền cho FR-AS-01, FR-AS-02, FR-DI-04)
- `src/training/staircase.ts`: staircase n-down/1-up dạng hàm thuần, state là JSON nên lưu/khôi phục được. Bước ×1,5 trước 4 lần đảo chiều, sau đó ×1,2; kẹp trong 0,5–100 cent; dừng ở 12 lần đảo chiều hoặc 80 lượt; ngưỡng = trung bình hình học 8 lần đảo chiều cuối.
- Hai cấu hình: `ASSESSMENT_STAIRCASE` (2-down/1-up, hội tụ ~70,7%) và `TRAINING_STAIRCASE` (3-down/1-up, ~79,4%, không dừng).
- `src/training/simulatedListener.ts`: người nghe giả theo hàm Weibull, chỉnh được độ dốc, tỉ lệ đoán và tỉ lệ sơ suất.
- `src/training/rng.ts`: bộ sinh số ngẫu nhiên có seed (mulberry32) và các hàm tiện ích, để test luôn ra cùng kết quả.

**Đổi requirement (đã hỏi và được đồng ý)**
- Tiêu chí của FR-AS-02 được sửa trong `docs/requirements.md`. Thủ tục đo không lệch tâm, nhưng với ~42 lượt thì sai số khoảng ±25%: chỉ khoảng 75% số lần đo rơi vào 15–27 cent nếu β = 2. Tiêu chí mới: không lệch tâm (18–22), ≥ 90% với β = 4, ≥ 70% với β = 2. Màn kết quả (M5) sẽ khuyên đo 2 lần.

**Cách thử**
- `npx vitest src/training`. Chưa có màn hình nào dùng tới.

**Còn thiếu / rủi ro**
- Một lần đo ngưỡng có sai số đáng kể. Nên xem xu hướng qua nhiều lần đo thay vì một con số.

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
