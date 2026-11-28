# Plan triển khai MVP – Violin Ear Trainer

## Context

Repo mới chỉ có `docs/requirements.md` (spec đã chốt, chưa có code, chưa có git). Mục tiêu MVP là **đo được ngưỡng phân biệt cao độ ban đầu** và **tập được 15 phút/ngày** với 4 tầng luyện, local-first, không backend. Plan này chỉ gồm các FR **P0**, chia thành milestone nhỏ; mỗi milestone đều chạy được (`npm run dev`) và test được (`npm test`). Sau khi duyệt, plan được lưu thành `docs/plan.md` (bản tiếng Việt này), chưa viết code.

**Quyết định đã chốt với người dùng (bổ sung/làm rõ spec):**
- **Tầng 3 bản cơ bản nằm trong MVP** (FR-ID-01/02), làm ở cuối MVP, để buổi tập có đủ 4 tầng như FR-SE-01.
- **Bài có drone (Tầng 2, Play & Judge khi bật drone) lấy tỉ lệ thuần** làm mốc "Đúng": unison 1:1, quãng 8 2:1, quãng 5 3:2. Tuner tự do và bài không có drone tính cent theo bình quân. Hàm `intervalRatio(interval, temperament)` được thiết kế sẵn để v1 thêm just intonation cho các quãng khác.
- **Nền tảng chính: PC, gồm Chrome/Edge và Zen (engine Firefox).** Test matrix là Chromium + Firefox. Firefox desktop không có nút "cài PWA", nên offline dựa vào service worker, không dựa vào việc cài app. Hướng dẫn iOS (FR-ST-03) giữ lại nhưng làm nhẹ.
- **A4 mặc định 440 Hz.**

## Kiến trúc & nguyên tắc chung

- Stack: React 18 + TypeScript 7 (strict) + Vite 8, Tailwind 4, oxlint + Prettier (dùng oxlint thay ESLint vì typescript-eslint chưa hỗ trợ TS 7; theo template create-vite hiện tại), Zustand, Dexie, Recharts (dashboard) + canvas/uPlot (tuner), `pitchy` (MPM), Vitest (+ `fake-indexeddb`), Playwright (Chromium + Firefox), vite-plugin-pwa.
- Thư mục:
  - `src/theory/`: nốt, quãng, giọng, Hz ↔ cent. Thuần TS, không DOM.
  - `src/training/`: staircase, sinh lượt, chấm điểm, mô phỏng người nghe, lập lịch buổi tập. Thuần TS, không DOM/audio, **coverage ≥ 80%** (NFR-06; đặt ngưỡng trong `vitest.config.ts` cho thư mục này).
  - `src/audio/`: context, synth, drone, mic, detector.
  - `src/db/`: schema Dexie, repository, export/import.
  - `src/features/<module>/`: UI từng tầng (assess, discrim, inton, ident, play, tuner, session, progress, settings).
  - `src/ui/`: component chung (nút to ≥ 48 px, hook phím tắt, banner cảnh báo tai nghe).
- Mọi hàm ngẫu nhiên nhận RNG có seed (`src/training/rng.ts`, mulberry32) để test có tính tất định.
- Các thành phần exercise là **state machine thuần** (`src/training/<exercise>.ts`: `next() → TrialSpec`, `answer() → Feedback`). UI chỉ gọi audio theo `TrialSpec` và ghi `trial` vào DB.

## Milestones

### M0 – Khung dự án
- `git init`, Vite React-TS, Tailwind, oxlint + Prettier, Vitest + coverage (v8), Playwright (chromium, firefox), cấu trúc thư mục ở trên, `@vitejs/plugin-basic-ssl` (để mic chạy được khi mở từ máy khác trong LAN).
- App shell: điều hướng đơn giản bằng state/hash (Home, Đo ngưỡng, Tầng 1–4, Tuner, Tiến bộ, Cài đặt), placeholder từng trang.
- **Xong khi:** `npm run dev` mở được shell; `npm test` chạy 1 test mẫu; `npm run e2e` mở trang trên 2 trình duyệt.

