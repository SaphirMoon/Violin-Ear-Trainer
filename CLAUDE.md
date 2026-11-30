# Violin Ear Trainer

PWA luyện cảm âm cho người học violin. Requirement và functional spec đầy đủ nằm ở `docs/requirements.md`; mọi tính năng tham chiếu theo mã FR-ID trong đó.

## Lệnh chính

- `npm run dev` – chạy dev server; `npm run dev:lan` – mở cho điện thoại trong cùng mạng (HTTPS)
- `npm run typecheck`, `npm run lint`, `npm run format:check`
- `npm test` – unit test (Vitest); `npm run coverage` – kèm coverage
- `npm run e2e` – Playwright
- `npm run check` – chạy tất cả các bước trên, bắt buộc pass trước khi báo xong milestone

## Git workflow

- Không dùng nhánh dev. `main` luôn phải build được, test pass và chạy được. Đây là bản tôi dùng tập hằng ngày.
- Mỗi milestone làm trên một nhánh riêng tách từ `main` mới nhất, đặt tên `feat/<tên-ngắn>` (ví dụ `feat/staircase`, `feat/tier2-drone`).
- Lỗi:
  - Lỗi nhỏ (1–2 file, sửa vài dòng) thì sửa thẳng trên `main`, nhưng vẫn phải chạy `npm run check`.
  - Lỗi lớn hơn thì tạo nhánh `fix/<tên-ngắn>`.
- Commit nhỏ và thường xuyên: mỗi bước chạy được là một commit. Message theo Conventional Commits (`feat:`, `fix:`, `test:`, `refactor:`, `docs:`, `chore:`), viết tiếng Anh, ngắn gọn.
- Trước khi báo xong một milestone: `npm run check` phải pass toàn bộ.
- KHÔNG tự merge vào `main`. Khi milestone xong, dừng lại và báo cho tôi:
  1. Tóm tắt những gì đã làm, kèm các FR-ID đã hoàn thành.
  2. Hướng dẫn cách tôi tự thử (lệnh chạy, màn hình nào, thử gì trên đàn).
  3. Những gì còn thiếu hoặc rủi ro.
- Tôi thử xong và đồng ý thì mới squash merge vào `main` rồi xoá nhánh.
- Ngoại lệ đang áp dụng (MVP từ 2026-11-29; gia hạn cho giai đoạn v1 từ 2026-11-30, theo `docs/plan-v1.md`): làm liên tục các milestone. Khi `npm run check` pass thì tự squash merge vào `main`, push `main`, xoá nhánh rồi làm milestone tiếp theo. Báo cáo 3 mục ở trên của mỗi milestone ghi vào `docs/progress.md` để tôi xem sau.
- Khi tôi xác nhận một bản dùng ổn, gắn tag theo dạng `v0.1-mvp`, `v0.2`, ...
- Không bao giờ force push lên `main`, không rewrite lịch sử của `main`.
- Nếu thấy cần đổi requirement hoặc phát hiện mâu thuẫn trong `docs/requirements.md`, hỏi tôi trước rồi cập nhật docs trong cùng nhánh.

## Ngôn ngữ

- Những thứ sau bắt buộc viết bằng tiếng Anh: comment trong code, tên biến/hàm/file, message của commit, tên nhánh, tag, tiêu đề và nội dung PR, issue, comment trên GitHub.
- Chuỗi hiển thị trong giao diện app viết bằng tiếng Việt (tên nốt có tuỳ chọn C D E / Đô Rê Mi).
- `docs/` và `CLAUDE.md` có thể viết tiếng Việt.

## Quyết định đã chốt

- A4 mặc định 440 Hz, có cài đặt để đổi (415–446 Hz).
- Bài có drone (Tầng 2, Play & Judge có drone): "Đúng" theo tỉ lệ thuần (unison 1:1, quãng 8 2:1, quãng 5 3:2; từ v1 thêm quãng 4 4:3, 3 trưởng 5:4, 3 thứ 6:5, 6 trưởng 5:3). Tuner tự do và bài không có drone: cent tính theo bình quân; Tuner có tuỳ chọn "Âm nền (thuần)" khi bật âm nền.
- Tầng 1 giữ khoá âm violin tới khi ngưỡng sine < 25 cent.
- Tầng 3 bản cơ bản (FR-ID-01/02: drone/cadence chủ âm, đoán bậc 1–7, giọng G/D/A) nằm trong MVP, làm thành milestone cuối MVP.
- Local-first, không backend: IndexedDB + `navigator.storage.persist()` + xuất/nhập JSON.
- Trình duyệt chính của tôi là Zen (engine Gecko như Firefox), phụ là Chrome/Edge. Test Playwright "firefox" đại diện cho Zen.
- Nút Non / Đúng / Già luôn kèm chú thích "thấp hơn ♭" / "cao hơn ♯".
- Ghi âm ở Tự nghe chỉ giữ cho lượt hiện tại, không lưu vào máy và không vào file sao lưu.
