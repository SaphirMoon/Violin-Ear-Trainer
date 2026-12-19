# Violin Ear Trainer – Requirements & Functional Spec

Phiên bản: 2026-11-29 · Trạng thái: đã chốt (PWA trước, native iOS/Android sau)

## 1. Bối cảnh & vấn đề

Vấn đề cốt lõi không phải là "không có khiếu" mà là **ngưỡng phân biệt cao độ (pitch JND) của bạn đang lớn**. Ngưỡng này luyện được bằng bài tập có phản hồi, đúng liều và độ khó tăng dần.

**Đơn vị đo: cent.** 100 cent = 1 nửa cung. Trên violin, lệch 1 mm trên dây A ở thế bấm 1 đã là khoảng 5–10 cent. Mức tham khảo (xấp xỉ, theo tài liệu tâm lý âm học):

| Mức | Ngưỡng phân biệt (cent) | Ý nghĩa với violin |
| --- | --- | --- |
| Người chưa luyện | ~20–50 | Chỉ nghe ra phô khi lệch rất rõ |
| Người học nhạc có luyện | ~8–15 | Nghe ra phô ở mức cô giáo hay sửa |
| Nhạc công chuyên nghiệp | ~2–5 | Chỉnh intonation theo ngữ cảnh hòa âm |

**Ba kỹ năng khác nhau, cần luyện riêng:**

1. **Phân biệt (discrimination):** hai âm có khác nhau không, âm nào cao hơn. Đây là nút thắt hiện tại của bạn.
2. **Nhận diện (identification):** âm này là nốt gì, quãng gì, bậc mấy trong giọng. Người lớn luyện cao độ tuyệt đối rất khó, nên app tập trung vào **cao độ tương đối** (so với âm chuẩn hoặc chủ âm).
3. **Tự giám sát khi chơi (self-monitoring):** nghe chính tiếng đàn của mình và biết mình đang non (flat) hay già (sharp). Đây là kỹ năng cuối cùng cần có, và nó chỉ hình thành khi tai được nối với tay qua phản hồi tức thời.

**Vì sao luyện được:** perceptual learning cho thấy ngưỡng phân biệt cao độ giảm rõ sau vài tuần luyện đều với phản hồi đúng/sai ngay lập tức. Điều kiện là độ khó luôn ở sát ngưỡng (khoảng 70–80% đúng). Bài quá dễ hoặc quá khó gần như không có tác dụng.

## 2. Giải pháp tổng thể

Giải pháp là một web app (PWA, dùng được trên điện thoại đặt trên giá nhạc). App đưa bạn qua **4 tầng luyện từ nghe thụ động đến tự nghe tiếng đàn của mình**. Mọi tầng đều dùng chép thích nghi (adaptive staircase) để giữ độ khó sát ngưỡng của bạn.

1. **Tầng 1 – Phân biệt cao độ (Pitch Discrimination).** App phát 2 âm liên tiếp, bạn chọn "âm 2 cao hơn hay thấp hơn". Độ lệch bắt đầu ~50 cent và tự thu nhỏ khi bạn trả lời đúng. Âm sắc đi từ sóng sine sang âm phức rồi sang mẫu violin thật.
2. **Tầng 2 – Nghe phô so với âm chuẩn (Intonation vs Reference).** App phát một âm nền (drone) và một nốt đè lên, có thể đúng hoặc lệch. Bạn trả lời **Non / Đúng / Già**. Tầng này dạy tai nhận ra **tiếng phách (beats)** và cảm giác "cộng hưởng" khi đúng, đúng cách người chơi violin kiểm tra intonation (unison, quãng 8, quãng 5, quãng 3, dây buông).
3. **Tầng 3 – Nhận diện nốt / quãng / bậc (Identification).** Cho chủ âm của giọng, bạn đoán bậc (do, re, mi…) hoặc quãng. Có biến thể "nốt này là nốt gì và có phô không" (kết hợp tầng 2 và 3).
4. **Tầng 4 – Tự nghe khi chơi (Play & Judge).** Bạn kéo một nốt hoặc một gam trên violin. App thu âm qua micro, **giấu kết quả**, bắt bạn tự đánh giá Non / Đúng / Già trước, rồi mới hiện số cent thật. App theo dõi độ khớp giữa cảm nhận của bạn và thực tế (calibration). Đây là tầng chuyển kỹ năng từ bài test sang tiếng đàn.

```
 [1. Phân biệt] → [2. Nghe phô] → [3. Nhận diện] → [4. Tự nghe khi chơi]
  Âm nào cao hơn?  Non/Đúng/Già    Nốt gì, bậc mấy?  Tự kéo, tự chấm,
  sine → violin    so với drone    trong giọng       rồi mới xem micro
        ↑               ↑                ↑                  ↑
 ┌────────────────────────────────────────────────────────────────┐
 │  Bài đo ngưỡng + độ khó thích nghi: giữ ~75% đúng ở mọi tầng   │
 └────────────────────────────────────────────────────────────────┘
```

