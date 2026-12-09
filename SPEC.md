# SPEC · Web "IELTS mỗi ngày"

Đặc tả cho Claude Code. Đọc cùng `CLAUDE.md` và 3 file trong `data/`. Mọi con số, ngày, tên unit và link đã nằm trong `data/`: code đọc từ đó, không gõ lại.

## 1. Một ngày dùng điển hình

6:15 sáng Dũng mở web trên điện thoại. Màn **Hôm nay** hiện: "Thứ Hai 14/12 · Tuần 1 · GĐ1 Xây nền · còn 292 ngày tới ngày thi". Bên dưới là 5 khối theo thứ tự. Mỗi khối có thời lượng, việc cụ thể (tên khoá + số unit + tên unit), nút mở thẳng trang khoá trên PREP, và ô nộp bằng chứng. Dũng bấm **Bắt đầu**, khối đầu (Ôn thẻ từ) mở ra. Xong khối nào, nộp bằng chứng, khối đó được đánh dấu xong và khối sau sáng lên. Tối làm nốt. Cuối ngày: chuỗi ngày +1 và dòng "Đầu ra hôm nay: 2 unit · 34 thẻ · 4 lỗi mới".

Web **không dạy tiếng Anh**. Nó quyết định giúp Dũng hôm nay học gì, mở đúng bài trên PREP/ZIM, bắt nộp bằng chứng, và cho thấy tiến bộ thật qua thi thử.

## 2. Từ luật trong lộ trình đến tính năng

| Luật | Tính năng |
| --- | --- |
| 1. Đo bằng đầu ra, không đo bằng giờ | Mỗi khối bắt nộp bằng chứng (5.3); thống kê tuần đếm đầu ra, không đếm giờ |
| 2. Mỗi kỹ năng chỉ có một "bài tiếp theo" | Con trỏ unit (5.2); màn Hôm nay chỉ hiện unit kế tiếp, không hiện cả khoá |
| 3. Bắt đầu bằng việc dễ nhất | Khối đầu luôn là Ôn thẻ từ; nút Bắt đầu chỉ mở khối đầu |
| 4. Giờ cố định và câu cam kết | Cài đặt lưu câu cam kết, hiện ở đầu màn Hôm nay |
| 5. Truy xuất thay vì đọc lại | Thẻ từ Leitner (5.4); làm lại lỗi trong Sổ lỗi |
| 6. Ngày tối thiểu cứu chuỗi | 3 chế độ; cảnh báo khi hôm qua bỏ |
| 7. Thi thử làm hết đề, review tuần | Màn Thi thử so với đường mục tiêu; màn Tuần |

## 3. Kiến trúc

```
index.html        khung trang + các màn (ẩn/hiện theo #hash)
css/style.css     token màu sáng/tối, kiểu chữ, thành phần
js/dates.js       ngày giờ Việt Nam: today(), addDays(), diffDays(), weekday()
js/store.js       đọc/ghi localStorage "ielts.v1", xuất/nhập JSON, migrate
js/plan.js        buildDay(): sinh nhiệm vụ ngày (5.2) — hàm thuần, không đụng DOM
js/srs.js         Leitner (5.4)
js/score.js       làm tròn overall, đổi số câu đúng sang band (5.5)
js/ui-*.js        mỗi màn một file: today, cards, errors, mocks, roadmap, week, settings
data/*.json       dữ liệu tĩnh, không sửa trong code
scripts/          test chạy bằng node (test-plan.mjs, test-score.mjs, test-srs.mjs)
```

- HTML + CSS + JavaScript thuần (ES modules), không framework, không bước build. Thư viện ngoài: không cần; biểu đồ tự vẽ bằng SVG.
- Đọc dữ liệu bằng `fetch('data/…json')`. Mở bằng `file://` sẽ bị chặn fetch: chạy thử bằng `python3 -m http.server 8000` (ghi trong README). GitHub Pages chạy bình thường.
- Định tuyến bằng hash: `#hom-nay` (mặc định), `#the-tu`, `#so-loi`, `#thi-thu`, `#lo-trinh`, `#tuan`, `#cai-dat`.
- Điều hướng: điện thoại có thanh dưới cố định 5 mục (Hôm nay, Thẻ từ, Sổ lỗi, Thi thử, Lộ trình); máy tính dùng thanh trên. Tuần và Cài đặt mở từ biểu tượng ở đầu trang và từ khối Review tuần.

## 4. Màn hình

