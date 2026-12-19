# Tiến độ MVP

Báo cáo của từng milestone: đã làm gì (kèm FR-ID), cách tự thử, còn thiếu gì hoặc rủi ro. Mới nhất ở trên cùng.

## Chạy gam: thêm giọng Si, Đô, Rê (nhánh `feat/scales-bcd`)

**Đã làm** (FR-SC-01, FR-SC-02 cập nhật)
- Thêm 21 bài (7 bài cho mỗi giọng): Si từ B3, Đô từ C4, Rê từ D4, mỗi giọng có gam trưởng, ba loại gam thứ và ba loại rải hợp âm, đều 2 quãng 8. Hoá biểu: Si trưởng 5♯, Si thứ 2♯, Đô trưởng không dấu, Đô thứ 3♭, Rê trưởng 2♯, Rê thứ 1♭.
- Si vẫn nằm trọn trong thế 1 (B3–B5). Đô và Rê lên tới C6 và D6 nên cần đổi lên thế 3 ở đoạn cao. Khi chọn hai giọng này, dưới ô "Giọng" có ghi chú điều đó. Mình đã sửa câu "tất cả ở thế 1" trong FR-SC-01 cho đúng.
- Danh mục cho phép đổi cách viết chữ nốt của từng bài. Hợp âm 7 giảm từ Si viết B–D–F–G♯ thay vì B–D–E♯–G♯.
- Test kiểm tra từng nốt của cả 35 bài. Test e2e kiểm tra hoá biểu và ghi chú đổi thế.

**Cách thử**: **Chạy gam** → chọn **Si**, **Đô** hoặc **Rê** → xem bản nhạc, **Nghe mẫu**, **Tự kéo**.

**Còn thiếu / rủi ro**: chưa ghi số ngón hay chỗ đổi thế trên bản nhạc. Với Đô và Rê, bạn tự chọn chỗ lên thế 3.

## Nghe bản nhạc: piano hai tay và nhiều bè (nhánh `feat/score-listen`)

**Đã làm** (FR-LS-01…04, mục mới 4.9 trong `docs/requirements.md`)
- Mục mới **Nghe bản nhạc** trong nhóm Công cụ. Mở file `.musicxml`, `.xml` hoặc `.mxl`. App đọc **mọi bè và mọi khuông**: piano tách tay phải / tay trái, hợp âm, nhiều giọng, dấu nối, dấu nhắc lại kèm khung 1 và khung 2, các chỗ đổi tempo, sắc thái pp…ff và nhạc cụ dịch giọng. Phần đọc nằm ở `src/import/score.ts` và dùng lại bộ đọc XML và `.mxl` đã có.
- Âm thanh:
  - tiếng piano được tổng hợp trong `src/audio/piano.ts`, không tải mẫu âm: phổ như dây bị búa gõ, hai dao động lệch nhau một chút, bộ lọc tối dần, tiếng ngân dài hơn ở âm trầm, nhả phím thì tắt;
  - bè có tên violin phát bằng tiếng violin của app;
  - nốt được xếp lịch trước 0,4 s (2,5 s khi tab bị ẩn), có bộ nén để hợp âm dày không bị rè;
  - nhạc vẫn chạy và tự dừng ở cuối bài kể cả khi chuyển tab.
- Màn nghe:
  - ô tick bật/tắt từng bè;
  - tempo theo BPM (25–200 % tempo gốc, đổi khi đang phát thì phát tiếp ở tempo mới);
  - Phát / Tạm dừng / Về đầu, kèm "Ô nhịp x (k/n) · 0:42 / 3:10";
  - **piano roll** cuộn theo nhạc, màu theo bè; bấm vào để nghe từ chỗ đó;
  - thanh "Đến ô nhịp".
- Bản nhạc lưu trong bảng `scores` (Dexie v5) và có trong file sao lưu. Mỗi bản nhớ tempo và các bè đang tắt.

**Cách thử**
- `npm run dev` → **Nghe bản nhạc** → **Mở file MusicXML**, chọn một bản piano (hoặc `e2e/fixtures/piano.musicxml`). Bấm **Phát**.
- Tắt **tay trái** để nghe riêng giai điệu, hạ tempo, bấm vào piano roll để nghe lại một đoạn.

**Còn thiếu / rủi ro**
- Chưa vẽ bản nhạc hai khuông. Việc khắc nhạc piano (hợp âm, khoá Fa, nhiều giọng) là phần lớn, nên hiện chỉ có piano roll.
- Tiếng piano là tiếng tổng hợp, nghe giống piano điện hơn đàn thật. Chưa có pedal (bỏ qua `<pedal>`).
- Chưa hỗ trợ D.C., D.S., Coda, nốt láy, luyến láy và chồng âm theo kiểu ngón.
- Chưa thử với file piano lớn từ MuseScore. Bài vài nghìn nốt đọc nhanh (bài violin 83 ô nhịp đọc trong khoảng 7 ms), nhưng chưa đo trên điện thoại.

## Bài riêng: dấu nối và sửa lỗi nhập MusicXML (nhánh `feat/piece-ties`)

**Lỗi**: file `Nhac_hay_violin.musicxml` (chép tự động bằng music21) báo hơn 20 lỗi. Có hai nguyên nhân:
- Ô nhịp 27 có một dấu lặng trắng hai chấm (3,5 phách). App chưa viết được trường độ này. Bộ đọc còn ngừng đếm phách sau chỗ đó, nên mọi ô nhịp phía sau đều bị báo sai.
- Bài có 18 dấu nối, phần lớn nối qua vạch nhịp. Trước đây mỗi dấu nối bị tách thành hai nốt, nên khi Tự kéo một nốt dài, nốt sau bị tính là bỏ sót.

**Đã làm** (FR-SC-15)
- Dấu nối `~` trong định dạng bài, ví dụ `E4:2~ | E4:8`. Bản nhạc vẽ cả hai đầu nốt và dây nối, kể cả khi nối qua dòng. Hai đầu nốt là **một** nốt khi phát, chấm, tô màu và nghe lại.
- Khi nhập MusicXML:
  - dấu nối qua vạch nhịp được giữ bằng `~`;
  - trường độ không có tên riêng (trắng hai chấm, đen + móc đơn…) được viết thành các nốt nối nhau, hoặc nhiều dấu lặng nếu là dấu lặng;
  - giọng khác chỉ có dấu lặng không còn bị báo là nhiều giọng;
  - sửa lỗi mất dòng cuối khi các ô cuối không có nốt.
- Bộ đọc bài vẫn đếm đúng phách khi gặp trường độ chưa hỗ trợ (kể cả hai chấm) hoặc nốt vượt vạch nhịp, nên chỉ báo đúng chỗ sai.
- Kết quả với file trên: không còn lỗi, 83 ô nhịp, 357 nốt, tempo 117, hoá biểu 4♯ (Đô♯ thứ).

**Cách thử**: **Bài riêng** → **Nhập MusicXML** → chọn lại `Nhac_hay_violin.musicxml`. Bản xem trước sẽ có dây nối. Bấm **Nghe thử** rồi **Lưu bài**.

**Còn thiếu / rủi ro**: file trên được chép tự động từ audio (ghi "bản nháp" trong file), nên nốt và nhịp có thể khác bản thật. Trường độ ngắn hơn móc đơn vẫn chưa hỗ trợ.

## Bài riêng: nghe thử bài trước khi lưu (nhánh `feat/piece-listen`)

**Đã làm** (FR-SC-14)
- Trong khung Thêm bài / Sửa bài, dưới bản nhạc xem trước có **Tempo** (−/+, thanh trượt, gõ nhịp) và nút **Nghe thử**. Nút này phát cả bài bằng âm violin, tô sáng nốt đang phát và hiện "Nốt x/n". Bấm **Dừng** để ngừng. Khi sửa nốt hoặc đổi nhịp, app tự dừng.
- Tempo chọn ở đây được lưu cùng bài. Mở bài ra tập sẽ thấy đúng tempo đó.
- File MusicXML có ghi tempo thì app dùng tempo đó, kể cả dấu metronome theo nốt trắng, nốt đen chấm hay móc đơn.
- Sau khi lưu, ở màn tập vẫn có **Nghe mẫu** với tempo riêng như trước.

**Cách thử**: **Bài riêng** → **Nhập MusicXML** (hoặc gõ nốt) → kéo tempo → **Nghe thử**. Lưu bài, rồi kiểm tra tempo ở màn tập.

**Còn thiếu / rủi ro**: chưa có chế độ lặp lại một đoạn khi nghe thử.

## Bài riêng: nhập file MusicXML (nhánh `feat/musicxml-import`)

**Đã làm** (FR-SC-13, mới thêm vào `docs/requirements.md`)
- Nút **Nhập MusicXML** ở Bài riêng, và **Nhập file MusicXML** trong khung Thêm bài. Nhận `.musicxml`, `.xml` và `.mxl`. Đây là các file xuất từ MuseScore, Finale, Sibelius, Dorico, hoặc tải từ các trang chia sẻ bản nhạc.
- App lấy tên bài, hoá biểu, nhịp và nốt của bè violin (không có thì lấy bè đầu, giọng đầu), rồi đổi sang chuỗi nốt của Bài riêng, mỗi dòng 4 ô nhịp. Kết quả mở trong ô sửa bài, chưa lưu, để bạn so bản nhạc xem trước với bản gốc rồi bấm **Lưu bài**.
- Những gì chưa giữ được thì app làm gọn và liệt kê ngay trên khung:
  - bè và giọng khác bị bỏ;
  - bấm kép chỉ giữ nốt cao nhất;
  - nốt láy bị bỏ;
  - dấu nối được gộp nếu viết được thành một nốt, không thì tách thành hai nốt;
  - ô lấy đà được thêm dấu lặng phía trước;
  - 6/8 viết thành 3/4, 2/2 viết thành 4/4;
  - dấu nhắc lại bị bỏ qua.
  
  Móc kép và chùm ba vẫn để nguyên (ví dụ `B4:16`) để ô nốt báo đúng chỗ cần sửa. Ô nhịp sau chỗ lỗi không còn bị báo lỗi lan theo.