Tầng 4 là đích đến; các tầng 1–3 là bài tập cô lập giúp tai đủ nhạy trước khi nghe chính tiếng đàn.

Bổ trợ cho cả 4 tầng:

- **Bài đo đầu vào và đo lại định kỳ** để biết ngưỡng thật của bạn (ví dụ hôm nay 28 cent, sau 6 tuần 12 cent).
- **Tuner thời gian thực với âm nền** để tập gam chậm hằng ngày.
- **Kế hoạch buổi tập 10–15 phút/ngày** tự xếp bài theo điểm yếu, vì luyện ngắn mỗi ngày hiệu quả hơn luyện dài một lần.
- **Hệ thống âm chuẩn tuỳ chọn:** A4 = 440/442 Hz; bình quân (equal temperament) mặc định, có tuỳ chọn just intonation cho bài quãng với drone.

## 3. Mục tiêu, phạm vi & chỉ số thành công

**Mục tiêu chính:** trong 8–12 tuần, giảm ngưỡng phân biệt xuống dưới 15 cent và tự nhận ra nốt mình kéo bị non/già từ 15 cent trở lên.

**Người dùng:** 1 người (chính bạn), người lớn học violin, tập ở nhà với laptop hoặc điện thoại, đeo tai nghe cho tầng 1–3 và dùng loa + micro cho tầng 4.

**Trong phạm vi (MVP + v1):** 4 tầng luyện, bài đo ngưỡng, tuner + drone, lịch sử và biểu đồ tiến bộ, lưu dữ liệu trên máy (local-first), chạy offline.

**Ngoài phạm vi:** tài khoản và đồng bộ cloud, nhiều người dùng, chấm điểm cả bài nhạc theo bản nhạc, luyện cao độ tuyệt đối, phân tích tiết tấu và âm sắc.

| Chỉ số | Cách đo | Mục tiêu 12 tuần |
| --- | --- | --- |
| Ngưỡng phân biệt (JND, cent) | Ngưỡng cuối bài đo chép thích nghi, âm violin | < 15 (tốt: < 10) |
| Độ chính xác Non/Đúng/Già với drone | % đúng ở lệch 15 cent | ≥ 80% |
| Độ khớp tự đánh giá (calibration) | % lần tự đánh giá trùng với micro ở tầng 4 | ≥ 70% |
| Intonation trung bình khi kéo gam | Trung bình \|độ lệch\| (cent) các nốt giữ | Giảm 40% so với tuần 1 |
| Độ đều đặn | Số ngày tập/tuần | ≥ 5 |

## 4. Functional Spec

Mỗi yêu cầu có mã FR để Claude Code tham chiếu khi lên plan và viết test. **P0** = MVP, **P1** = v1, **P2** = v2.

### 4.1 Audio engine & âm sắc (M-AUDIO)

- **FR-AU-01 (P0)** Phát âm với tần số bất kỳ, độ chính xác ≤ 0,5 cent, có envelope attack/release để không bị tiếng click.
- **FR-AU-02 (P0)** 3 loại âm sắc: sine, âm phức (complex tone, 6–8 hài bậc), violin. Violin MVP tổng hợp bằng sawtooth lọc + formant; P1 dùng mẫu thu thật, pitch-shift theo cent.
- **FR-AU-03 (P0)** Drone liên tục cho mọi nốt, có thể chồng 2 âm (ví dụ G+D).
- **FR-AU-04 (P0)** Cài đặt A4 (415–446 Hz, mặc định 440) và hệ thống âm (bình quân mặc định; just intonation P1).
- **FR-AU-05 (P1)** Random hóa nhẹ âm lượng (±2 dB) và cao độ gốc giữa các lượt, để người dùng không đoán theo độ to hoặc nhớ âm cũ.

*Acceptance:* đo bằng FFT offline, tần số phát ra lệch ≤ 0,5 cent so với yêu cầu; không nghe click khi bắt đầu/kết thúc.

### 4.2 Bài đo ngưỡng (M-ASSESS)

- **FR-AS-01 (P0)** Bài đo 2AFC: 2 âm, chọn âm nào cao hơn. Chép thích nghi 2-down/1-up (hội tụ ~70,7% đúng). Delta bắt đầu 50 cent; bước nhân/chia ×1,5 trước 4 lần đảo chiều đầu, sau đó ×1,2.
- **FR-AS-02 (P0)** Kết thúc sau 12 lần đảo chiều hoặc 80 lượt. Ngưỡng = trung bình hình học 8 lần đảo chiều cuối.
- **FR-AS-03 (P0)** Đo riêng theo âm sắc (sine / violin) và theo vùng (G3–D4, D4–A4, A4–E5, E5–B5).
- **FR-AS-04 (P1)** Gợi ý đo lại mỗi 7 ngày; hiện so sánh với lần trước.