### 4.1 Hôm nay (`#hom-nay`)
- Đầu trang: thứ và ngày; "Tuần N · tên giai đoạn"; "Còn X ngày tới ngày thi"; câu cam kết nếu có; chuỗi ngày hiện tại.
- Cảnh báo khi hôm qua là ngày "bỏ": "Hôm qua đã nghỉ. Hôm nay làm ít nhất chế độ Tối thiểu để không bỏ 2 ngày liền."
- Chọn chế độ: Đủ 120' · Bận 40' · Tối thiểu 15' (thêm Ngày đi làm 90' khi bật "Đang đi làm" trong Cài đặt và đang trong khoảng thực tập). Mặc định Đủ; trong Tết khoá ở Tối thiểu và ghi lý do. Lưu theo ngày.
- Danh sách khối theo thứ tự của template, lọc theo chế độ. Mỗi khối có:
  - nhãn, số phút, chấm màu kỹ năng;
  - việc cụ thể, ví dụ "Từ Vựng Cơ Bản Plus · Unit 4 · Nhà cửa"; unit làm dở ghi "(đang 1/6 phần)"; unit loại Phòng ảo hoặc Bài chấm có thêm dòng ghi chú lấy từ `courses.json` → `notes`;
  - "Sau đó: Unit 5 · Mini Test 1" khi khối đủ dài cho 2 unit;
  - nút "Mở PREP" / "Mở ZIM" (link ngoài, `target="_blank" rel="noopener"`), kèm dòng `how` khi có;
  - ô bằng chứng theo loại (5.3); nút Xong chỉ bật khi bằng chứng hợp lệ;
  - nút nhỏ "Bỏ qua unit này" cho unit đã biết hoặc Bài chấm hết lượt: hỏi xác nhận trong trang (không dùng `confirm()`), ghi vào `skips`.
- Nút Bắt đầu (to, rõ) khi chưa khối nào xong: cuộn tới khối đầu và mở nó.
- Cuối trang: "Đầu ra hôm nay" (unit xong, thẻ ôn, thẻ mới, lỗi ghi, bài viết) và nút "Ghi lỗi nhanh".
- Chủ nhật không có thi thử: "Hôm nay nghỉ" và gợi ý tuỳ chọn ôn thẻ 10'. Không tính vào chuỗi.
- Ngày thi thử: một khối Thi thử với tên đề, `how`, link, form điểm (4.4).
- Trước 9/12/2026: đếm ngược tới ngày bắt đầu. Ngày 2/10/2027: màn Ngày thi và form nhập điểm thật. Sau ngày thi: trang tổng kết.
- Mũi tên ‹ › để xem ngày khác. Chỉ nộp bằng chứng được cho hôm nay và hôm qua; các ngày khác chỉ xem.

### 4.2 Thẻ từ (`#the-tu`)
- Số thẻ đến hạn, số thẻ mới hôm nay (trên 15), số thẻ theo hộp 1–5 và "thuộc".
- Ôn: mặt trước (từ hoặc cụm) → Lật → nghĩa, câu ví dụ, nguồn → Quên / Nhớ. Phím tắt trên máy tính: Space lật, 1 quên, 2 nhớ.
- Thêm thẻ: từ/cụm, nghĩa tiếng Việt, câu ví dụ (bắt buộc: học từ trong ngữ cảnh), nguồn (mặc định là unit vừa học).
- Thêm hàng loạt: dán nhiều dòng dạng `từ | nghĩa | ví dụ`.
- Tìm, sửa, xoá thẻ. Số thẻ đã ôn trong ngày tự điền vào bằng chứng của khối Ôn thẻ từ.

### 4.3 Sổ lỗi (`#so-loi`)
- Thêm lỗi: kỹ năng (L, R, W, S, VOC, GRA), loại (`plan.json` → `errorTypes` theo kỹ năng), nguồn (ví dụ "PREP RAT 1 · Listening Q14"), sai gì, vì sao, lần sau làm gì. Ngày tự ghi.
- Danh sách: lọc theo kỹ năng và trạng thái (mở / đã đóng). Thanh ngang đếm 5 loại lỗi nhiều nhất, để thấy ngay mình hay sai gì.
- Làm lại: từng lỗi mở, cũ nhất trước. Hiện "sai gì", che "lần sau làm gì"; Dũng tự nhắc lại rồi mở ra so → Đúng / Vẫn sai. Đúng 2 lần liên tiếp thì đóng lỗi.