- Không thêm thư viện: `src/import/xml.ts` là bộ đọc XML nhỏ, `src/import/zip.ts` đọc file `.mxl` bằng `DecompressionStream` có sẵn trong trình duyệt.

**Cách thử**
- `npm run dev` → **Bài riêng** → **Nhập MusicXML**, chọn một file MusicXML của bài đang tập. Có thể dùng `e2e/fixtures/study.musicxml`.
- Đọc danh sách cảnh báo màu vàng, so bản nhạc xem trước với bản gốc, sửa trong ô Nốt nếu cần rồi bấm **Lưu bài**. Sau đó tập như bài tự gõ.

**Còn thiếu / rủi ro**
- Chưa thử với file xuất từ nhiều phần mềm khác nhau. File `.mxl` cần trình duyệt có `DecompressionStream` với `deflate-raw` (Chrome 103+, Firefox/Zen 113+).
- Bài có nhiều móc kép hoặc chùm ba (rất hay gặp ở các bài luyện ngón) cần sửa tay. Hỗ trợ móc kép sẽ là bước tiếp theo nếu cần.
- Nhịp 5/4, 12/8, 3/8 chưa nhập được. Bài đổi nhịp giữa chừng chỉ giữ nhịp đầu.

## Bài riêng: tự gõ bài để tập và chấm từng nốt (nhánh `feat/custom-piece`)

**Đã làm** (FR-SC-12, mới thêm vào `docs/requirements.md`)
- Mục mới **Bài riêng** trong nhóm Công cụ. Chạy gam có link sang mục này, để vào được cả trên điện thoại.
- Gõ bài thành chuỗi nốt, ví dụ `C4 E4 G4:2 | E4 G4 C5:2 | G4:8 C5:8 E5 G5 E5 |`:
  - tên nốt kiểu chữ hoặc Đô Rê Mi, có # / b, kèm số quãng 8;
  - trường độ :1 :2 :2. :4 :4. :8, không gõ gì là nốt đen; dấu lặng là `-`;
  - `|` là vạch nhịp, không bắt buộc.
  Chọn hoá biểu và nhịp 2/4, 3/4 hoặc 4/4. Lỗi hiện ngay khi gõ, kèm vị trí: nốt lạ, trường độ không hỗ trợ, ngoài tầm G3–E7, nốt vượt vạch nhịp, ô nhịp thiếu phách. Bản nhạc xem trước vẽ đúng trường độ: nốt trắng, nốt tròn, nốt chấm, móc đơn nối cặp, dấu lặng.
- Khi tập, bài dùng đúng phần luyện của Chạy gam: Nghe mẫu, Kéo cùng (chấm theo nhịp), Tự kéo (chấm khi bấm Xong), tô màu từng nốt, các nốt lệch nhất, nghe lại lượt vừa kéo, lịch sử lượt. Phần này đã được tách thành `RunPractice` để Chạy gam và Bài riêng dùng chung.
- Bài lưu trong bảng `pieces` (Dexie v4) và có trong file sao lưu. Lượt kéo lưu chung bảng `scaleRuns`, với `tonic = 'piece'`. Tempo được nhớ riêng cho từng bài. Xoá bài sẽ hỏi lại rồi xoá cả các lượt của bài.

**Cách thử**
- `npm run dev` → **Bài riêng** (hoặc link ở cuối khung cài đặt của Chạy gam).
- Gõ vài ô nhịp của bài 31 (Đô trưởng, 4/4), ví dụ: `C4 E4 G4:2 | E4 G4 C5:2 | G4 C5 E5 G5 | F5 E5 D5 C5 | B4 D5 G5:2 | D5 G5 B5:2 |`. So bản nhạc xem trước với sách rồi bấm **Lưu bài**.
- Bấm **Nghe mẫu** để nghe app phát đúng nhịp, rồi **Tự kéo** cả bài ở thế 3, mỗi nốt giữ rõ, bấm **Xong**. Nốt phô sẽ đổi màu. Bấm vào nốt đó để nghe tiếng mình kéo xen với nốt đúng.
- Đeo tai nghe có dây và thử **Kéo cùng** ở tempo chậm (khoảng 50–60).

