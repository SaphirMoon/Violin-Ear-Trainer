# Violin Ear Trainer

Ứng dụng web luyện tai cao độ cho người học violin. Dữ liệu chỉ lưu trên máy (local-first), không có backend.

## Tính năng (MVP)

- **Buổi tập hôm nay** 13 phút qua 4 tầng, có đếm giờ và nhắc nghỉ sau 20 phút.
- **Đo ngưỡng** phân biệt cao độ (2AFC thích nghi) theo âm sắc và vùng âm.
- **Tầng 1 Phân biệt**: cao/thấp, giống/khác, nghe phóng đại.
- **Tầng 2 Nghe phô**: non/đúng/già so với âm nền (đồng âm, quãng 8, quãng 5 thuần), gợi ý tiếng phách.
- **Tầng 3 Nhận diện**: đoán bậc 1–7 trong Sol, Rê, La trưởng.
- **Tầng 4 Tự nghe**: kéo đàn, tự chấm trước, rồi mới xem micro đo.
- **Tuner** có âm nền, **Phòng thử âm**, **Tiến bộ** (biểu đồ, chuỗi ngày), **Cài đặt** (A4, tên nốt, sao lưu JSON).
- PWA: cài được, chạy offline sau lần mở đầu; dữ liệu chỉ nằm trên máy (IndexedDB).

- Spec: [docs/requirements.md](docs/requirements.md)
- Tiến độ từng milestone: [docs/progress.md](docs/progress.md)
- Plan MVP: [docs/plan.md](docs/plan.md)

## Lệnh

| Lệnh                                    | Việc                                                                                  |
| --------------------------------------- | ------------------------------------------------------------------------------------- |
| `npm run dev`                           | Dev server tại http://localhost:5173                                                  |
| `npm run dev:lan`                       | Dev server HTTPS (chứng chỉ tự ký) mở cho máy khác trong mạng LAN, để micro hoạt động |
| `npm test`                              | Unit test (Vitest)                                                                    |
| `npm run coverage`                      | Unit test + coverage (`src/training` phải ≥ 80%)                                      |
| `npm run e2e`                           | Test trình duyệt (Playwright, Chromium + Firefox)                                     |
| `npm run typecheck` / `lint` / `format` | Kiểm tra kiểu, oxlint, Prettier                                                       |
| `npm run check`                         | Chạy tất cả các bước trên                                                             |
| `npm run build`                         | Bản build production vào `dist/`                                                      |
| `npm run icons`                         | Tạo lại icon PWA trong `public/icons/`                                                |

Lần đầu chạy e2e cần tải trình duyệt: `npm run e2e:install`. Trình duyệt được cài vào `node_modules` (`PLAYWRIGHT_BROWSERS_PATH=0`), không cài vào `%LOCALAPPDATA%`. Lý do: khi chạy từ một app đóng gói MSIX (như Claude desktop), thư mục đó bị chuyển hướng và Firefox của Playwright báo lỗi `spawn UNKNOWN` (thiếu `mozglue`).

## Cấu trúc

- `src/theory/`: nốt, quãng, giọng, chuyển Hz ↔ cent (thuần TS)
- `src/training/`: staircase, sinh lượt, chấm điểm, lập lịch (thuần TS, không DOM)
- `src/audio/`: synth, drone, micro, bộ dò cao độ
- `src/db/`: IndexedDB (Dexie), xuất/nhập JSON
- `src/features/<module>/`: giao diện từng tầng
- `src/ui/`: component dùng chung
- `src/app/`: app shell, điều hướng bằng hash
- `e2e/`: test Playwright