### 4.4 Thi thử (`#thi-thu`)
- Danh sách `mocks` theo ngày: tên đề, phần thi, vai trò, link, `how`, trạng thái (sắp tới / hôm nay / đã làm / bỏ lỡ).
- Form điểm cho từng phần trong `parts`: L và R nhập band (5.0, 5.5…) hoặc số câu đúng dạng `31/40` → đổi sang band theo `scoring.rawToBand`, ghi "(ước lượng)"; W và S nhập band. Overall chỉ tính khi đủ 4 kỹ năng (`scoring.overallFormula`); thiếu thì hiện trung bình các phần đã có và ghi "chưa đủ 4 kỹ năng".
- Sau khi lưu: so với đường mục tiêu tại ngày đó (nội suy tuyến tính `targets.line`) → "Đúng tiến độ" hoặc "Chậm X band", hiện luật điều chỉnh phù hợp trong `adjustRules`, và nút "Ghi 10 lỗi" mở Sổ lỗi.
- Thêm thi thử ngoài lịch (tên, ngày, điểm).

### 4.5 Lộ trình (`#lo-trinh`)
- Biểu đồ band (SVG tự vẽ): trục thời gian 9/12/2026 – 2/10/2027, nền 4 giai đoạn, đường mục tiêu `targets.line`, điểm overall các lần thi thử (chấm đậm) và 4 kỹ năng (chấm nhỏ màu kỹ năng), vạch "hôm nay".
- Giai đoạn hiện tại: mục tiêu, "xong khi", số ngày còn lại tới mốc.
- Tiến độ 11 khoá: thanh đã học / tổng unit (trạng thái ban đầu trong `courses.json` cộng những gì đã đánh dấu), nhóm theo kỹ năng, link khoá.
- Lưới chuỗi ngày: 42 tuần × 7 ngày, màu theo trạng thái (xong / một phần / bỏ / nghỉ / thi thử).
- Kho tài liệu: hiển thị `resources.json` (PREP, ZIM, mục Bỏ qua).

### 4.6 Tuần (`#tuan`)
- Tuần hiện tại (thứ Hai – Chủ nhật): số ngày xong trên 6, unit xong, thẻ ôn, thẻ mới, lỗi mới, lỗi đóng, bài viết, độ chính xác trung bình bài luyện theo kỹ năng.
- 3 câu `weeklyQuestions` → lưu. Khối Review tuần (thứ Bảy) xong khi cả 3 câu có nội dung.
- Lịch sử các tuần, mới nhất trước.

### 4.7 Cài đặt (`#cai-dat`)
- Câu cam kết; giờ học sáng/tối (chỉ để hiển thị).
- "Đang đi làm": bật gợi ý chế độ Ngày đi làm trong khoảng thực tập.
- Ngày thi (mặc định 2027-10-02); đổi thì đếm ngược đổi theo, mốc giai đoạn giữ nguyên.
- Xuất dữ liệu (tải file `ielts-moi-ngay-YYYY-MM-DD.json`); Nhập dữ liệu (chọn file, xem trước số bản ghi, xác nhận ghi đè); Xoá tất cả (gõ `XOA` để xác nhận).
- Dòng nhắc: "Dữ liệu chỉ nằm trên trình duyệt này. Xuất file mỗi Chủ nhật."

## 5. Logic

### 5.1 Ngày
- Mọi ngày là chuỗi `YYYY-MM-DD` theo giờ Asia/Ho_Chi_Minh. `today()` = `new Intl.DateTimeFormat('en-CA', {timeZone: 'Asia/Ho_Chi_Minh'}).format(new Date())`. Cộng trừ ngày bằng `Date.UTC` trên chuỗi. Không dùng `toISOString()` cho "hôm nay".
- Tuần thứ N = floor(diffDays(week1Monday, d) / 7) + 1; trước `week1Monday` là Tuần 0.
- Thứ: 0 = Chủ nhật … 6 = thứ Bảy (`getUTCDay()` trên ngày UTC dựng từ chuỗi). Map sang khoá `mon`…`sun` của `weeklyRhythm`.