*Acceptance (sửa 2026-11-29):* mô phỏng người dùng giả có ngưỡng thật 20 cent (1000 lần chạy, unit test):
- Không lệch tâm: trung bình hình học các kết quả nằm trong 18–22 cent.
- Hàm tâm lý dốc (Weibull β = 4): kết quả trong 15–27 cent ở ≥ 90% lần chạy.
- Hàm tâm lý thoải (β = 2, sát thực tế hơn): kết quả trong 15–27 cent ở ≥ 70% lần chạy.

*Lý do sửa:* mô phỏng 2000 lần cho thấy với ~42 lượt (12 lần đảo chiều), bài đo đạt tiêu chí cũ (≥ 90% trong 15–27) chỉ khi β ≥ 4; với β = 2 chỉ đạt khoảng 75%, kéo dài lên 20 lần đảo chiều cũng chỉ đạt 83%. Vì một lần đo có sai số khoảng ±25%, màn kết quả và dashboard khuyên đo 2 lần rồi lấy trung bình.

### 4.3 Tầng 1 – Phân biệt cao độ (M-DISCRIM)

- **FR-DI-01 (P0)** Chế độ "Cao hơn / Thấp hơn": 2 âm dài 600 ms, cách 400 ms. Nút hoặc phím mũi tên ↑/↓.
- **FR-DI-02 (P0)** Chế độ "Giống / Khác" (có lượt catch trùng nhau 20%).
- **FR-DI-03 (P0)** Phản hồi ngay: đúng/sai, độ lệch thật (cent), nút **Nghe lại** và **Nghe so sánh phóng đại** (phát lại với độ lệch ×3 rồi về ×1 để tai "bắt" được hướng).
- **FR-DI-04 (P0)** Độ khó thích nghi liên tục (như FR-AS-01, bước 3-down/1-up để giữ ~79% đúng khi luyện).
- **FR-DI-05 (P1)** Tiến trình âm sắc: mở khóa violin khi ngưỡng sine < 25 cent.
- **FR-DI-06 (P1)** Biến thể "trượt" (glide): 1 âm trượt nhẹ lên/xuống, đoán hướng. Mô phỏng việc chỉnh ngón trên dây.

### 4.4 Tầng 2 – Nghe phô so với drone (M-INTON)

- **FR-IN-01 (P0)** Drone + nốt đè (unison, quãng 8, quãng 5 đúng). Nốt đè lệch ngẫu nhiên trong {−Δ, 0, +Δ}; 1/3 số lượt là đúng.
- **FR-IN-02 (P0)** Trả lời 3 lựa chọn: **Non / Đúng / Già**. Δ thích nghi riêng cho từng quãng.
- **FR-IN-03 (P0)** Phản hồi kèm phát lại A/B: bản lệch rồi bản đúng, có chú thích "nghe tiếng phách ~x lần/giây".
- **FR-IN-04 (P1)** Thêm quãng 4, 3 trưởng, 3 thứ, 6; và bài "dây buông cộng hưởng" (G, D, A, E).
- **FR-IN-05 (P1)** Chế độ trượt: người dùng kéo thanh trượt để "chỉnh" nốt đè về đúng, chấm sai số cuối cùng (mô phỏng chỉnh ngón).

*Acceptance:* mỗi lượt ghi lại quãng, Δ, đáp án, trả lời, thời gian phản ứng.

### 4.5 Tầng 3 – Nhận diện nốt / quãng / bậc (M-IDENT)

- **FR-ID-01 (P0)** Phát cadence (I–IV–V–I) hoặc drone chủ âm để xác lập giọng, rồi phát 1 nốt; người dùng chọn bậc (1–7) và tên nốt hiển thị tương ứng.
- **FR-ID-02 (P0)** Bộ giọng mặc định theo giáo trình violin: G, D, A trưởng trước; C, F, B♭, giọng thứ sau.
- **FR-ID-03 (P1)** Nhận diện quãng (giai điệu lên/xuống, hòa âm).
- **FR-ID-04 (P1)** Chế độ kết hợp "Nốt gì + có phô không": nốt có thể lệch ±Δ; chấm 2 phần.
- **FR-ID-05 (P1)** Lặp lại ngắt quãng (spaced repetition): bậc/quãng hay sai xuất hiện nhiều hơn.

### 4.6 Tầng 4 – Play & Judge với micro (M-PLAY)

