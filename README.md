# Violin Ear Trainer

Ứng dụng web luyện tai cao độ cho người học violin. Dữ liệu chỉ lưu trên máy (local-first), không có backend.

- Spec: [docs/requirements.md](docs/requirements.md)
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