### 5.2 Sinh nhiệm vụ ngày: `buildDay(date, state, data)`
1. Ngoài khoảng [`start`, `exam.date`] → màn đặc biệt (4.1).
2. `phase` = giai đoạn chứa `date`; `mock` = mục trong `mocks` có `date` trùng.
3. Có `mock` → template `mock`. Không có: Chủ nhật → `rest`; thứ Bảy → `saturday`; thứ Hai–Sáu → `weekdayBuild` nếu `phase.dayKind == "build"`, `weekdayExam` nếu `"exam"`.
4. Chưa có câu cam kết trong Cài đặt → chèn khối `setup` lên đầu.
5. Giải từng khối:
   - `srs`: due = số thẻ có due ≤ date (tối đa `dailyReviewMax`). Chưa có thẻ nào → việc là "Tạo 15 thẻ đầu tiên từ unit Từ vựng đã học".
   - `base`: track = `weeklyRhythm[thứ].base`. Track đó hết unit → lấy track kế tiếp còn unit trong `baseFallback`; hết cả VOC, GRA, PRO → khối `mining`.
   - `skill`: track = `weeklyRhythm[thứ].skill` (thứ Bảy là `S`). Unit kế tiếp = unit đầu tiên chưa done và chưa skip, đi theo thứ tự `tracks[track].courses` (Cơ bản trước, Trung cấp sau) rồi theo `n` tăng dần. Khối ≥ 50' hiện 2 unit (unit thứ hai là "sau đó"); khối 25–30' hiện 1. Hết unit → `practice[track].build`.
   - Khi `phase.dayKind == "exam"` (GĐ3–GĐ4): khối `skill` thứ Hai–Sáu luôn là `practice[track].exam`; unit khoá học còn lại (nếu có) chuyển sang khối `skill` của thứ Bảy.
   - `speak`: mục `speakLadder` chứa `date`.
   - `log`, `review`, `errReview`, `weekly`, `nextWeek`, `mock`: lấy nhãn và `how` từ `blocks`.
6. Chế độ: `state.days[date].mode`, mặc định `full`. Nếu `date` nằm trong một `specialPeriods` có `forceMode` → ép chế độ đó. Với chế độ khác `full`, chỉ giữ các khối có trong `modes[mode].keep`, đúng thứ tự và số phút ghi ở đó. Khối `skill` ở chế độ Bận chỉ hiện 1 unit.
7. Trả về `{date, weekNo, phase, mode, forced, blocks: [{id, kind, label, minutes, skill, task, next, url, how, proofType, done}]}`.

Unit done = `done` trong `courses.json` HOẶC `state.units[courseId][n].done`; skip tương tự với `state.skips`.

### 5.3 Bằng chứng (`proofType`)

| proofType | Nhập | Hợp lệ khi |
| --- | --- | --- |
| cardsReviewed | tự đếm từ màn Thẻ từ | đã ôn ≥ min(due, 20), hoặc due = 0 và đã thêm ≥ 5 thẻ mới |
| unitsDone | chọn 1 hoặc 2 unit vừa xong + số cúp unit cuối (0–3, tuỳ chọn) | ≥ 1 unit |
| cardsAdded | tự đếm | thêm ≥ `minCards` thẻ trong ngày |
| score | `x/y` + dạng câu hỏi | y > 0; nếu x/y < 0.8 thì nhắc ghi lỗi |
| writing | số từ + band AI (tuỳ chọn) + Task 1 hay 2 | Task 1 ≥ 150 từ, Task 2 ≥ 250 từ; luyện đoạn văn ≥ 80 từ |
| note | một câu "điều mình nhận ra" | ≥ 10 ký tự |
| errorsLogged | tự đếm lỗi ghi hôm nay | ≥ 1 lỗi, hoặc tick "Hôm nay không có lỗi đáng ghi" |
| errorsReviewed | tự đếm | ≥ 5 lỗi được làm lại, hoặc không còn lỗi mở |
| weeklyReview | 3 câu trả lời | cả 3 có nội dung |
| mockScores | form 4.4 | đủ các phần trong `parts` |
| intention | câu cam kết | có "Sau khi" và một giờ cụ thể |
| check | tick | luôn hợp lệ |

- Lưu khối `unitsDone`: đánh dấu done đúng các unit kế tiếp theo thứ tự (unit thứ nhất rồi unit "sau đó"), ghi ngày.
- Trạng thái ngày: "xong" khi mọi khối của chế độ đã chọn xong; "một phần" khi có ít nhất 1 khối xong; "bỏ" khi không khối nào; Chủ nhật không thi thử là "nghỉ".

### 5.4 Thẻ từ (Leitner)
- Thẻ: `{id, front, back, example, source, box: 1..5 | "mastered", due, created, reviews, lapses}`.
- Thẻ mới: hộp 1, due = hôm nay. Nhớ: lên 1 hộp, due = hôm nay + `intervalsDaysByBox[hộp mới − 1]`; đang ở hộp 5 mà nhớ → `"mastered"`, due = hôm nay + 30. Quên: về hộp 1, due = ngày mai, `lapses + 1`.
- Mỗi ngày ôn tối đa 60 thẻ, thêm tối đa 15 thẻ mới (vượt thì cảnh báo, không chặn).

