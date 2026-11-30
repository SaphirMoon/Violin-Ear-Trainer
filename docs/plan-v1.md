# Plan v1 – Violin Ear Trainer

Bắt đầu 2026-11-30, sau tag `v0.1-mvp`. Ưu tiên góp ý từ lần dùng thử đầu tiên, sau đó các FR P1 trong `docs/requirements.md`. Quy trình: làm liên tục, mỗi mốc một nhánh, tự merge khi `npm run check` pass, báo cáo trong `docs/progress.md` (xem CLAUDE.md).

## Góp ý sau MVP (2026-11-30)

- Tự nghe: muốn nghe lại tiếng mình kéo và so với nốt đúng để cảm nhận chỗ sai.
- Tầng 1, 2: dễ hiểu, dùng được ngay.
- Tầng 3: chưa rõ vì sao nghe hợp âm trước; quen kiểu nghe một nốt mẫu rồi đoán.
- Non / Già khó nhớ; quen nghĩ theo cao (về phía thăng) / thấp (về phía giáng).

## Các mốc

| Mốc | Nội dung | FR |
| --- | --- | --- |
| V1 | Sửa theo góp ý: chú thích Non/Già; Tầng 3 thêm rải hợp âm và giải thích; Tự nghe ghi âm lượt kéo, nghe lại, nghe xen kẽ và nghe chồng với nốt đúng | FR-PL-06, góp ý |
| V2 | Chống đoán mò và đo lại: random âm lượng ±2 dB; nhắc đo lại sau 7 ngày kèm so sánh; mở khoá âm violin ở Tầng 1 khi ngưỡng sine < 25 cent | FR-AU-05, FR-AS-04, FR-DI-05 |
| V3 | Tầng 2 mở rộng: quãng 4, 3 trưởng, 3 thứ, 6; bài cộng hưởng dây buông; chế độ thanh trượt chỉnh nốt; tuỳ chọn just intonation | FR-IN-04, FR-IN-05, FR-AU-04 |
| V4 | Tầng 1 bài trượt cao độ (glide) | FR-DI-06 |
| V5 | Tầng 3 đầy đủ: nhận diện quãng; "nốt gì + có phô không"; lặp lại ngắt quãng theo bậc/quãng hay sai | FR-ID-03, FR-ID-04, FR-ID-05 |
| V6 | Bài gam: tách từng nốt, chấm sai số, heatmap nốt hay phô | FR-PL-05 |
| V7 | Buổi tập tự xếp theo tầng yếu nhất; phát hiện thiên lệch trả lời | FR-SE-01 (P1), FR-PR-03 |
| V8 | Mẫu violin thật, pitch-shift theo cent (cần nguồn mẫu: hỏi trước khi làm) | FR-AU-02 (P1) |

Mỗi mốc đều có unit test cho logic trong `src/training`, e2e cho luồng chính, và kiểm tra giao diện trên trình duyệt trước khi merge.