### M1 – `src/theory` (+ unit test)
- `cents(f, fRef)`, `hzFromCents(fRef, c)`; `noteToMidi("A4")`, `midiToHz(midi, a4Hz)`, `hzToNearestNote(hz, a4Hz) → {note, cents}`.
- Tên nốt theo 2 kiểu C D E / Đô Rê Mi, có thăng/giáng (FR-ST-01).
- Quãng P1, P8, P5: `intervalRatio(interval, temperament)` (ET; quãng 5 thuần = 3/2 cho bài drone).
- Giọng G, D, A trưởng (và C, F, B♭ để sẵn dữ liệu): bậc 1–7 → nốt, cadence I–IV–V–I dưới dạng các hợp âm (mảng MIDI).
- Vùng âm: G3–D4, D4–A4, A4–E5, E5–B5 (FR-AS-03); dải violin G3–E7.
- `beatRate(f1, f2, maxPartial)`: tìm cặp hài bậc trùng gần nhất, trả về số phách/giây (dùng cho FR-IN-03).
- **Test:** khứ hồi Hz ↔ cent sai < 1e-9; A4=440/442; bảng nốt mẫu; beatRate(440, 441) = 1; quãng 5 bình quân lệch thuần ≈ −1,955 cent.

### M2 – `src/training/staircase` + người nghe giả lập (+ unit test)
- `Staircase` tổng quát: n-down/1-up (cấu hình 2 hoặc 3), bước nhân/chia ×1,5 trước 4 lần đảo chiều đầu, sau đó ×1,2; kẹp delta trong [0,5; 100] cent; ghi lịch sử và các lần đảo chiều; luật dừng (12 lần đảo chiều hoặc 80 lượt); `threshold()` = trung bình hình học 8 lần đảo chiều cuối (FR-AS-01/02). Có chế độ "luyện" không dừng, lưu/khôi phục được (FR-DI-04).
- `simulatedListener(trueThresholdCents, rng)`: hàm tâm lý 2AFC (Weibull trên log-delta, mức đoán 50%; ngưỡng thật = mức hội tụ ~70,7% của quy tắc 2-down/1-up, tham số hoá theo quy tắc).
- **Test chấp nhận (FR-AS-02):** 1000 lần chạy có seed, ngưỡng thật 20 cent → kết quả nằm trong 15–27 cent ở ≥ 90% số lần. Thêm test cho đảo chiều, đổi bước, kẹp biên, luật dừng, serialize.

### M3 – Audio engine: synth + drone (FR-AU-01..04)
- `src/audio/context.ts`: AudioContext dùng chung, mở khoá khi người dùng thao tác lần đầu, master gain, đọc `outputLatency`.
- `synth.ts`: `playTone({hz, durationMs, timbre, when, gainDb})`, envelope attack ~15 ms / release ~40 ms bằng `linearRampToValueAtTime`. Âm sắc: `sine`; `complex` = PeriodicWave 8 hài bậc (biên độ 1/n); `violin` = sawtooth → lowpass + 3 bộ lọc peaking formant (~280 Hz, ~1,1 kHz, ~2,8 kHz), không vibrato.
- `drone.ts`: drone liên tục, 1 hoặc 2 nốt (ví dụ G+D), fade in/out, đổi nốt mượt, âm lượng riêng.
- `playSequence(TrialSpec)`: phát cặp âm 600 ms / nghỉ 400 ms theo lịch của AudioContext.
- Trang dev `#/dev/audio` để nghe thử từng âm sắc và drone.
- **Test (Playwright, cả 2 trình duyệt):** render bằng OfflineAudioContext ở các tần số mẫu, ước lượng tần số (DFT có nội suy / fit pha trên buffer dài) → lệch ≤ 0,5 cent; mẫu đầu/cuối ≈ 0 và không có bước nhảy biên độ (chống click).

### M4 – Data layer & Cài đặt (FR-ST-01, 02, 05)
- Dexie schema `settings, sessions, trials, assessments, playTakes, skillState` đúng data model trong spec; mọi bản ghi có `id` (UUID), `createdAt`, `updatedAt`, `schemaVersion`.
- Repository nhỏ cho từng bảng; Zustand store cho settings (A4 415–446, temperament chỉ bật ET, kiểu tên nốt, ngưỡng "Đúng" mặc định ±10, outputLatencyMs).
- `navigator.storage.persist()` ở lần mở đầu; Cài đặt hiện "đã bảo vệ / chưa bảo vệ".
- Trang Cài đặt. Bù độ trễ tai nghe Bluetooth: nhập tay số ms, kèm số `outputLatency` đọc được để tham khảo; dùng để hiệu chỉnh `reactionMs`.
- **Test:** Vitest + fake-indexeddb cho CRUD, các trường bắt buộc, migration schema v1.