### 5.5 Điểm
- `overall = Math.floor((L + R + W + S) / 2 + 0.5) / 2`. Test bằng 5 ví dụ trong `scoring.overallExamples`.
- `rawToBand(skill, raw)`: dòng đầu tiên trong bảng có raw ≥ mốc; raw < 4 → 2.0. Luôn ghi "(ước lượng)".

### 5.6 Chuỗi ngày
- Đếm lùi từ hôm qua: ngày "xong" +1; ngày "nghỉ" bỏ qua; ngày "một phần" hoặc "bỏ" thì dừng. Hôm nay xong thì cộng thêm 1. Hôm nay chưa xong không làm mất chuỗi.
- Lưu kỷ lục chuỗi dài nhất.

## 6. Lưu trữ (localStorage, key `ielts.v1`)

```json
{
  "version": 1,
  "settings": {"intention": "", "slots": "", "working": false, "examDate": "2027-10-02", "theme": "auto"},
  "units": {"prep-20": {"4": {"done": true, "date": "2026-12-09", "cups": 2}}},
  "skips": {"prep-211": {"15": "2026-12-11"}},
  "days": {"2026-12-09": {"mode": "full", "blocks": {"srs": {"done": true, "proof": {}, "at": "2026-12-09 06:40"}}}},
  "cards": [],
  "reviewLog": {"2026-12-09": {"reviewed": 34, "added": 12}},
  "errors": [{"id": "", "date": "", "skill": "L", "type": "", "source": "", "what": "", "why": "", "fix": "", "okStreak": 0, "closed": false}],
  "mocks": {"M0": {"date": "2026-12-13", "L": 5.0, "R": 5.5, "W": 5.0, "S": 4.5, "raw": {"L": "17/40"}}},
  "extraMocks": [],
  "weeks": {"2026-12-14": {"answers": ["", "", ""], "savedAt": ""}},
  "bestStreak": 0
}
```

- `weeks` dùng ngày thứ Hai của tuần làm khoá.
- Ghi sau mỗi thao tác (debounce 300 ms), bọc try/catch; ghi lỗi → thanh báo "Chưa lưu được".
- Đổi cấu trúc → tăng `version` và viết `migrate(old)`; không xoá dữ liệu cũ khi migrate.
- Xuất/Nhập dùng đúng object trên. Nhập: kiểm tra `version`, hiện số thẻ, lỗi, ngày sẽ ghi đè, bắt xác nhận trong trang.

## 7. Thiết kế
- Hệ thiết kế chung của các trang dự án Career path:
  - Chữ: Newsreader (tiêu đề), Be Vietnam Pro (chữ thường 16–17px), JetBrains Mono (số, ngày, số phút). Tải từ Google Fonts.
  - Sáng: nền `#EFF2EE` · thẻ `#FAFBF8` · mực `#172B27` · phụ `#3C4E49` · mờ `#66756F` · kẻ `#D2DAD1` / `#E3E8E2` · nhấn `#A93C29`.
  - Tối: nền `#121715` · thẻ `#1A211E` · mực `#E3E9E3` · phụ `#BFC9C2` · mờ `#8B978F` · kẻ `#2C3733` / `#232C28` · nhấn `#D97A63`.
  - Màu kỹ năng (sáng / tối): Listening `#2C6675` / `#63A7B8` · Reading `#456C4E` / `#82B18C` · Writing `#47588A` / `#8797CB` · Speaking `#87582D` / `#CB9B67`. Từ vựng, Ngữ pháp, Phát âm dùng màu mực phụ.
  - Bo góc 3px, viền 1px, không đổ bóng, không gradient. Masthead nhỏ: "Dự án Career path · Phần 7".
- Theo `prefers-color-scheme`, có nút chuyển sáng/tối lưu trong `settings.theme`.
- Điện thoại trước: 375px không cuộn ngang; vùng bấm ≥ 44px; ô nhập chữ ≥ 16px (tránh iPhone tự phóng to).
- Khối kế tiếp cần làm: viền trái 3px màu kỹ năng. Khối xong: chữ mờ và dấu ✓. Khối chưa tới lượt: mờ nhẹ nhưng vẫn bấm được.
- Một chuyển động duy nhất: khối vừa xong thu gọn trong 200 ms; tắt khi `prefers-reduced-motion`.
- Không emoji, không huy hiệu, không điểm thưởng.