- **FR-PL-01 (P0)** Thu micro, nhận diện cao độ thời gian thực (thuật toán McLeod/MPM hoặc YIN), dải G3–E7, độ chính xác ≤ ±3 cent trên nốt giữ ổn định.
- **FR-PL-02 (P0)** Phát hiện nốt được giữ: bỏ 150 ms đầu (attack), lấy trung vị cao độ phần ổn định; phân biệt phô thật với rung ngón (vibrato) bằng cách lấy tâm dao động.
- **FR-PL-03 (P0)** Luồng "Tự đánh giá trước": app chọn nốt mục tiêu (có thể kèm drone), người dùng kéo, bấm Non/Đúng/Già, sau đó app hiện số cent thật và đánh dấu khớp hay không. Ngưỡng "Đúng" cài đặt được (mặc định ±10 cent).
- **FR-PL-04 (P0)** Tuner + drone tự do: kim cent, lịch sử 10 giây dạng đường, màu xanh/vàng/đỏ theo ±5/±15/>15 cent.
- **FR-PL-05 (P1)** Bài gam: chọn giọng + số quãng 8, app tự tách từng nốt và chấm sai số từng nốt; heatmap nốt hay phô (ví dụ ngón 3 trên dây E hay non).
- **FR-PL-06 (P1)** Ghi âm và phát lại đoạn mình kéo chồng với bản đúng cao độ để nghe so sánh.
- **FR-PL-07 (P2)** Che màn hình tuner ("eyes-off") để ép dùng tai; chỉ hiện kết quả sau mỗi câu.

*Acceptance:* với file test violin thu sẵn (có nhãn cent), sai số trung vị ≤ 3 cent; độ trễ hiển thị tuner ≤ 100 ms.

### 4.7 Buổi tập, tiến bộ & cài đặt (M-SESSION, M-PROGRESS)

- **FR-SE-01 (P0)** "Buổi tập hôm nay" 10–15 phút: khởi động 2 phút tầng 1, 4 phút tầng 2, 3 phút tầng 3, 4 phút tầng 4. Tỷ lệ tự dịch về tầng yếu nhất (P1).
- **FR-SE-02 (P0)** Nhắc nghỉ sau 20 phút liên tục (tai mệt làm kết quả đo sai).
- **FR-PR-01 (P0)** Dashboard: ngưỡng theo thời gian (biểu đồ đường), % đúng theo quãng, độ khớp tự đánh giá, chuỗi ngày tập.
- **FR-PR-02 (P0)** Lưu mọi lượt (trial) cục bộ; xuất/nhập JSON để sao lưu.
- **FR-PR-03 (P1)** Phát hiện thiên lệch (bias): ví dụ hay trả lời "Già" khi thực ra đúng.
- **FR-ST-01 (P0)** Cài đặt: A4, hệ thống âm, ngôn ngữ tên nốt (C D E / Đô Rê Mi), ngưỡng "Đúng", hiệu chỉnh độ trễ tai nghe Bluetooth.

### 4.8 Chạy gam – gam và rải hợp âm 2 quãng 8 (M-SCALE)

Mục thực hành riêng (vừa nghe vừa kéo), không thuộc buổi tập hằng ngày và không thay bài gam FR-PL-05 trong Tự nghe. Thêm từ 2026-12-08.