### M5 – Bài đo ngưỡng (FR-AS-01..03)
- `src/training/assessment.ts`: dùng Staircase 2-down/1-up; cao độ gốc lấy ngẫu nhiên trong vùng đã chọn; ngẫu nhiên âm 2 cao hay thấp.
- UI: chọn âm sắc (sine/violin) × vùng; nút "Âm 2 cao hơn / thấp hơn" + phím ↑/↓; thanh tiến độ; banner khuyên dùng tai nghe có dây (NFR-05); màn kết quả hiện ngưỡng (cent) và đồ thị staircase.
- Lưu `assessments` + từng `trial`.
- **Test:** unit cho logic; e2e "làm hết một bài đo" với audio giả (mock) và câu trả lời tự động → có bản ghi assessment.

### M6 – Tầng 1: Phân biệt (FR-DI-01..04)
- Chế độ Cao/Thấp (phím ↑/↓) và Giống/Khác (20% lượt catch trùng nhau; chỉ các lượt "khác" mới cập nhật staircase, lượt catch được ghi riêng để tính false alarm).
- Staircase 3-down/1-up, luyện liên tục; delta lưu vào `skillState` theo từng (chế độ × âm sắc).
- Phản hồi ngay: đúng/sai, độ lệch thật; **Nghe lại** (Space); **Nghe so sánh phóng đại** (phát lại ×3 rồi ×1).
- **Test:** unit cho bộ sinh lượt (tỉ lệ catch ≈ 20% với seed), chấm điểm, cập nhật skillState; e2e phím tắt.

### M7 – Tầng 2: Nghe phô so với drone (FR-IN-01..03)
- Quãng: unison, quãng 8, quãng 5 thuần trên drone. Nốt đè lệch ∈ {−Δ, 0, +Δ}, mỗi loại 1/3 số lượt; Δ thích nghi riêng theo quãng (3-down/1-up tính trên mọi lượt; Δ chỉ có tác dụng ở lượt lệch).
- Trả lời Non / Đúng / Già (phím ← / ↓ / →). Phản hồi phát lại A/B (bản lệch rồi bản đúng) kèm chú thích "tiếng phách ~x lần/giây" lấy từ `beatRate`.
- Âm sắc mặc định complex/violin (sine không có hài bậc trùng nhau nên quãng 5 không tạo phách); ghi chú điều này trong UI.
- Ghi đủ quãng, Δ, đáp án, câu trả lời, reactionMs.
- **Test:** unit cho phân phối {−Δ, 0, +Δ}, staircase theo quãng, nội dung chú thích phách; e2e một vòng luyện.

### M8 – Bộ dò cao độ + Tuner (FR-PL-01, FR-PL-04)
- `src/audio/mic.ts`: getUserMedia tắt `echoCancellation/noiseSuppression/autoGainControl`; AudioWorklet ghi ring buffer và gửi các khung 2048 mẫu (hop ~512–1024) về main thread.
- `src/audio/detector.ts` (thuần, test được): `pitchy` MPM + ngưỡng clarity + giới hạn dải (mặc định G3–E7, thu hẹp quanh nốt mục tiêu khi biết) + sửa lỗi nhảy quãng 8 bằng cách so với khung trước.
- Tuner UI: kim cent, đường lịch sử 10 giây (canvas), màu xanh/vàng/đỏ theo ±5 / ±15 / >15; drone bật/tắt được.
- **Test:** Vitest với tín hiệu tổng hợp (sawtooth nhiều hài bậc, có nhiễu, vibrato ±20 cent ở 5,5 Hz) → sai số trung vị ≤ 3 cent. Harness đọc WAV có nhãn trong `tests/fixtures/violin/` (tên file mang nhãn nốt và cent), để chạy khi bạn tự thu mẫu. Đo độ trễ từ khung vào đến khi vẽ ≤ 100 ms (log trong dev). Thử tay trên Chrome, Edge, Zen.

### M9 – Tầng 4: Play & Judge nốt đơn (FR-PL-02, FR-PL-03)
- `src/training/heldNote.ts` (thuần): nhận chuỗi (t, hz, clarity, rms), phát hiện bắt đầu/kết thúc nốt, bỏ 150 ms đầu, lấy trung vị phần ổn định; với vibrato thì lấy tâm dao động (trung vị trên các chu kỳ trọn vẹn).
- Luồng: app chọn nốt mục tiêu (dây buông + thế 1 của G/D/A trưởng), drone tuỳ chọn → bạn kéo → **ẩn kết quả** → bấm Non/Đúng/Già → hiện số cent thật + khớp/không khớp. Ngưỡng "Đúng" lấy từ Cài đặt. Lưu `playTakes` (pitchTrace, selfJudgement, actualJudgement, matched).
- Giảm rò drone vào micro: tìm cao độ quanh nốt mục tiêu (±150 cent), bỏ qua nếu khớp tần số drone; khuyến nghị nghe drone qua tai nghe.
- **Test:** unit cho heldNote với trace tổng hợp (attack lệch, vibrato, nốt ngắt sớm), cho phân loại judgement theo ngưỡng.