## 8. Ngày mẫu để kiểm thử (dữ liệu sạch, chưa đánh dấu gì)

| Ngày | Mong đợi |
| --- | --- |
| 2026-12-08 | Đếm ngược: bắt đầu sau 1 ngày |
| 2026-12-09 (T4) | Tuần 0 · Khởi động. Khối: Thiết lập; Ôn thẻ từ ("Tạo 15 thẻ đầu tiên…"); Nền tảng = Từ Vựng Cơ Bản Plus · Unit 4 · Nhà cửa; Kỹ năng = IELTS - Reading Cơ bản · Unit 1 · Kĩ năng Skimming (đang 1/6 phần), sau đó Unit 2; Nói = Shadowing 15 phút; Chốt ngày |
| 2026-12-10 (T5) | Nền tảng = Phát âm Cơ Bản Plus · Unit 1 · Chunking; Kỹ năng = IELTS Speaking Cơ bản Plus · Unit 1, sau đó Unit 3 |
| 2026-12-11 (T6) | Nền tảng = Ngữ pháp trung cấp · Unit 8 · Giới từ; Kỹ năng = IELTS Writing Cơ Bản Plus 2 · Unit 2 (đang 5/6 phần), sau đó Unit 6 (Phòng ảo Đề 1) |
| 2026-12-12 (T7) | Template thứ Bảy: Ôn thẻ từ 15', Kỹ năng Speaking 30' (1 unit), Làm lại câu sai 20', Review tuần 15', Xem lịch tuần sau 10' |
| 2026-12-13 (CN) | Thi thử M0 · ZIM Test 21 (đầu ra 5.5) |
| 2026-12-14 (T2) | Tuần 1 · GĐ1. Nền tảng = Từ vựng Unit 4; Kỹ năng = IELTS - Listening Cơ bản · Unit 2, sau đó Unit 3 |
| 2026-12-20 (CN) | Nghỉ |
| 2027-02-08 (T2) | Tết: ép chế độ Tối thiểu: Ôn thẻ từ 10' + Nói 5' |
| 2027-06-01 (T3) | GĐ3 (dayKind exam): Ôn thẻ từ 15', Kỹ năng = practice.W.exam 50', Chữa phần đề 30', Nói = Part 2 + Part 3 bấm giờ, Chốt ngày |
| 2027-09-05 (CN) | Thi thử M11 · PREP Recent Actual Test 8 |
| 2027-10-02 (T7) | Ngày thi thật |

Test hàm thêm: 5 ví dụ overall; `rawToBand('L', 30)` = 7.0, `('L', 32)` = 7.5, `('R', 33)` = 7.5, `('R', 29)` = 6.5; thẻ ở hộp 2 bấm Nhớ ngày 2026-12-10 → hộp 3, due 2026-12-14.

## 9. Mốc build (hết mỗi mốc dừng lại chờ Dũng xác nhận)
1. **Khung và dữ liệu**: index.html, CSS token, điều hướng hash, dates.js, đọc 3 file JSON, màn Lộ trình bản tĩnh (giai đoạn, tiến độ 11 khoá, kho tài liệu). Kiểm ở 375px, sáng và tối.
2. **Hôm nay**: plan.js `buildDay` + `node scripts/test-plan.mjs` chạy đủ ngày mẫu mục 8; giao diện khối, chế độ, bằng chứng unitsDone / note / check / errorsLogged; lưu bằng store.js.
3. **Thẻ từ**: srs.js + test; màn Thẻ từ; nối bằng chứng cardsReviewed và cardsAdded.
4. **Sổ lỗi và Thi thử**: score.js + test; form điểm, so với đường mục tiêu, luật điều chỉnh.
5. **Lộ trình đầy đủ và Tuần**: biểu đồ band, lưới chuỗi ngày, thống kê tuần, review tuần.
6. **Cài đặt, Xuất/Nhập, GitHub Pages**: README hướng dẫn mở trên điện thoại và thêm vào màn hình chính.

## 10. Xong khi
- Đủ 12 ngày mẫu ở mục 8 cho kết quả đúng; test điểm và Leitner chạy qua.
- Không lỗi console; không cuộn ngang ở 375px; đọc rõ ở cả sáng và tối.
- Xuất file → xoá dữ liệu → nhập lại → mọi thứ như cũ.
- Dũng mở được trên điện thoại qua link GitHub Pages và làm trọn một ngày học.