- **FR-SC-01 (P1)** Danh mục theo giọng, khai báo bằng dữ liệu (thêm giọng mới chỉ cần thêm dữ liệu). Có Sol (G3), La (A3), Si (B3), Đô (C4) và Rê (D4); Si, Đô, Rê thêm 2026-12-19. Mỗi chủ âm có: gam trưởng; gam thứ tự nhiên, thứ hoà âm (nâng bậc 7), thứ giai điệu (đi lên nâng bậc 6 và 7, đi xuống trở về thứ tự nhiên); rải hợp âm chủ trưởng, rải hợp âm chủ thứ, rải hợp âm 7 giảm từ chủ âm. Tất cả 2 quãng 8, đi lên rồi đi xuống, nốt cao nhất chỉ kéo một lần. Sol, La, Si kéo được ở thế 1 (G3–B5). Đô và Rê lên tới C6/D6 nên đoạn cao cần đổi lên thế 3; app ghi chú điều này dưới ô chọn giọng. Mỗi bài có thể đổi cách viết chữ nốt mà không đổi cao độ: hợp âm 7 giảm từ Si viết B–D–F–G♯. Rải hợp âm 7 át cần đổi thế nên chưa làm.
- **FR-SC-02 (P1)** Viết nốt và hoá biểu đúng: Sol trưởng 1♯ (F♯), Sol thứ 2♭ (B♭ E♭), La trưởng 3♯ (F♯ C♯ G♯), La thứ không dấu, Si trưởng 5♯, Si thứ 2♯, Đô trưởng không dấu, Đô thứ 3♭, Rê trưởng 2♯, Rê thứ 1♭. Nốt biến âm của thứ hoà âm / giai điệu ghi bằng dấu hoá bất thường (F♯ trong Sol thứ, G♯ trong La thứ); thứ giai điệu đi xuống ghi dấu bình (♮). Dấu hoá bất thường có hiệu lực đến hết ô nhịp. Hoá biểu của mỗi bài là một trường dữ liệu riêng (mặc định theo giọng của bài: rải hợp âm chủ thứ dùng hoá biểu giọng thứ) để đổi được mà không sửa code.
- **FR-SC-03 (P1)** Bản nhạc vẽ bằng SVG tự viết: khoá Sol, hoá biểu, số chỉ nhịp, nốt đen (hoặc móc đơn nối cặp khi 2 nốt/phách), dòng kẻ phụ, vạch nhịp; điện thoại chia 2 dòng (lên / xuống). Khi phát mẫu hoặc kéo cùng, tô sáng nốt đang phát. Sau mỗi lượt, tô màu từng nốt: đúng / non / già / sai nốt / bỏ sót. Theo chế độ tối và sáng.
- **FR-SC-04 (P1)** "Nghe mẫu": phát cả bài bằng âm violin theo tempo đã chọn, tô sáng nốt đang phát.
- **FR-SC-05 (P1)** "Kéo cùng": đếm vào 1 ô nhịp có tiếng gõ nhịp (phách đầu nhấn), rồi phát bài mẫu (kèm gõ nhịp nếu bật) và đồng thời thu micro, chấm từng nốt theo khung thời gian của nhịp. Dùng tai nghe; trước lượt đầu, app phát một âm thử để kiểm tra micro có nghe lọt không, nếu lọt thì báo và chuyển sang "Chỉ nhịp" (gõ nhịp, không phát bài mẫu).
- **FR-SC-06 (P1)** "Tự kéo": không có bài mẫu, gõ nhịp tuỳ chọn; app tự tách nốt (như FR-PL-05) và chấm khi bấm Xong.
- **FR-SC-07 (P1)** Tempo 30–160 BPM, mặc định 60, nút −/+ và thanh trượt; 1 hoặc 2 nốt/phách; gam nhịp 4/4, rải hợp âm 3 nốt nhịp 3/4, rải 7 giảm nhịp 4/4. Mỗi nốt dài ít nhất 0,25 s. Nhớ lựa chọn cuối.
- **FR-SC-08 (P1)** Chấm điểm: cent so với bình quân theo A4 trong Cài đặt; lệch quá ngưỡng "Đúng" (mặc định ±10) là phô (non ♭ / già ♯); lệch hơn 50 cent và gần nửa cung khác là "sai nốt" kèm tên nốt đã kéo; quá ít cao độ trong khung nốt là "bỏ sót". Tổng kết: số nốt đúng / phô / sai / bỏ sót, độ lệch trung bình, các nốt lệch nhất, so với lượt trước cùng bài.
- **FR-SC-09 (P1)** Lưu mỗi lượt Kéo cùng và Tự kéo (giọng, bài, chế độ, BPM, nốt/phách, từng nốt) vào bảng riêng, có trong file sao lưu. Lịch sử các lượt gần nhất theo bài.
- **FR-SC-10 (P1)** Mục điều hướng riêng "Chạy gam" (nhóm Công cụ / thực hành), không thêm vào buổi tập hằng ngày.
- **FR-SC-11 (P1)** Nghe lại lượt vừa kéo (Tự kéo và Kéo cùng): nghe cả lượt, bản nhạc tô sáng nốt đang nghe, tuỳ chọn chồng các nốt đúng lên để nghe tiếng phách ở nốt phô; bấm một nốt trên bản nhạc (hoặc trong "Các nốt lệch nhất") để nghe riêng nốt đó: tiếng mình kéo, nốt đúng, xen kẽ hoặc chồng hai âm. Như ghi âm ở Tự nghe, bản ghi chỉ giữ cho lượt hiện tại, không lưu vào máy và không vào file sao lưu.
- **FR-SC-12 (P1)** "Bài riêng" (thêm 2026-12-12): người tập tự gõ một bài (ví dụ bài trong sách tập ở thế 3) và tập như một bài chạy gam: bản nhạc, Nghe mẫu, Kéo cùng, Tự kéo, chấm từng nốt, nghe lại lượt vừa kéo, lịch sử lượt. Mỗi bài có tên, hoá biểu, nhịp 2/4, 3/4 hoặc 4/4, và chuỗi nốt dạng chữ: tên nốt (C D E… hoặc Đô Rê Mi…, có # / b) kèm số quãng 8, trường độ sau dấu hai chấm (:1 :2 :2. :4 :4. :8; mặc định nốt đen), dấu lặng "-", vạch nhịp "|" tuỳ chọn. Nốt gõ vào là cao độ thật; hoá biểu chỉ đổi cách viết. App báo lỗi ngay khi gõ (nốt không đọc được, trường độ không hỗ trợ, ngoài tầm G3–E7, nốt vượt qua vạch nhịp, ô nhịp chưa đủ phách trước "|") và vẽ bản nhạc xem trước. Bài lưu trong máy (bảng riêng, có trong file sao lưu), nhớ tempo riêng từng bài; xoá bài thì xoá luôn các lượt của bài. Chưa hỗ trợ: dấu nối, chùm ba, nốt móc kép, nhịp lấy đà.
- **FR-SC-13 (P1)** Nhập file MusicXML vào "Bài riêng" (thêm 2026-12-13): nhận `.musicxml`, `.xml` và `.mxl` (nén). App lấy bè có tên violin (nếu không có thì bè đầu), một giọng, rồi đổi thành chuỗi nốt dạng FR-SC-12, kèm tên bài, hoá biểu và nhịp. Kết quả mở trong ô sửa bài để người tập so bản nhạc xem trước với bản gốc rồi mới lưu. Những gì định dạng bài chưa chứa được thì app làm gọn và báo rõ: các bè khác và giọng khác bị bỏ; bấm kép chỉ giữ nốt cao nhất; nốt láy bị bỏ; dấu nối được gộp nếu viết được thành một nốt, không thì tách hai nốt; ô lấy đà được thêm dấu lặng phía trước; nhịp 6/8 và 2/2 viết lại thành 3/4 và 4/4; nhịp khác (5/4, 12/8…) thì báo không hỗ trợ; dấu nhắc lại bị bỏ qua. Trường độ chưa hỗ trợ (móc kép, chùm ba) vẫn giữ trong ô nốt để app chỉ ra chỗ cần sửa. Không cần thư viện ngoài: app tự đọc XML và giải nén bằng DecompressionStream của trình duyệt.
- **FR-SC-14 (P1)** Nghe thử trong ô sửa bài (thêm 2026-12-13): dưới bản nhạc xem trước có tempo (BPM, nút −/+ và thanh trượt, gõ nhịp tuỳ chọn) và nút "Nghe thử" phát cả bài bằng âm violin, tô sáng nốt đang phát, để nghe bài trước khi lưu và so với bản gốc. Tempo chọn ở đây được lưu cùng bài. File MusicXML có ghi tempo (`<sound tempo>` hoặc dấu metronome) thì dùng tempo đó.
- **FR-SC-15 (P1)** Dấu nối trong bài (thêm 2026-12-13): "~" sau một nốt nối sang nốt ngay sau cùng cao độ (ví dụ `E4:2~ | E4:8`). Bản nhạc vẽ cả hai đầu nốt và dây nối (kể cả khi nối qua dòng). Hai nốt được phát và chấm như một nốt dài: một nốt trong lượt kéo, cùng màu, cùng tô sáng. Khi nhập MusicXML, dấu nối qua vạch nhịp được giữ bằng "~", và trường độ không có tên riêng (như trắng hai chấm) được viết thành các nốt nối nhau hoặc nhiều dấu lặng. Giọng khác chỉ có dấu lặng (hay gặp ở file xuất tự động) không còn bị báo là nhiều giọng.

### 4.9 Nghe bản nhạc (M-LISTEN)

Mục công cụ để nghe trọn một bản nhạc từ file MusicXML, kể cả bản piano hai tay và bản có nhiều bè. Thêm từ 2026-12-13. Mục này không chấm điểm và không thuộc buổi tập.

- **FR-LS-01 (P1)** Đọc cả bản nhạc MusicXML (`.musicxml`, `.xml`, `.mxl`): mọi bè và mọi khuông (piano tách tay phải / tay trái), hợp âm, nhiều giọng, dấu nối, nhạc cụ dịch giọng (phát theo cao độ thật), dấu nhắc lại với khung 1 và khung 2, các chỗ đổi tempo, sắc thái (pp…ff) làm âm to nhỏ. Bỏ qua nốt láy. Chưa hỗ trợ D.C., D.S. và Coda.
- **FR-LS-02 (P1)** Phát bằng tiếng piano tổng hợp ngay trong trình duyệt (không tải mẫu âm). Bè có tên violin phát bằng tiếng violin của app. Âm được xếp lịch trước một đoạn ngắn để bài dài không tạo hết âm cùng lúc. Âm thanh vẫn chạy khi chuyển tab.
- **FR-LS-03 (P1)** Bản nhạc được lưu trong máy (bảng riêng, có trong file sao lưu) để nghe lại; chọn từ danh sách, xoá có hỏi lại. Mỗi bản nhớ tempo đã chọn và các bè đang tắt.
- **FR-LS-04 (P1)** Màn nghe:
  - bật/tắt từng bè (từng tay);
  - tempo BPM từ 25 % đến 200 % tempo gốc, các chỗ đổi tempo trong bài đổi theo cùng tỉ lệ, có nút "Về tempo gốc";
  - Phát / Tạm dừng / Về đầu, kèm "Ô nhịp x · thời gian";
  - piano roll cuộn theo nhạc (mỗi nốt một thanh, màu theo bè, số ô nhịp); bấm vào để nghe từ chỗ đó;
  - thanh "Đến ô nhịp".
  
  Chưa vẽ bản nhạc hai khuông.

*Acceptance:* unit test danh sách nốt + cách viết của 14 bài (G/A × 7) và hoá biểu (G = 1♯, Gm = 2♭, A = 3♯, Am = 0); mọi nốt trong G3–B5; chấm theo khung: chuỗi cao độ lệch +20 cent → mọi nốt "già" ~20, trễ 150 ms đã bù vẫn đúng, kéo F thay F♯ → "sai nốt F"; e2e: hoá biểu Sol thứ hiện 2 dấu giáng, Nghe mẫu tô sáng tiến dần, Kéo cùng với micro giả chấm ra cent.

## 5. Phi chức năng, kiến trúc & data model

Kiến trúc đề xuất là **web app local-first, không backend**. Toàn bộ xử lý âm thanh chạy trong trình duyệt, dữ liệu nằm trong IndexedDB.

**Yêu cầu phi chức năng**

- **NFR-01** Độ chính xác tần số phát ≤ 0,5 cent; pitch detection ≤ ±3 cent (nốt giữ), độ trễ tuner ≤ 100 ms.
- **NFR-02** Chạy trên Chrome/Edge/Safari mới, desktop và mobile; cài được như PWA, dùng offline sau lần tải đầu.
- **NFR-03** Giao diện dùng một tay hoặc phím tắt (↑ ↓ ← →, Space = nghe lại) vì tay kia cầm đàn; nút to ≥ 48 px.
- **NFR-04** Không gửi âm thanh hay dữ liệu ra ngoài máy.
- **NFR-05** Có cảnh báo dùng tai nghe có dây cho tầng 1–3 (Bluetooth trễ và có thể làm méo âm).
- **NFR-06** Logic bài tập (staircase, chấm điểm, chọn lượt) tách khỏi UI và audio, có unit test ≥ 80% coverage.

**Tech stack gợi ý**

| Lớp | Lựa chọn | Ghi chú |
| --- | --- | --- |
| Khung app | React + TypeScript + Vite | PWA qua vite-plugin-pwa |
| UI | Tailwind CSS | Đơn giản, dễ làm mobile |
| Phát âm | Web Audio API (OscillatorNode, PeriodicWave, AudioBufferSourceNode) | Sample violin phát bằng `detune` theo cent |
| Thu & phân tích | getUserMedia + AudioWorklet | Tắt echoCancellation, noiseSuppression, autoGainControl |
| Pitch detection | `pitchy` (McLeod MPM); cân nhắc pYIN nếu cần | CREPE/ML chỉ ở P2 nếu MPM không đủ |
| State | Zustand | |
| Lưu trữ | IndexedDB qua Dexie | Xuất/nhập JSON |
| Biểu đồ | Recharts hoặc uPlot | uPlot cho tuner thời gian thực |
| Test | Vitest + Playwright | Test DSP bằng file WAV có nhãn |

**Cấu trúc thư mục gợi ý:** `src/audio/` (synth, sampler, drone, detector), `src/training/` (staircase, exercise generators, scoring, scheduler, thuần TS không phụ thuộc DOM), `src/features/<module>/` (UI từng tầng), `src/db/`, `src/theory/` (nốt, quãng, giọng, chuyển Hz ↔ cent).

**Data model (IndexedDB)**

| Bảng | Trường chính |
| --- | --- |
| `settings` | a4Hz, temperament, noteNaming, inTuneToleranceCents, outputLatencyMs |
| `sessions` | id, startedAt, endedAt, plan (danh sách bài), notes |
| `trials` | id, sessionId, module, exerciseType, timbre, referenceHz, targetHz, deviationCents, interval/degree, correctAnswer, userAnswer, isCorrect, reactionMs, staircaseLevel, createdAt |
| `assessments` | id, timbre, register, thresholdCents, reversals[], trialCount, createdAt |
| `playTakes` | id, targetNote, measuredCentsMedian, pitchTrace[], selfJudgement, actualJudgement, matched, audioBlob? (P1) |
| `skillState` | key (module+biến thể), currentDeltaCents, ease, nextDueAt (cho spaced repetition) |

**Công thức cốt lõi:** cents = 1200 × log2(f / f_ref); f = f_ref × 2^(cents/1200).

**Lưu tiến độ khi không có backend (đã chốt: PWA trước, native sau)**

Mọi dữ liệu nằm trong IndexedDB của trình duyệt trên từng thiết bị. Dữ liệu vẫn còn sau khi tắt máy hay đóng tab, nhưng không tự đồng bộ giữa điện thoại và laptop, và có thể mất nếu xóa dữ liệu trình duyệt.

- **FR-ST-02 (P0)** Gọi `navigator.storage.persist()` lần đầu mở app để trình duyệt không tự dọn dữ liệu; hiện trạng thái "đã bảo vệ / chưa bảo vệ" trong Cài đặt.
- **FR-ST-03 (P0)** Hướng dẫn "Thêm vào Màn hình chính" trên iOS. Safari có thể xóa dữ liệu của trang web không được mở trong ~7 ngày; web app đã cài lên màn hình chính không bị áp quy tắc này.
- **FR-ST-04 (P0)** Xuất toàn bộ dữ liệu ra 1 file JSON và nhập lại (merge theo id, không ghi đè trùng). Nhắc sao lưu mỗi 7 ngày; trên mobile dùng Web Share để lưu file vào Files/Drive.
- **FR-ST-05 (P0)** Mọi bản ghi có `id` dạng UUID, `createdAt`, `updatedAt` và `schemaVersion`, để sau này đẩy lên backend hoặc chuyển sang app native mà không phải đổi cấu trúc.
- **FR-ST-06 (P2)** Đồng bộ cloud tùy chọn (ví dụ Supabase), chỉ làm khi thật sự cần dùng nhiều thiết bị.
- **FR-ST-07 (P1)** Chọn micro thu âm trong Cài đặt (và ở Tuner), có nút thử với thanh mức âm và nốt nghe được. Lựa chọn chỉ lưu trên trình duyệt đang dùng (mã thiết bị chỉ có nghĩa trên máy đó), không vào file sao lưu; nhớ cả tên micro để nhận lại khi trình duyệt đổi mã. Micro đã chọn không mở được (rút ra, đổi máy) thì dùng micro mặc định và báo rõ, không chặn bài tập. Mọi chỗ mở micro (Tuner, tầng 4, Chạy gam) đều dùng lựa chọn này.

## 6. Roadmap, rủi ro & bàn giao cho Claude Code

Làm theo 3 giai đoạn, mỗi giai đoạn dùng thật 1–2 tuần rồi mới làm tiếp, vì dữ liệu tập của bạn sẽ chỉ ra cần ưu tiên gì.

| Giai đoạn | Nội dung | Điều kiện xong |
| --- | --- | --- |
| **MVP (P0)** | Audio engine, bài đo ngưỡng, tầng 1, tầng 2 (unison/8/5), tuner + drone, Play & Judge nốt đơn, lưu trials, dashboard cơ bản, lưu trữ bền vững + xuất/nhập JSON | Đo được ngưỡng ban đầu; tập được 15 phút/ngày trên điện thoại |
| **v1 (P1)** | Sample violin thật, tầng 3 đầy đủ, quãng mở rộng, just intonation, bài gam + heatmap, spaced repetition, buổi tập tự xếp | Ngưỡng giảm rõ so với tuần 1 |
| **v2 (P2)** | Eyes-off mode, bài hòa âm 2 dây (double stops), ML pitch detection nếu cần, đồng bộ thiết bị | Theo nhu cầu thực tế |

**Rủi ro và cách xử lý**

- **Pitch detection sai trên violin** (hài bậc mạnh, nhảy quãng 8, vibrato): lấy trung vị phần ổn định, giới hạn dải tìm theo nốt mục tiêu, test bằng bộ WAV tự thu.
- **Micro điện thoại bị xử lý tín hiệu**: tắt các constraint xử lý trong getUserMedia; kiểm tra trên iOS Safari sớm.
- **Loa phát drone lọt vào micro**: khi đo, lọc theo nốt mục tiêu và bỏ qua tần số drone; khuyến nghị drone qua tai nghe 1 bên.
- **Đoán mò theo mẹo** (độ to, nhớ âm trước): random hóa âm lượng và cao độ gốc (FR-AU-05).
- **Chán và bỏ tập**: buổi ngắn, chuỗi ngày, biểu đồ tiến bộ thấy được sau 1 tuần.

**Câu hỏi mở**

- [ ] Thầy/cô của bạn chuẩn A4 = 440 hay 442 Hz?
- [ ] Bạn đang học giáo trình nào (Suzuki, Wohlfahrt…) và đã lên thế bấm nào? Quyết định giọng và dải nốt mặc định.
- [ ] Tập chủ yếu trên điện thoại (iOS hay Android) hay laptop?
- [ ] Có muốn tự thu mẫu violin của mình cho bộ âm sắc và bộ test không?

**Hướng dẫn bàn giao cho Claude Code**

1. File này nằm ở `docs/requirements.md` trong thư mục dự án.
2. Prompt gợi ý: "Đọc docs/requirements.md. Lên plan triển khai MVP (chỉ các FR P0), chia thành milestone nhỏ, mỗi milestone chạy và test được. Bắt đầu từ `src/theory` và `src/training/staircase` kèm unit test, sau đó audio engine, rồi UI từng tầng."
3. Thứ tự xây đề xuất: theory + staircase → synth/drone → bài đo ngưỡng → tầng 1 → tầng 2 → pitch detector + tuner → Play & Judge → lưu trữ/xuất nhập → dashboard → PWA.
4. Sau mỗi milestone, tự dùng thử trên đàn thật và ghi lại nhận xét trước khi làm tiếp.