### M10 – Tầng 3 cơ bản: Nhận diện bậc (FR-ID-01, FR-ID-02)
- Xác lập giọng bằng cadence I–IV–V–I (hợp âm tổng hợp) hoặc drone chủ âm, sau đó phát 1 nốt; chọn bậc 1–7 (phím số 1–7), hiển thị tên nốt theo kiểu tên đã cài.
- Bộ giọng: G, D, A trưởng mở mặc định; C, F, B♭ có dữ liệu nhưng khoá (mở ở v1 cùng giọng thứ).
- **Test:** unit cho bộ sinh lượt (nốt thuộc giọng, đúng dải), chấm điểm; e2e một lượt.

### M11 – Lưu trữ bền vững: xuất/nhập (FR-PR-02, FR-ST-03, FR-ST-04)
- Xuất toàn bộ DB ra 1 file JSON (có `schemaVersion`); nhập thì merge theo `id` và không ghi đè bản ghi trùng; báo cáo số bản ghi thêm/bỏ qua.
- Web Share API khi trình duyệt hỗ trợ, nếu không thì tải file xuống; nhắc sao lưu sau 7 ngày.
- Trang hướng dẫn ngắn "Thêm vào Màn hình chính" cho iOS.
- **Test:** khứ hồi xuất → xoá → nhập cho ra dữ liệu như cũ; nhập 2 lần không bị nhân đôi; file sai schema bị từ chối.

### M12 – Buổi tập hôm nay + Dashboard (FR-SE-01, FR-SE-02, FR-PR-01)
- `src/training/sessionPlan.ts`: khối cố định 2' tầng 1 → 4' tầng 2 → 3' tầng 3 → 4' tầng 4; có đồng hồ, tự chuyển bài, ghi `sessions`. Nhắc nghỉ sau 20 phút tập liên tục.
- Dashboard (Recharts): ngưỡng theo thời gian (theo âm sắc/vùng), % đúng theo quãng (tầng 2), tỉ lệ khớp tự đánh giá (tầng 4), chuỗi ngày tập.
- **Test:** unit cho bộ lập lịch, tính streak (có ranh giới ngày theo giờ địa phương), các hàm tổng hợp số liệu cho biểu đồ.

### M13 – PWA, offline & hoàn thiện (NFR-02, NFR-03)
- vite-plugin-pwa: manifest, icon, precache để chạy offline sau lần tải đầu (kiểm tra trên Chrome/Edge có cài app, và Zen/Firefox dùng service worker không cài).
- Rà phím tắt toàn app (↑ ↓ ← →, Space, 1–7), nút ≥ 48 px, layout dùng được một tay.
- Chạy lại coverage của `src/training` (≥ 80%), smoke e2e toàn luồng trên Chromium + Firefox.

## Ngoài MVP (không làm)
FR-AU-05, FR-AS-04, FR-DI-05/06, FR-IN-04/05, FR-ID-03..05, FR-PL-05..07, FR-PR-03, sample violin thật, just intonation cho các quãng khác ngoài quãng 5 drone, tự xếp bài theo điểm yếu.

## Kiểm tra end-to-end
- Mỗi milestone: `npm test` (unit), `npm run e2e` (Playwright Chromium + Firefox), `npm run dev` rồi tự dùng thử. Từ M3 trở đi thì thử với tai nghe có dây; từ M8 trở đi thì thử với đàn thật. Ghi nhận xét vào `docs/notes.md` trước khi làm milestone tiếp theo (theo mục 6.4 của spec).
- Điều kiện xong MVP: làm được bài đo ngưỡng ban đầu (sine + violin) và chạy trọn một buổi tập 15 phút gồm 4 tầng, không lỗi, kể cả khi offline.

## Bước ngay sau khi duyệt
Lưu nội dung plan này vào `docs/plan.md`. Chưa viết code; M0 bắt đầu khi bạn yêu cầu.