**Còn thiếu / rủi ro**
- Tự kéo tách nốt theo cao độ. Hai nốt **cùng cao độ liền nhau** (đổi cung mà không ngắt) có thể bị gộp thành một, nốt sau bị tính là bỏ sót. Kéo cùng không bị lỗi này vì chấm theo nhịp.
- Chưa có dấu nối, chùm ba, móc kép, nhịp lấy đà, hoá biểu tự áp vào nốt (phải gõ F# thật). Nốt dài hơn một ô nhịp phải tách thành hai nốt.
- Chưa thử với tiếng đàn thật.

## Chạy gam: nghe lại lượt vừa kéo (nhánh `feat/scales-playback`)

**Đã làm** (FR-SC-11, mới thêm vào `docs/requirements.md`)
- Trong lúc Tự kéo và Kéo cùng, app ghi âm micro vào bộ nhớ, tối đa 3 phút. Bản ghi được đánh dấu theo đúng đồng hồ của phần chấm điểm, nên app biết mỗi nốt nằm ở đoạn nào. Với Tự kéo, đó là đoạn nốt app đã tách và ghép với bài. Với Kéo cùng, đó là ô nhịp của nốt, đã bù độ trễ.
- Sau khi chấm, dưới kết quả có khung **Nghe lại lượt vừa kéo**:
  - **Nghe lại cả lượt**: bản nhạc tô sáng nốt đang nghe. Chọn **Chồng nốt đúng** thì app phát kèm nốt đúng (âm violin, nhỏ hơn 6 dB) đúng lúc bạn kéo nốt đó, nên nốt phô nghe ra tiếng phách.
  - **Từng nốt**: bấm một nốt trên bản nhạc thì app phát tiếng đàn của bạn ở nốt đó rồi phát nốt đúng (xen kẽ). Có các nút Bạn kéo / Nốt đúng / Xen kẽ / Chồng hai âm, và nút ‹ › để chuyển nốt. Khung mở sẵn ở nốt lệch nhất. Các ô "Các nốt lệch nhất" cũng bấm được.
  - Nốt bị bỏ sót không có trong bản ghi, nên chỉ nghe được nốt đúng.
- Như ghi âm ở Tự nghe: bản ghi chỉ giữ cho lượt hiện tại. Không lưu vào máy, không vào file sao lưu, và mất khi kéo lượt mới, đổi bài hoặc rời trang.

**Cách thử**
- `npm run dev` → **Chạy gam**, đeo tai nghe. **Tự kéo** một bài, cố ý kéo phô một nốt, bấm **Xong**.
- Bấm **Nghe lại cả lượt**: nghe lại tiếng đàn, nốt đang nghe sáng lên trên bản nhạc. Chọn **Chồng nốt đúng** rồi nghe lại: ở nốt phô sẽ nghe tiếng "ua ua".
- Bấm nốt phô trên bản nhạc: nghe nốt bạn kéo rồi nốt đúng. Thử **Chồng hai âm**.
- Làm lại với **Kéo cùng**.

**Còn thiếu / rủi ro**
- Chưa thử với tiếng đàn thật. Với Kéo cùng, nếu độ trễ tai nghe trong Cài đặt sai thì đoạn cắt ra cho từng nốt sẽ lệch sang nốt bên cạnh, và nốt đúng chồng lên cũng lệch nhịp theo.
- Bản ghi được chuẩn hoá âm lượng theo chỗ to nhất của cả lượt. Nếu micro thu cả tiếng gõ nhịp hoặc bài mẫu (không đeo tai nghe), những tiếng đó cũng có trong bản ghi.
- Ở tempo nhanh, mỗi nốt chỉ khoảng 0,25 s nên nghe riêng một nốt rất ngắn. Nốt đúng phát kèm vẫn kéo dài tối thiểu 0,9 s để dễ so.

## Sửa lỗi: trang sập khi có tiện ích dịch khi rê chuột (nhánh `fix/extension-dom-guard`)

**Lỗi**: bật/tắt micro ở Tuner trên Zen làm trang sập với lỗi `Node.insertBefore: Child to insert before is not a child of this node`. Nguyên nhân là tiện ích TransOver: khi rê chuột lên chữ, nó thay nút chữ của trang bằng bản sao. React vẫn giữ nút cũ, nên lần chèn biểu tượng micro tiếp theo bị lỗi và trang sập.

**Đã sửa**
- `src/ui/domGuard.ts`, cài trong `main.tsx`: khi React chèn trước hoặc xoá một nút đã bị tiện ích thay ra, app chèn vào cuối hoặc bỏ qua thay vì sập. Đây là cách được gợi ý trong issue facebook/react#11538. Cách này áp dụng cho toàn app, kể cả trình dịch trang.
- Hai nút Bật/Tắt micro (Tuner, Thử micro) và Xong/Kéo lại (bài gam) được gắn key, để React thay hẳn cả nút thay vì sửa bên trong. Nhờ vậy biểu tượng không bị lệch chỗ.
- Thêm `e2e/extension.spec.ts`: giả lập tiện ích thay mọi nút chữ rồi bật/tắt micro, và gọi thẳng vào bộ chặn. Khi bỏ bộ chặn, test báo đúng lỗi trên cả Chromium và Firefox.

**Cách thử**: giữ TransOver bật, mở Tuner, rê chuột qua chữ "Bật micro" rồi bật và tắt micro vài lần. Trang không được sập.

**Còn lại**: tiện ích vẫn có thể làm một dòng chữ không đổi theo trạng thái cho tới lần hiển thị sau. Có thể tắt TransOver riêng cho trang này nếu thấy chữ hiện sai.

## Chọn micro thu âm (nhánh `feat/mic-picker`)

**Đã làm** (FR-ST-07, mới thêm vào `docs/requirements.md`)
- **Cài đặt → Micro thu âm**: danh sách micro của máy, đầu tiên là "Mặc định của máy". Nút **Thử micro** mở micro đã chọn và hiện "Đang nghe qua: …", thanh mức âm và nốt app nghe được. Đổi micro lúc đang thử thì app mở lại ngay trên micro mới.
- **Tuner** có thêm ô chọn "Micro" cạnh "Âm nền". Đổi micro lúc đang nghe thì app chuyển sang micro mới luôn.
- Mọi chỗ mở micro (Tuner, Tầng 4 Tự nghe, bài gam, Chạy gam) đều dùng micro đã chọn, vẫn tắt khử vọng, khử ồn và tự chỉnh âm lượng như trước.
- Lựa chọn lưu trong localStorage của trình duyệt (`vet-mic`), không vào file sao lưu, vì mã micro chỉ có nghĩa trên đúng máy và trình duyệt đó. App nhớ cả tên micro: khi trình duyệt cấp mã mới cho cùng micro, app nhận lại theo tên.
- **Micro đã chọn không mở được** (rút ra, cắm sang cổng khác): app dùng micro mặc định và báo "Không mở được micro … nên đang dùng micro mặc định". Lựa chọn vẫn được giữ, nên cắm lại là dùng lại micro đó.
- Trình duyệt chỉ cho biết tên micro khi trang đã được phép dùng micro. Khi chưa có tên, app hiện nút "Cho phép micro để xem tên". Firefox/Zen giấu tên lại sau khi tải trang, cho tới khi micro được mở.

**Cách thử**
- `npm run dev` → **Cài đặt** → mục **Micro thu âm**. Bấm "Cho phép micro để xem tên" nếu có, rồi chọn micro gần đàn nhất. Bấm **Thử micro** và kéo vài nốt: thanh mức âm phải nhảy, dòng "Nghe thấy …" phải ra đúng nốt.
- Nếu có micro USB hoặc tai nghe có micro: chọn nó, mở **Tuner**, bật micro và kéo dây La. Sau đó rút micro ra rồi bấm Tắt/Bật micro: phải hiện dòng báo đang dùng micro mặc định.
- Thử trên Zen: tải lại trang Cài đặt, micro đã chọn vẫn được chọn sẵn.

**Còn thiếu / rủi ro**
- Mình chỉ thử với micro giả của Chromium và Firefox, chưa thử với micro USB hay tai nghe thật. Nếu Zen cấp mã micro mới mỗi lần mở trình duyệt mà lúc đó chưa có tên micro, lần mở đầu có thể dùng micro mặc định kèm dòng báo. Bật lại micro lần nữa (lúc này đã có tên) sẽ nhận đúng micro.
- Micro Bluetooth thường chỉ thu ở chất lượng cuộc gọi (16 kHz, có nén), nên cao độ có thể kém chính xác hơn. Nên dùng micro có dây hoặc micro của máy.

## Chạy gam · gam và rải hợp âm 2 quãng 8 (nhánh `feat/scales`)

**Đã làm** (FR-SC-01 … FR-SC-10)
- **Danh mục bằng dữ liệu** (`src/theory/scales.ts`, FR-SC-01): giọng Sol và La, bắt đầu G3 / A3, mỗi giọng 7 bài: gam trưởng; thứ tự nhiên, thứ hoà âm, thứ giai điệu (lên nâng 6 và 7, xuống về tự nhiên); rải hợp âm chủ trưởng, chủ thứ, 7 giảm từ chủ âm (G–B♭–C♯–E, A–C–D♯–F♯). Tất cả 2 quãng 8, lên rồi xuống, nốt cao nhất một lần, trong G3–B5 và có ngón bấm thế 1 cho mọi nốt (unit test kiểm cả 14 bài). Thêm D, C, F, B♭ sau này chỉ cần thêm dữ liệu vào `TONICS` và `SCALE_CATALOGUE`.
- **Hoá biểu** (`src/theory/keySignature.ts`, FR-SC-02): Sol trưởng 1♯, Sol thứ 2♭, La trưởng 3♯, La thứ không dấu. Mỗi bài trong `SCALE_CATALOGUE` có trường `keySignature` (số dấu, + là thăng, − là giáng); muốn rải hợp âm chủ thứ dùng hoá biểu giọng trưởng thì chỉ đổi số đó (ví dụ `-2` → `1`). Dấu hoá bất thường có hiệu lực hết ô nhịp; thêm dấu nhắc khi cùng tên nốt cùng quãng 8 trước đó mang dấu khác, nên thứ giai điệu đi xuống hiện ♮ ở cả hai quãng 8.
- **Bản nhạc SVG tự vẽ** (`src/theory/notation.ts` + `ScoreView.tsx`, FR-SC-03): khoá Sol (đường vẽ tay của app, không lấy từ font nào), hoá biểu, số chỉ nhịp, nốt đen hoặc móc đơn nối cặp khi 2 nốt/phách, nốt cuối giữ hết ô nhịp (tròn, trắng hoặc trắng chấm), dòng kẻ phụ, đuôi nốt quay đúng chiều, vạch nhịp và vạch kết. Màn hình rộng một dòng, điện thoại hai dòng (lên / xuống). Theo chế độ tối và sáng. Không thêm thư viện nào.
- **Nghe mẫu** (FR-SC-04): đếm vào 1 ô nhịp rồi phát cả bài bằng âm violin thu thật, mọi nốt được xếp lịch trước trên đồng hồ AudioContext; nốt đang phát được tô sáng.
- **Tempo** (FR-SC-07): 30–160 BPM, mặc định 60, nút −/+ (bước 2) và thanh trượt; 1 hoặc 2 nốt/phách (2 nốt/phách tối đa 120 BPM để mỗi nốt ≥ 0,25 s); gõ nhịp bật/tắt (phách đầu cao và to hơn). Gam 4/4, rải 3 nốt 3/4, rải 7 giảm 4/4. Lựa chọn cuối (giọng, bài, tempo, nốt/phách, gõ nhịp, kiểu Kéo cùng) được nhớ mà không tính là "đã sửa cài đặt".
- **Kéo cùng** (FR-SC-05): đếm vào 1 ô nhịp, phát bài mẫu (kèm gõ nhịp nếu bật) và thu micro. Mỗi nốt lấy trung vị cao độ trong khoảng 30–90 % của ô nốt, đã bù độ trễ (độ trễ tai nghe trong Cài đặt nếu > 0, không thì độ trễ trình duyệt báo, cộng 20 ms đường micro); dưới 40 % khung có cao độ là "bỏ sót". Trước lượt Kéo cùng đầu tiên mỗi lần mở app, app phát một âm thử D5 + 50 cent (không thuộc bài nào); nếu micro nghe thấy thì báo và chuyển sang "Chỉ nhịp" (chỉ gõ nhịp, không phát bài mẫu). Bạn vẫn chọn lại được "Cả bài mẫu".
- **Tự kéo** (FR-SC-06): không có bài mẫu, gõ nhịp tuỳ chọn; app tách nốt như bài gam ở Tự nghe, ghép với bài bằng quy hoạch động (kéo F thay F♯ vẫn được ghép vào đúng chỗ và báo "sai nốt", nốt bỏ qua là "bỏ sót", nốt thừa bị bỏ qua) và chấm khi bấm Xong.
- **Chấm và tổng kết** (FR-SC-08): cent theo bình quân với A4 trong Cài đặt; ngoài ngưỡng "Đúng" là non ♭ / già ♯; lệch hơn 50 cent và gần nửa cung khác là "sai nốt" kèm tên nốt đã kéo. Bản nhạc tô màu từng nốt (đúng / non / già / sai nốt / bỏ sót, có chú thích màu, rê chuột vào nốt để xem cent). Tổng kết: số nốt đúng / phô / sai / bỏ sót, độ lệch trung bình, 3 nốt lệch nhất, so với lượt trước cùng bài.
- **Lưu và sao lưu** (FR-SC-09): bảng mới `scaleRuns` (Dexie version 3, các bảng cũ giữ nguyên) lưu giọng, bài, chế độ, BPM, nốt/phách, gõ nhịp, A4, ngưỡng và từng nốt. Có trong file sao lưu (và trong báo cáo nhập: "lượt chạy gam"). Dưới bản nhạc là 8 lượt gần nhất của bài đang chọn.
- **Điều hướng** (FR-SC-10): mục "Chạy gam" trong nhóm công cụ (cạnh Tuner) và trên thanh dưới của điện thoại; không thêm vào buổi tập hằng ngày. Bài gam FR-PL-05 trong Tự nghe giữ nguyên.
- Kỹ thuật: micro giờ gửi kèm thời điểm (đồng hồ AudioContext, tâm khung phân tích) của mỗi khung để chấm theo nhịp.

**Cách thử**
- `npm run dev`, mở **Chạy gam** (`#/scales`). Chọn Sol → Thứ hoà âm: hoá biểu 2 dấu giáng, F♯ có dấu thăng mỗi ô. Chọn Thứ giai điệu: đi lên E♮ F♯, đi xuống F♮ E♭. Chọn La → Gam trưởng: 3 dấu thăng. Thu hẹp cửa sổ (hoặc mở trên điện thoại bằng `npm run dev:lan`): bản nhạc chia hai dòng.
- **Nghe mẫu** ở 60 BPM rồi 2 nốt/phách: nghe 4 tiếng đếm vào rồi bài mẫu, nốt đang phát sáng lên.
- **Kéo cùng** với tai nghe có dây: lần đầu sẽ nghe một âm thử ngắn (kiểm tra micro), sau đó đếm vào và kéo theo. Thử cố ý kéo F thay F♯ ở Sol trưởng: nốt đó tô vàng và tổng kết ghi "bạn kéo F4". Thử tháo tai nghe, tải lại trang rồi bấm Kéo cùng: app phải báo micro nghe lọt và chuyển sang Chỉ nhịp.
- **Tự kéo**: kéo cả bài theo tốc độ của bạn, bấm Xong. Kéo hai lượt để thấy dòng "So với lượt trước" và danh sách các lượt gần nhất.
- Cài đặt → Sao lưu: xuất file, kiểm tra có mục `scaleRuns`.

**Còn thiếu / rủi ro**
- Mình không nghe và không kéo đàn được nên chưa thử với tiếng violin thật: cần bạn xem tách nốt ở Tự kéo khi kéo legato nhanh, và chấm Kéo cùng ở tempo cao (nốt 0,25 s chỉ còn khoảng 7 khung micro để đo). Nếu thấy chấm lệch nhịp, hãy chỉnh độ trễ tai nghe trong Cài đặt.
- Ngưỡng kiểm tra nghe lọt (≥ 30 % khung nghe thấy âm thử trong ±35 cent) là ước lượng; loa ngoài nhỏ có thể lọt mà không bị phát hiện. Kết quả kiểm tra giữ đến khi tải lại trang.
- Khoá Sol vẽ tay bằng một nét, nhìn đơn giản hơn khoá Sol in. Đuôi nốt và gạch nối nối cặp vẫn màu chữ, chỉ đầu nốt đổi màu theo kết quả.
- e2e micro (Tự kéo, Kéo cùng) chỉ chạy trên Chromium như các bài micro khác; trên Firefox (Zen) chỉ kiểm bản nhạc và Nghe mẫu.

## Giao diện mới: shadcn/ui, chế độ tối và sáng

**Đã làm** (theo góp ý ngày 2026-12-01: giao diện cũ "nhìn khá AI")
- **Theo góp ý thứ hai** (chế độ tối xanh đêm + neon chưa đẹp): chuyển sang shadcn/ui với preset của bạn `b56mLA` (style nova, nền neutral, màu chính teal, font Inter, icon lucide). Chạy `shadcn init --preset b56mLA` trong dự án Vite hiện tại (lệnh gốc dùng `--template next` để tạo dự án Next.js mới, không áp vào app này được). Thêm alias `@/`, `components.json`, các component `button`, `card`, `alert`, `badge`, `separator`, `native-select`, `kbd`, `collapsible` (dùng Base UI). Chế độ tối là class `.dark` của shadcn; bỏ ánh neon; chỉ còn font Inter (bỏ Be Vietnam Pro và Archivo).
- Màu riêng của app (`--c-*`) trỏ vào biến của shadcn; màu nhấn riêng đổi tên thành `brand` để không đè `accent` của shadcn. Nút cũ (`.btn`) được vẽ giống hệt Button của shadcn nhưng giữ cao 48 px để dễ bấm. Sidebar, Tabs (chọn kiểu bài, âm sắc…), ô chọn, thông báo (Alert), phím tắt (Kbd) theo shadcn.
- Phần dưới là lần làm đầu tiên (đã thay màu và font như trên):
- Bỏ nền loang màu, hiệu ứng kính và lớp khúc xạ; mọi bề mặt giờ phẳng, viền mảnh. Bỏ màu riêng của 4 tầng; chỉ còn một màu nhấn và các màu phản hồi non / đúng / già.
- **Chế độ tối:** nền xanh đêm, nhấn xanh trời, ánh neon nhẹ chỉ ở nút chính, sợi dây đang ưu tiên, vạch mục điều hướng đang chọn và nút nghe lại. **Chế độ sáng:** nền trắng lạnh, nhấn xanh dương đậm, không neon. Cài đặt → Giao diện: Theo hệ thống / Tối / Sáng (mặc định theo hệ thống, nhớ cả khi tải lại, không nháy màu lúc mở).
- Chữ: Be Vietnam Pro cho nội dung, Archivo (bản hẹp) cho tiêu đề và các con số lớn. Thay Fraunces bằng Archivo (`@fontsource-variable/archivo`).
- Trang chủ: số phút lớn, lịch buổi tập vẽ thành 4 sợi dây (dài theo số phút, bấm để mở tầng), câu lý do, mục "Gần đây" gồm ngưỡng gần nhất và 7 ngày qua.
- Nghe phô và Phân biệt: nút nghe lại tròn lớn ở giữa, ba nút trả lời không còn tô màu gợi ý. Lời giải thích dài thu vào "Nghe thế nào là đúng?".
- Thanh điều hướng: cột trái phẳng trên máy tính, thanh dưới trên điện thoại. Biểu đồ, tuner (cả canvas) và heatmap lấy màu theo chế độ.

**Cách thử**
- Cài đặt → Giao diện: đổi qua lại Tối / Sáng; đặt "Theo hệ thống" rồi đổi chế độ màu của Windows.
- Xem Trang chủ, Nghe phô (bấm Bắt đầu), Tuner, Tiến bộ ở cả hai chế độ.

**Còn thiếu / rủi ro**
- Đây là lần đổi giao diện toàn app; các trang khác (Nhận diện, Tự nghe, Đo ngưỡng, Tiến bộ) nhận màu và bề mặt mới nhưng bố cục vẫn như cũ. Nếu bạn muốn, có thể làm tiếp từng trang theo kiểu Nghe phô.
- Icon app và favicon vẫn là bản cũ.

## V8 · Âm violin từ bản thu thật

**Đã làm** (FR-AU-02 phần P1)
- Nguồn: University of Iowa Electronic Music Studios, Musical Instrument Samples, bộ Violin 2012 arco ff (thu trong phòng tiêu âm). Điều khoản: tải và dùng cho mọi dự án, không giới hạn. Đã tải 4 file zip theo dây (≈ 50,8 MB) vào thư mục tạm ngoài repo. Repo chỉ chứa 15 nốt đã xử lý (≈ 2 MB WAV), có ghi nguồn ở trang Cài đặt.
- `scripts/build-violin-samples.mjs` (chạy lại được nếu có bộ gốc): chọn mỗi 3 nửa cung một nốt (G3 → D♭7, nên không nốt nào phải dời quá 150 cent), đo cao độ từng 5 ms rồi **là phẳng cao độ** về đúng nốt bình quân A4 = 440 Hz (một lượt thô theo tự tương quan, hai lượt tinh theo pha của âm cơ bản), bỏ rung và trôi cung. Sau đó bắt đầu từ lúc tiếng cung đạt nửa mức, cân độ to, giới hạn đỉnh, và tạo vòng lặp liền mạch (số nguyên chu kỳ, có crossfade) để âm nền giữ được bao lâu cũng được. Đo lại bằng phương pháp pha: cao độ âm cơ bản của mọi nốt lệch ≤ 0,1 cent.
- Engine: âm sắc Violin phát bằng `AudioBufferSourceNode` từ bản thu gần nhất, đổi cao độ bằng `playbackRate` (vẫn theo A4 trong Cài đặt). Bài trượt, âm nền và thanh trượt đều đổi cao độ bằng `playbackRate`. Mẫu được giải mã ngay khi mở app; lần phát đầu chờ tối đa 1,5 s, quá thì tạm dùng violin tổng hợp. Mẫu được precache nên dùng offline được.
- Cân lại độ to: sine và âm phức giảm 2 dB để violin thật bằng độ to mà không vỡ tiếng. e2e đo được sine −11,0 dB, âm phức −11,0 dB, violin −12,0 dB.

**Cách thử**
- Cài đặt → cuối trang có mục "Nguồn âm violin". Mở Phòng thử âm (`#/dev`), chọn Violin, bấm Phát nốt; thử âm nền G+D với Violin.
- Tầng 2 với âm sắc Violin: nghe tiếng phách giữa nốt đè và âm nền, giờ là tiếng đàn thật.

**Còn thiếu / rủi ro**
- Mình không nghe được nên chỉ kiểm bằng số đo (cao độ, click, độ to). Bạn nghe thử xem chỗ nối vòng lặp của âm nền dài có lộ không, và tiếng cung đầu nốt có tự nhiên không.
- Mỗi nốt chỉ có một bản thu (ff, không rung), nên khi dời nhiều (gần ±150 cent) âm sắc hơi khác nốt thật một chút. Bỏ rung là có chủ ý để cao độ chính xác.
- Bộ gốc 50,8 MB nằm ở thư mục tạm của phiên làm việc, không lưu vào repo.

## V7 · Buổi tập theo tầng yếu nhất và thiên lệch khi trả lời

**Đã làm** (FR-SE-01 phần P1, FR-PR-03)
- **Buổi tập tự xếp**: tổng thời gian vẫn 13 phút, mỗi tầng giữ ít nhất 2 phút; 5 phút còn lại chia theo mức yếu của từng tầng, so với mục tiêu 12 tuần: Phân biệt (mức staircase gần nhất, mục tiêu < 15 cent), Nghe phô (mức trung bình của unison, quãng 8, quãng 5), Nhận diện (tỉ lệ đúng 50 lượt gần nhất), Tự nghe (tỉ lệ tự chấm khớp micro 30 lượt gần nhất). Tầng chưa tập tính là yếu trung bình. Thứ tự vẫn 1 → 4 để tầng 1 làm khởi động.
- Trang chủ hiện thanh thời gian đã điều chỉnh, kèm một câu giải thích (ví dụ "Thêm thời gian cho Nghe phô: mức hiện tại khoảng 38 cent, mục tiêu 15 cent."). Chưa có dữ liệu, hoặc mọi tầng đều đạt mục tiêu, thì giữ lịch mặc định 2/4/3/4.
- **Thiên lệch khi trả lời** (mục mới ở trang Tiến bộ): tìm xu hướng nghiêng về một đáp án khi chưa chắc:
  - Non/Đúng/Già ở Nghe phô, Tự nghe và Nhận diện bậc + phô: nốt đúng mà hay bị gọi là "Già" (hoặc "Non"), hoặc nói chung chọn "Già" nhiều hơn số lần nốt thật sự già.
  - Cao hơn/Thấp hơn ở Phân biệt (cả bài trượt) và Đo ngưỡng.
  - Báo nhầm ở Giống/Khác: hai âm giống hệt mà vẫn chọn "Khác".
  - Chỉ báo khi đủ số câu trả lời (khoảng 20 mỗi loại; 10 với nốt đúng hoặc lượt giống hệt) và độ lệch rõ (≥ 15 điểm phần trăm), để không biến may rủi thành lời khuyên.

**Cách thử**
- Mở trang chủ: nếu đã tập mấy ngày qua, thanh thời gian sẽ lệch về tầng bạn yếu nhất, kèm câu giải thích. Bấm Bắt đầu buổi tập: số phút của từng phần theo đúng thanh đó.
- Tập Nghe phô khoảng 30 lượt rồi mở Tiến bộ → "Thiên lệch khi trả lời".

**Còn thiếu / rủi ro**
- Các ngưỡng quy đổi mức yếu (ví dụ 40 cent ở tầng 1 là yếu nhất, 95% đúng ở tầng 3 là đạt) là ước lượng của mình theo mục tiêu trong requirements; cần chỉnh lại sau vài tuần dùng thật.
- Lịch tính một lần khi mở trang chủ; buổi đang tập không đổi giữa chừng.

## V6 · Bài gam và heatmap nốt hay phô

**Đã làm** (FR-PL-05)
- Tự nghe có thêm bài **Gam, chấm từng nốt**: chọn Sol / Rê / La trưởng, 1 hoặc 2 quãng 8, kéo lên rồi xuống (bắt đầu từ G3, D4, A3). Trong lúc kéo chỉ hiện số nốt đã nhận ra; bấm Xong (Enter) mới hiện từng nốt kèm số cent và màu (xanh ±5, vàng ±15, đỏ lệch hơn, ? là nốt không nhận ra), cùng số nốt nhận ra và độ lệch trung bình. Không có âm nền nên tính theo bình quân.
- `src/training/scale.ts`: tách chuỗi cao độ thành từng nốt (theo bước nhảy cao độ hoặc khoảng lặng, bỏ đoạn vào cung, giữ vibrato trong một nốt), khớp lần lượt với gam (chịu được nốt bị bỏ sót hoặc nốt sai chen vào), quy nốt về dây và ngón ở thế 1.
- **Heatmap** dây × ngón (dây buông, ngón 1–4) với độ lệch trung bình của mọi lượt gam: màu lạnh là hay non, màu ấm là hay già, có in số trong từng ô. Hiện dưới bài gam và trong trang Tiến bộ.
- Lưu mỗi lượt gam vào bảng mới `scaleTakes` (Dexie phiên bản 2, dữ liệu cũ giữ nguyên) và đưa vào file sao lưu. File sao lưu cũ vẫn nhập được.

**Cách thử**
- Tự nghe → Bài: Gam, chọn Sol trưởng 2 quãng 8, kéo chậm mỗi nốt khoảng nửa giây, bấm Xong. Sau vài lượt mở Tiến bộ xem heatmap.

**Còn thiếu / rủi ro**
- e2e chỉ kiểm được luồng màn hình (micro giả phát một nốt); việc tách nốt được kiểm bằng unit test với chuỗi cao độ tổng hợp. Cần bạn thử trên đàn thật, nhất là kéo legato nhanh.
- Quy ngón theo cách bấm thế 1 phổ biến (ưu tiên dây buông); nếu bạn bấm ngón 4 thay dây buông thì ô hiển thị vẫn là dây buông.

## V5 · Tầng 3 đầy đủ

**Đã làm** (FR-ID-03, FR-ID-04, FR-ID-05)
- Trang Nhận diện có 3 kiểu bài: Bậc trong giọng, Bậc + có phô không, Quãng.
- **Quãng** (FR-ID-03): hai nốt đi lên, đi xuống hoặc vang cùng lúc; bộ Cơ bản (2 trưởng, 3 trưởng, 4, 5, 8) hoặc Đầy đủ (12 quãng); phím số để trả lời; khi sai có So sánh hai quãng (cùng nốt gốc). Không có âm nền nên dùng bình quân.
- **Bậc + có phô không** (FR-ID-04): nốt có thể non, đúng hoặc già; chọn bậc (1–7) và non/đúng/già theo thứ tự nào cũng được, đủ hai phần thì chấm, phản hồi riêng từng phần. Độ lệch thích nghi (3-down/1-up từ 30 cent, lưu giữa các buổi). Mốc đúng: tỉ lệ thuần khi dùng âm nền chủ âm, bình quân khi dùng hợp âm hoặc rải hợp âm. Khi chỉ sai phần phô có "Nghe lệch rồi đúng".
- **Lặp lại ngắt quãng** (FR-ID-05): bậc và quãng được chọn theo trọng số 1 + 3 × tỉ lệ sai trong 8 lần gần nhất (chưa gặp thì 2), nên cái hay sai được hỏi nhiều hơn; vẫn không lặp lại câu vừa hỏi.
- Thêm hàm `recentTrials` (lấy lượt mới nhất theo chỉ mục `[module+createdAt]`).

**Cách thử**
- Nhận diện → Quãng, Vang cùng lúc, bộ Cơ bản. Sau đó thử Bậc + có phô không với Âm nền chủ âm.

**Còn thiếu / rủi ro**
- Giọng thứ và các giọng C, F, B♭ vẫn khoá; chưa có quãng ghép (lớn hơn quãng 8).

## V4 · Tầng 1: bài trượt cao độ

**Đã làm** (FR-DI-06)
- Synth hỗ trợ trượt cao độ trong một âm (đường cong theo cent, như trượt ngón trên dây). e2e đo cao độ trước và sau đoạn trượt trên Chromium và Firefox: sai ≤ 0,5 cent.
- Tầng 1 thêm kiểu bài **Trượt lên hay xuống**: một âm giữ 0,35 s, trượt trong 0,6 s rồi giữ 0,35 s; trả lời bằng ↑/↓; độ trượt thích nghi riêng (3-down/1-up, lưu theo kiểu bài × âm sắc); thời gian phản ứng tính từ lúc bắt đầu trượt; âm lượng ngẫu nhiên ±2 dB như các bài khác.
- Phản hồi "Âm trượt lên 12 cent."; Nghe phóng đại phát cú trượt ×3 rồi ×1.

**Cách thử**
- Phân biệt → Kiểu bài "Trượt lên hay xuống", tập với sóng sine rồi âm phức.

**Còn thiếu / rủi ro**
- Chưa có biến thể trượt rồi quay về (ví dụ lên rồi xuống), có thể thêm nếu bạn thấy hữu ích.

## V3 · Tầng 2 mở rộng và Tuner theo âm nền

**Đã làm** (FR-IN-04, FR-IN-05, FR-AU-04 phần just intonation)
- Tầng 2 thêm quãng 4 đúng (4:3), 3 trưởng (5:4), 3 thứ (6:5), 6 trưởng (5:3) trên âm nền dây buông, chấm theo tỉ lệ thuần (không phách) như đã chốt; mỗi quãng có Δ thích nghi riêng. Gợi ý tiếng phách tính đúng cho các quãng mới.
- Chọn bài theo nhóm (Đồng âm, quãng 8, quãng 5 / Quãng 4, 3, 6 / Cộng hưởng dây buông / Tất cả) hoặc từng quãng. "Cộng hưởng dây buông" (FR-IN-04): âm nền là một trong bốn dây buông G, D, A, E và nốt đè cùng tên ở đồng âm hoặc cao hơn một quãng 8, tức những nốt làm dây buông rung theo khi đúng.
- Kiểu bài **Tự chỉnh nốt** (FR-IN-05): nốt đè vang liên tục, lệch sẵn 15–45 cent (ẩn); kéo thanh trượt hoặc dùng ← → (1 cent), ↓ ↑ (5 cent) cho tới khi hết phách, Enter để chấm. Kết quả: còn lệch bao nhiêu cent, non/già, còn bao nhiêu phách mỗi giây, mức Rất sát (≤ 3) / Gần đúng (≤ 8) / Còn lệch; có Nghe bản đúng (C). Lượt được lưu với `exerciseType: slider-<quãng>`.
- Tuner: khi bật âm nền có thêm lựa chọn "Tính cent theo: Âm nền (thuần)". Kim về 0 khi nốt hòa với âm nền theo quãng thuần gần nhất, và ghi rõ đang so với quãng nào.
- Biểu đồ Nghe phô ở trang Tiến bộ hiện thêm các quãng mới khi đã tập.

**Cách thử**
- Nghe phô: chọn "Quãng 4, 3 trưởng, 3 thứ, 6 trưởng", nghe phách ở quãng 3. Đổi Kiểu bài sang Tự chỉnh nốt và chỉnh tới khi hết phách.
- Tuner: bật âm nền Sol, chọn "Âm nền (thuần)", kéo gam Sol trưởng chậm; nốt Si sẽ "đúng" ở chỗ thấp hơn piano.

**Còn thiếu / rủi ro**
- Tuner chế độ thuần chọn quãng thuần gần nhất, nên với nốt lệch nhiều (gần nửa cung) có thể nhảy sang quãng bên cạnh.
- Quãng 6 thứ, 7 và quãng ghép (12, 15) chưa có trong Tầng 2.

## V2 · Chống đoán mò và đo lại

**Đã làm** (FR-AU-05, FR-AS-04, FR-DI-05)
- Mỗi âm trong cặp (Đo ngưỡng, Tầng 1) và nốt đè ở Tầng 2 to hoặc nhỏ ngẫu nhiên tới ±2 dB, để độ to không thành manh mối. Cao độ gốc vốn đã ngẫu nhiên trong vùng từ MVP.
- Nhắc đo lại: khi lần đo gần nhất đã từ 7 ngày, trang chủ viền sáng thẻ đo ngưỡng, ghi "Đã N ngày từ lần đo gần nhất" và đổi nút thành "Đo lại"; trang Đo ngưỡng hiện lời nhắc đo cùng âm sắc và vùng để so sánh (màn kết quả đã có số lần trước từ MVP).
- Tầng 1 khoá âm violin cho tới khi ngưỡng với sóng sine dưới 25 cent, lấy theo bài đo sine tốt nhất hoặc mức đang tập với sine ở Tầng 1; hiện rõ điều kiện và mức tốt nhất hiện tại. Ai đã từng tập Tầng 1 với violin thì không bị khoá lại. Bài Đo ngưỡng vẫn đo được violin bất cứ lúc nào.
- `Segmented` hỗ trợ lựa chọn bị khoá (phím mũi tên bỏ qua lựa chọn khoá).

**Cách thử**
- Tầng 1: thấy "Violin (khoá)" và dòng điều kiện. Tập Cao hay thấp với sóng sine tới dưới 25 cent thì violin tự mở.
- Sau 7 ngày kể từ lần đo gần nhất, trang chủ nhắc đo lại.

**Còn thiếu / rủi ro**
- Nếu bạn thấy khoá violin gây khó chịu (ví dụ muốn tập violin ngay), có thể bỏ điều kiện này trong một bản sau.

## V1 · Sửa theo góp ý sau MVP

**Đã làm** (FR-PL-06 và góp ý ngày 2026-11-30; kế hoạch v1 ở `docs/plan-v1.md`)
- Non / Già: mọi nút trả lời (Nghe phô, Tự nghe) có chú thích "thấp hơn ♭" / "khớp nốt" / "cao hơn ♯"; phản hồi và kết quả viết "non (thấp hơn)", "già (cao hơn)".
- Tầng 3: thêm cách xác lập giọng **Rải hợp âm 1–3–5–8** (chơi lần lượt chủ âm, bậc 3, bậc 5, chủ âm cao), đặt làm mặc định; giữ Hợp âm I–IV–V–I và Âm nền chủ âm. Thêm khung "Bậc là gì, vì sao phải nghe giọng trước?" giải thích bậc, hợp âm và rải hợp âm, với tên nốt theo đúng giọng đang chọn.
- Tự nghe: ghi âm lượt kéo (ghép từ chính các khung micro dùng để dò cao độ, chỉ giữ đoạn nốt được giữ). Sau khi tự chấm có khung **So sánh với nốt đúng**: Nghe lại bạn kéo (P), Nghe nốt đúng (N), Xen kẽ bạn → nốt đúng (A), Chồng hai âm (O) để nghe tiếng phách khi lệch. Bản ghi chỉ giữ cho nốt hiện tại, không lưu vào máy, không vào file sao lưu.
- CLAUDE.md: ghi các quyết định mới (Zen là trình duyệt chính, chú thích Non/Già, không lưu bản ghi âm) và gia hạn quy trình làm liên tục cho v1. Tag `v0.1-mvp` đã gắn cho bản MVP.

**Cách thử**
- Tự nghe: kéo một nốt hơi lệch, tự chấm, rồi bấm "Chồng hai âm" và "Xen kẽ" để nghe chỗ khác.
- Nhận diện: mở khung giải thích, tập với "Rải hợp âm 1–3–5–8".

**Còn thiếu / rủi ro**
- Khi nghe lại qua loa, tiếng phát ra có thể lọt vào micro; app đã tắt thu khi đang so sánh nên không ảnh hưởng điểm.
- Bản ghi lấy từ luồng micro đã tắt khử ồn/tự chỉnh âm lượng, nên nghe sẽ "thô" hơn máy ghi âm thường.

## Tổng kết MVP (sau M13)

Đã làm đủ các FR P0 trong `docs/requirements.md`, cộng Tầng 3 bản cơ bản theo quyết định đã chốt. Chất lượng: ~200 unit test (Vitest), ~40 test trình duyệt trên Chromium và Firefox (Playwright), coverage `src/training` trên 80%.

Việc bạn nên làm tiếp:
1. Dùng thật 1–2 tuần trên đàn: đo ngưỡng đầu vào (sine và violin, mỗi loại 2 lần), tập "Buổi tập hôm nay" mỗi ngày.
2. Thu vài nốt violin có nhãn vào `tests/fixtures/violin/` để kiểm bộ dò cao độ với tiếng đàn thật.
3. Thử Tuner và Tự nghe trên Zen/Firefox với micro thật (e2e chỉ kiểm được micro giả trên Chromium).
4. Nếu bản này dùng ổn, gắn tag `v0.1-mvp` (theo CLAUDE.md, tag chỉ gắn khi bạn xác nhận).

Ngoại lệ "tự merge liên tục" trong CLAUDE.md áp dụng tới khi xong MVP; từ giờ mình quay lại quy trình chờ bạn duyệt trước khi merge.

## M13 · PWA, offline và hoàn thiện

**Đã làm** (NFR-02, NFR-03)
- `vite-plugin-pwa`: manifest (tên, màu nền gỗ mun, `display: standalone`, `lang: vi`), icon 192/512, icon maskable và apple-touch-icon; Service Worker (Workbox) precache toàn bộ app (JS, CSS, font, icon, worklet) và tự cập nhật khi có bản mới.
- Icon tạo bằng `scripts/generate-icons.mjs` (`npm run icons`), cùng hình với favicon, không cần thư viện ảnh.
- Mỗi trang (trừ trang chủ) là một chunk tải lười: bundle đầu từ 824 KB xuống 275 KB (gzip 90 KB); Service Worker vẫn tải sẵn mọi chunk cho offline.
- Bỏ trang tạm (mọi màn hình đã có thật). Phản hồi Tầng 1 dùng dấu thập phân kiểu Việt.
- Phím tắt (NFR-03), đã rà: Đo ngưỡng ↑ ↓ Space; Phân biệt ↑ ↓ hoặc ← →, Space, E, Enter; Nghe phô ← ↓ →, Space, C, Enter; Nhận diện 1–7, Space, K, C, Enter; Tự nghe ← ↓ →, R, Enter. Nút trả lời cao 76 px.

**Cách thử**
- `npm run build` rồi `npm run preview`, mở http://localhost:4173 trên Chrome/Edge, bấm cài app ở thanh địa chỉ. Tắt mạng (DevTools → Offline) rồi tải lại: app vẫn chạy.
- Trên Zen/Firefox không có nút cài, nhưng sau lần mở đầu vẫn chạy offline.

**Còn thiếu / rủi ro**
- Test offline tự động chỉ chạy trên Chromium.
- `npm audit` báo 4 lỗ hổng mức trung bình trong công cụ build (`workbox-build`), không có trong gói chạy của app (`npm audit --omit=dev`: 0).

## M12 · Buổi tập hôm nay và Dashboard

**Đã làm** (FR-SE-01, FR-SE-02, FR-PR-01)
- Buổi tập hôm nay: bấm "Bắt đầu buổi tập" ở trang chủ, app dẫn qua Tầng 1 (2 phút) → Tầng 2 (4) → Tầng 3 (3) → Tầng 4 (4). Thanh điều phối trên đầu trang hiện phần đang tập, đếm ngược, viền sáng khi hết giờ, nút "Sang <tầng tiếp>" / "Kết thúc buổi tập". Buổi tập lưu vào `sessions`; mọi lượt trả lời và lượt kéo đàn trong buổi được gắn `sessionId`. Kết thúc thì về trang chủ với tóm tắt số phút và số lượt.
- Nhắc nghỉ (FR-SE-02): sau 20 phút tập liên tục (các lượt cách nhau dưới 5 phút) hiện lời nhắc nghỉ 5 phút, ẩn được.
- Trang Tiến bộ: ô số liệu (chuỗi ngày tập, số ngày tập tuần này / mục tiêu 5, ngưỡng gần nhất, % tự chấm khớp micro trong 50 lượt gần nhất); biểu đồ ngưỡng theo ngày cho sine và violin (lọc theo vùng, có đường mục tiêu 15 cent, có bảng xem dạng chữ); cột % đúng theo quãng ở Tầng 2 trong 30 ngày (mục tiêu 80%); đường % tự chấm khớp theo tuần (mục tiêu 70%); lịch 28 ngày gần nhất.
- Màu biểu đồ (`#2a9d8f` sine, `#cf7f24` violin) đã chạy bộ kiểm tra bảng màu của skill dataviz cho nền tối: đủ độ sáng, độ bão hoà, phân biệt được với người mù màu và đủ tương phản.
- `src/training/progress.ts`: chuỗi ngày, ngày trong tuần, lịch, chuỗi số liệu biểu đồ, tỉ lệ theo quãng, tỉ lệ khớp theo tuần, phát hiện tập liên tục; tất cả có unit test.

**Cách thử**
- Trang chủ → Bắt đầu buổi tập, tập vài lượt ở mỗi tầng, bấm sang phần tiếp, kết thúc. Mở Tiến bộ để xem số liệu (cần có bài đo ngưỡng để thấy biểu đồ ngưỡng).

**Còn thiếu / rủi ro**
- Tỉ lệ thời gian tự dịch về tầng yếu nhất là P1; hiện chia cố định 2/4/3/4 phút.
- Buổi tập đang chạy chỉ nằm trong bộ nhớ: tải lại trang giữa buổi thì thanh điều phối mất (các lượt đã lưu vẫn còn).
- Phát hiện thiên lệch trả lời (FR-PR-03) là P1.

## M11 · Sao lưu: xuất/nhập JSON

**Đã làm** (FR-PR-02, FR-ST-03, FR-ST-04)
- `src/db/backup.ts`: xuất toàn bộ 6 bảng ra một file JSON (có `app`, `schemaVersion`, `exportedAt`); nhập thì gộp theo `id` trong một transaction, bản ghi đã có được giữ nguyên, chỉ thêm bản ghi mới; từ chối file không phải bản sao lưu hoặc từ phiên bản app mới hơn.
- Riêng cài đặt (chỉ có một bản ghi, app tự tạo khi mở lần đầu): nếu bạn chưa từng sửa cài đặt trên máy này thì lấy cài đặt từ bản sao lưu; nếu đã sửa thì giữ nguyên. Nhờ vậy cài lại app rồi khôi phục vẫn lấy lại được A4, tên nốt... Store cài đặt giờ tách "bạn sửa" (`update`, ghi `editedAt`) với "app tự ghi" (`record`).
- Cài đặt có mục Sao lưu dữ liệu: Xuất dữ liệu (trên điện thoại dùng bảng chia sẻ để lưu vào Files/Drive, trên máy tính thì tải file về), Nhập dữ liệu, ngày sao lưu gần nhất, kết quả "Đã thêm X bản ghi, bỏ qua Y bản ghi đã có".
- Trang chủ nhắc "Đã hơn 7 ngày chưa sao lưu" (tính từ lần sao lưu gần nhất, hoặc từ lượt tập đầu tiên nếu chưa sao lưu lần nào).
- Mục "Cài lên màn hình chính": hướng dẫn cho iPhone/iPad (kèm lưu ý Safari xoá dữ liệu sau ~7 ngày không mở) và Chrome/Edge.

**Cách thử**
- Cài đặt → Xuất dữ liệu, mở file JSON xem. Nhập lại chính file đó: báo "Đã thêm 0 bản ghi". Thử nhập trên trình duyệt khác (ví dụ Zen) để chuyển dữ liệu sang.

**Còn thiếu / rủi ro**
- Không tự đồng bộ giữa các thiết bị (FR-ST-06 là P2); phải xuất/nhập tay.
- Khi một lượt tập được sửa trên hai máy rồi gộp, bản trên máy đang nhập được giữ (không có xử lý xung đột vì bản ghi tập không sửa sau khi tạo).

## M10 · Tầng 3: Nhận diện bậc (bản cơ bản)

**Đã làm** (FR-ID-01, FR-ID-02)
- `src/training/identification.ts`: chủ âm ở quãng 8 thứ 4 (G4, D4, A4) để cả 7 bậc nằm trong thế 1; chọn bậc ngẫu nhiên, không lặp bậc vừa hỏi.
- Xác lập giọng bằng chuỗi hợp âm I–IV–V–I (âm phức) hoặc âm nền chủ âm, rồi phát nốt (âm violin). Hợp âm được phát lại mỗi 4 lượt; giữa các lần đó chỉ phát nốt.
- 7 nút bậc kèm tên nốt viết đúng dấu hoá theo giọng (Sol trưởng có F♯, La trưởng có Đô♯...), theo kiểu tên đã chọn; phím 1–7.
- Phản hồi: bậc đúng và tên nốt; khi sai có So sánh hai bậc (C), Nghe lại nốt (Space), Nghe lại giọng (K).
- Giọng G, D, A mở sẵn; C, F, B♭ hiện nhưng khoá (mở ở v1 cùng giọng thứ). Mọi lượt lưu vào `trials` (module `ident`, kèm bậc).

**Cách thử**
- Vào Nhận diện, chọn Sol trưởng và Hợp âm I–IV–V–I, đoán bậc bằng phím 1–7. Thử lại với Âm nền chủ âm.

**Còn thiếu / rủi ro**
- Nhận diện quãng (FR-ID-03), kết hợp "nốt gì + có phô không" (FR-ID-04) và lặp lại ngắt quãng theo bậc hay sai (FR-ID-05) là P1. Hiện các bậc được chọn đều nhau.

## M9 · Tầng 4: Play & Judge nốt đơn

**Đã làm** (FR-PL-02, FR-PL-03)
- `src/training/heldNote.ts`: tách nốt được giữ trong chuỗi cao độ (nối các chỗ hụt < 150 ms), bỏ 150 ms đầu (tiếng vào cung), lấy trung vị phần ổn định; trung vị của vibrato chính là tâm dao động nên rung ngón không bị tính là phô. Có nhiều nốt thì lấy nốt giữ lâu nhất.
- `src/training/playJudge.ts`: nhóm nốt Dây buông hoặc thế 1 của Sol / Rê / La trưởng; không lặp nốt vừa kéo. Không có âm nền thì mốc đúng theo bình quân; có âm nền (chủ âm) thì chỉ chọn nốt đồng âm / quãng 8 / quãng 5 trên chủ âm và mốc đúng theo tỉ lệ thuần.
- Trang Tự nghe: hiện nốt cần kéo, chỉ báo "đang nghe thấy nốt" nhưng **giấu cao độ**; bạn chấm Non / Đúng / Già (← ↓ →) rồi mới thấy số cent micro đo, phân loại theo ngưỡng đúng trong Cài đặt (mặc định ±10), khớp hay không, và biểu đồ cao độ theo thời gian. Có Nghe nốt mẫu, Kéo lại (R), Nốt tiếp (Enter).
- Micro chỉ nghe trong cửa sổ ±150 cent quanh nốt mục tiêu, để giảm lỗi quãng 8 và không bắt nhầm âm nền quãng 5.
- Lưu `playTakes` (nốt, mốc Hz, quãng với âm nền, trung vị cent, chuỗi cao độ, tự chấm, micro chấm, khớp). Trang thiết lập hiện độ khớp của 50 lượt gần nhất.

**Cách thử**
- Vào Tự nghe, chọn Dây buông, Bắt đầu. Kéo nốt hiện trên màn hình, giữ khoảng 2 giây, bấm ← ↓ → theo cảm nhận của bạn rồi xem micro đo. Thử thêm Rê trưởng có âm nền (nghe âm nền qua tai nghe).

**Còn thiếu / rủi ro**
- Đã test bằng micro giả (A4 +12 cent) trên Chromium; Firefox/Zen và đàn thật cần bạn thử tay.
- Âm nền đồng âm/quãng 8 phát qua loa sẽ lọt vào micro và làm sai kết quả; phải dùng tai nghe.
- Bài gam và heatmap (FR-PL-05), ghi âm phát lại (FR-PL-06) là P1.

## M8 · Bộ dò cao độ và Tuner

**Đã làm** (FR-PL-01, FR-PL-04)
- `src/audio/detector.ts`: theo dõi cao độ bằng McLeod (thư viện `pitchy`), có ngưỡng độ rõ 0,9, bỏ khung quá nhỏ tiếng (−55 dBFS), giới hạn dải G3–E7 (thu hẹp được quanh nốt mục tiêu), chặn lỗi nhảy quãng 8 (phải lặp 3 khung mới tin), và tinh chỉnh bằng so pha trên 900 Hz vì MPM kém chính xác ở tần số cao.
- `src/audio/mic.ts` + `frame-tap.worklet.js`: mở micro với echoCancellation / noiseSuppression / autoGainControl tắt; AudioWorklet gửi khung 2048 mẫu mỗi 1024 mẫu.
- Trang Tuner: tên nốt (theo kiểu tên đã chọn), số cent có màu, kim −50…+50 với dải xanh ±5 / vàng ±15 / đỏ, đường lịch sử 10 giây trên canvas, âm nền tuỳ chọn G3–E5. Cent tính theo bình quân (theo quyết định đã chốt).
- `src/audio/wav.ts` và test với bản thu có nhãn: đặt file vào `tests/fixtures/violin/` theo tên `A4_+12.wav` là `npm test` tự kiểm (hướng dẫn trong README của thư mục).

**Kết quả đo**
- Tín hiệu tổng hợp nhiều hài bậc từ G3 đến E7, có nhiễu, có vibrato ±20 cent: sai số trung vị ≤ 3 cent.
- e2e trên Chromium với micro giả phát A4 +12 cent: tuner hiện A4 và +9 đến +15 cent.
- Độ trễ hiển thị ước tính: khung 2048 mẫu ở 48 kHz (tâm khung trễ ~21 ms) + bước 1024 mẫu (~21 ms) + xử lý ~2 ms + một khung hình (≤ 17 ms) ≈ 60 ms, dưới mức 100 ms của NFR-01.

**Cách thử**
- Vào Tuner, bấm Bật micro (cho phép quyền micro), kéo dây buông G D A E rồi một gam chậm. Thử bật âm nền A4 qua tai nghe và chỉnh nốt La cho kim về giữa.

**Còn thiếu / rủi ro**
- Chưa kiểm bằng bản thu violin thật: cần bạn thu vài nốt có nhãn (xem `tests/fixtures/violin/README.md`).
- Firefox/Zen: luồng micro giả trong e2e chỉ kiểm được là có phát hiện nốt; cần thử tay với micro thật.
- Âm nền phát qua loa có thể lọt vào micro; nên nghe âm nền qua tai nghe.

## M7 · Tầng 2: Nghe phô so với âm nền

**Đã làm** (FR-IN-01, FR-IN-02, FR-IN-03)
- `src/training/intonation.ts`: âm nền là dây buông (G3, D4, A4; đồng âm thêm E5); nốt đè ở quãng đồng âm, quãng 8, quãng 5 theo tỉ lệ thuần, lệch ngẫu nhiên −Δ / 0 / +Δ, mỗi loại 1/3 số lượt.
- Δ thích nghi riêng cho từng quãng (3-down/1-up, bắt đầu 30 cent), lưu giữa các buổi.
- Trả lời Non / Đúng / Già (phím ← ↓ →). Phản hồi nói rõ lệch bao nhiêu cent và nên nghe tiếng phách khoảng bao nhiêu lần/giây (tính từ cặp hài bậc trùng nhau); với âm sắc không tạo được phách thì ghi chú.
- Nghe so sánh A/B (C): nốt như vừa phát rồi nốt đúng, trên cùng âm nền. Âm nền vang liên tục trong buổi, chỉ đổi khi sang dây khác.
- `src/training/judgement.ts`: phân loại non/đúng/già dùng chung cho tầng 4.
- Mọi lượt lưu quãng, Δ, đáp án, câu trả lời, thời gian phản ứng.

**Cách thử**
- Đeo tai nghe có dây, vào Nghe phô, chọn Quãng 5 đúng và Âm phức. Nghe tiếng phách khi nốt lệch; khi sai, bấm C để nghe bản lệch rồi bản đúng.

**Còn thiếu / rủi ro**
- Quãng 4, 3, 6 và bài cộng hưởng dây buông (FR-IN-04), chế độ thanh trượt (FR-IN-05) là P1.
- Âm sine bị loại khỏi tầng này vì quãng 5 và quãng 8 với sine không có phách.

## M6 · Tầng 1: Phân biệt

**Đã làm** (FR-DI-01, FR-DI-02, FR-DI-03, FR-DI-04)
- `src/training/discrimTraining.ts`: chế độ Cao hay thấp và Giống hay khác (20% lượt "bắt lỗi" có hai âm giống hệt). Lượt bắt lỗi không làm đổi độ khó nhưng được đếm riêng để biết thiên lệch trả lời "khác".
- Staircase 3-down/1-up chạy liên tục, giữ khoảng 79% đúng. Độ lệch được lưu theo từng chế độ × âm sắc (`skillState`), buổi sau tập tiếp đúng mức cũ.
- Phản hồi ngay: đúng/sai và độ lệch thật ("Âm thứ hai cao hơn 18 cent"); Nghe lại (Space); Nghe phóng đại (E): phát cặp âm với độ lệch ×3 rồi ×1. Trả lời đúng tự sang lượt sau; trả lời sai thì dừng lại để nghe lại, bấm Tiếp (Enter) khi sẵn sàng.
- Dải số liệu của buổi: số lượt, % đúng trong 20 lượt gần nhất, độ lệch hiện tại. Mọi lượt lưu vào `trials`.
- Phạm vi nốt G3–B5 (thế 1), cả ba âm sắc.

**Cách thử**
- Vào Phân biệt, chọn Cao hay thấp và Sóng sine, tập 3–4 phút bằng phím ↑/↓. Khi sai, bấm E để nghe phóng đại. Kết thúc rồi vào lại: nút đổi thành "Tập tiếp" và hiện độ lệch đang tập.

**Còn thiếu / rủi ro**
- Mở khoá âm violin khi ngưỡng sine < 25 cent (FR-DI-05) và bài trượt cao độ (FR-DI-06) là P1.
- Chưa random âm lượng giữa các lượt (FR-AU-05, P1).

**Sự cố khi merge**
- Lúc merge M6, `npm run check` có 5 test e2e trên Firefox bị quá thời gian nhưng lệnh merge vẫn chạy tiếp, nên `main` có một commit chưa qua check. Nguyên nhân là Firefox headless vẽ bằng CPU và bị nghẽn khi chạy 6 trang song song, không phải lỗi của app. Đã sửa thẳng trên `main`: giới hạn 3 worker và nới timeout (`playwright.config.ts`), chạy check và e2e hai lần đều pass. Từ giờ lệnh merge dừng lại ngay nếu check fail.

## M5 · Bài đo ngưỡng

**Đã làm** (FR-AS-01, FR-AS-02, FR-AS-03, NFR-05; một phần NFR-03)
- `src/training/assessment.ts`, `discrimination.ts`: bài đo 2AFC theo staircase 2-down/1-up. Cao độ gốc chọn ngẫu nhiên trong vùng, âm thứ hai cao hoặc thấp với xác suất ngang nhau. Thời gian phản ứng được trừ độ trễ tai nghe.
- Trang Đo ngưỡng: chọn âm sắc (sine/violin) và vùng (G3–D4, D4–A4, A4–E5, E5–B5); cảnh báo tai nghe có dây; nút lớn Thấp hơn/Cao hơn, phím ↑/↓, Space để nghe lại; thanh tiến độ; báo đúng/sai ngắn sau mỗi lượt.
- Màn kết quả: ngưỡng (cent), mức tham khảo theo bảng trong requirements, so sánh với lần đo trước cùng âm sắc và vùng, biểu đồ staircase (thang log, đánh dấu các lần đảo chiều, đường ngưỡng). Có lời khuyên đo 2 lần vì sai số ±25%.
- Mọi lượt lưu vào `trials`, kết quả lưu vào `assessments`. Bảng "Kết quả gần nhất" theo vùng × âm sắc; trang chủ hiện ngưỡng gần nhất.
- Dùng chung cho các tầng sau: `useTonePlayer`, `useHotkeys`, `HeadphoneNotice`, `StaircaseChart`.

**Cách thử**
- Đeo tai nghe có dây, vào Đo ngưỡng, chọn Sóng sine và vùng A4–E5, làm hết bài (khoảng 2 phút). Đo lại bằng Violin. Về trang chủ xem ngưỡng gần nhất.

**Còn thiếu / rủi ro**
- Chưa có random hoá âm lượng giữa các lượt (FR-AU-05, P1).
- Có thể trả lời trước khi âm thứ hai phát xong; nếu bấm quá sớm, thời gian phản ứng sẽ âm và được ghi là 0.

## M4 · Lớp dữ liệu và Cài đặt

**Đã làm** (FR-ST-01, FR-ST-02, FR-ST-05, FR-AU-04 phần A4; nền cho FR-PR-02)
- `src/db/`: IndexedDB qua Dexie với các bảng `settings`, `sessions`, `trials`, `assessments`, `playTakes`, `skillState` đúng data model trong spec. Mọi bản ghi có `id` (UUID), `createdAt`, `updatedAt`, `schemaVersion`.
- Các hàm lưu/đọc (`repo.ts`): cài đặt, lượt tập, bài đo, lượt kéo đàn, buổi tập, trạng thái thích nghi.
- Gọi `navigator.storage.persist()` ở lần mở đầu tiên; trang Cài đặt hiện "Đã bảo vệ / Chưa bảo vệ" và có nút yêu cầu lại.
- Trang Cài đặt: A4 415–446 Hz (nút nhanh 440/442), hệ thống âm (bình quân; bài có âm nền dùng tỉ lệ thuần), tên nốt C D E / Đô Rê Mi, ngưỡng đúng ±3–25 cent (mặc định ±10), độ trễ tai nghe 0–400 ms kèm số trình duyệt báo.
- Store cài đặt (Zustand) ghi tuần tự để hai thay đổi liên tiếp không đè nhau. Phòng thử âm đã theo A4 và kiểu tên nốt đã chọn.

**Cách thử**
- Vào Cài đặt, đổi A4 sang 442 và tên nốt sang Đô Rê Mi, tải lại trang: giá trị vẫn giữ. Mở Phòng thử âm: danh sách nốt hiện "La4".

**Còn thiếu / rủi ro**
- Just intonation cho bài không có âm nền là P1, chưa có lựa chọn.
- Firefox/Zen có thể hỏi quyền "lưu trữ bền vững" ở lần mở đầu.

## M3 · Audio engine: synth và drone

**Đã làm** (FR-AU-01, FR-AU-02, FR-AU-03; phần cài đặt A4 của FR-AU-04 làm ở M4)
- `src/audio/synth.ts`: phát chuỗi âm với tần số bất kỳ, envelope attack 15 ms / release 40 ms; cặp âm 600 ms cách 400 ms (FR-DI-01).
- Ba âm sắc (`src/audio/timbres.ts`, `voice.ts`): sine; âm phức 8 hài bậc biên độ 1/n; violin tổng hợp từ sóng răng cưa qua chuỗi lọc cộng hưởng thân đàn (~280 Hz, ~1,1 kHz, ~2,8 kHz). Âm lượng ba âm sắc được cân về cùng mức RMS (lệch ≤ 0,2 dB) để độ to không thành manh mối.
- `src/audio/drone.ts`: âm nền liên tục, chồng được nhiều nốt (G+D), đổi nốt và tắt bằng fade, không có tiếng click.
- `src/audio/analysis.ts`, `measure.ts`: đo tần số chính xác (so pha giữa hai khung), RMS, phát hiện click; dựng âm bằng OfflineAudioContext để test.
- Trang "Phòng thử âm" (thanh bên, nhóm Công cụ): nghe từng âm sắc, cặp âm cao hơn/thấp hơn theo độ lệch tuỳ chọn, bật âm nền G, D, A, E hoặc G+D.
- Component `Segmented` (nhóm lựa chọn, dùng phím ← →).

**Kết quả đo (e2e trên Chromium và Firefox)**
- Sai số cao độ ≤ 0,5 cent ở mọi âm sắc, tần số 196–988 Hz, kể cả drone 2 nốt.
- Mẫu đầu tiên bằng 0, đuôi sau release bằng 0, không có bước nhảy biên độ ở đầu/cuối âm.

**Cách thử**
- `npm run dev`, vào "Phòng thử âm". Đeo tai nghe có dây, bấm "Phát nốt" với từng âm sắc; thử cặp âm ở 20 cent rồi giảm dần; bật âm nền G + D.

**Còn thiếu / rủi ro**
- Âm violin là tổng hợp, chưa giống đàn thật (mẫu thu thật để ở v1, FR-AU-02 P1).
- Cân âm lượng theo RMS chưa phải độ to cảm nhận; violin có nhiều hài bậc nên có thể nghe to hơn một chút.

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
