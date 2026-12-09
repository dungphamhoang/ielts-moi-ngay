# IELTS mỗi ngày

Web học IELTS theo lộ trình 12/2026 – 10/2027, từ band 5.0 lên 7.0. Mỗi ngày web nói đúng việc cần làm, mở bài trên PREP hoặc ZIM, bắt nộp bằng chứng, và cho thấy tiến bộ qua các lần thi thử.

Web tĩnh, không có máy chủ, không có tài khoản. Tiến độ chỉ lưu trên trình duyệt đang dùng.

Link: https://dungphamhoang.github.io/ielts-moi-ngay/

## Dùng trên điện thoại

### iPhone

1. Mở link bằng Safari.
2. Bấm nút Chia sẻ (ô vuông có mũi tên lên; iOS mới có thể giấu nó trong nút ba chấm ở góc dưới).
3. Chọn **Thêm vào MH chính**, rồi bấm **Thêm**. Nếu có lựa chọn mở như ứng dụng web thì cứ để bật.
4. Từ đó mở web bằng biểu tượng trên màn hình chính.

Nên thêm vào màn hình chính trước khi bắt đầu học, vì:

- Safari tự xoá dữ liệu của trang nào không được mở trong 7 ngày dùng Safari. Web mở từ màn hình chính không bị xoá kiểu này.
- Web mở từ màn hình chính có thể không dùng chung dữ liệu với Safari. Nếu mở ra thấy trống trơn trong khi đã học vài ngày trên Safari: vào Safari, Cài đặt → Xuất dữ liệu; rồi mở web từ màn hình chính, Cài đặt → Nhập dữ liệu.
- Lần đầu bấm Mở PREP hoặc Mở ZIM từ màn hình chính, PREP hoặc ZIM có thể hỏi đăng nhập lại.

### Android

1. Mở link bằng Chrome.
2. Bấm nút ba chấm ở góc trên → **Thêm vào màn hình chính** → **Thêm**.

## Giữ dữ liệu an toàn

Không có tài khoản và không đồng bộ, nên xoá dữ liệu duyệt web, xoá web khỏi màn hình chính hay đổi máy là mất hết tiến độ. Vì vậy:

- **Mỗi Chủ nhật: Cài đặt → Xuất dữ liệu.** Máy tải về file `ielts-moi-ngay-YYYY-MM-DD.json`. Trên iPhone, file nằm trong ứng dụng Tệp, mục Tải về.
- Cất file ra ngoài điện thoại: gửi sang laptop bằng AirDrop, Zalo hay Google Drive.
- Chuyển sang máy khác: máy cũ Xuất dữ liệu; máy mới vào Cài đặt → Nhập dữ liệu → chọn file → xem số ngày, thẻ, lỗi trong file → **Ghi đè bằng file này**.
- Nhập là ghi đè toàn bộ, không gộp hai máy lại. Học trên máy nào thì xuất từ máy đó.

## Chạy thử trên máy tính

Mở Terminal ở thư mục dự án (macOS có sẵn Python 3):

```
python3 -m http.server 8000
```

Rồi mở http://localhost:8000. Mở thẳng file `index.html` thì trang không đọc được `data/*.json`.

Dữ liệu ở `localhost:8000` và ở link GitHub Pages là hai chỗ riêng, không lẫn vào nhau.

## Chạy test

Logic chọn việc mỗi ngày, thẻ từ Leitner, tính band và Xuất/Nhập đều có test trong `scripts/`. Cần cài Node (bản LTS ở nodejs.org), rồi chạy từng file:

```
node scripts/test-dates.mjs
node scripts/test-plan.mjs
node scripts/test-srs.mjs
node scripts/test-score.mjs
node scripts/test-week.mjs
node scripts/test-store.mjs
```

Mỗi file in ra "đúng cả N phép kiểm" là ổn. Có phép kiểm sai thì file in dòng "SAI: …" kèm kết quả đáng lẽ phải ra.

## Sửa web rồi cập nhật lên mạng

- Sửa bằng Claude Code: mở thư mục này trong app Claude, tab Code. `CLAUDE.md` và `SPEC.md` ghi sẵn mọi quy ước.
- Sửa xong: mở GitHub Desktop → Commit → Push origin. Khoảng một phút sau GitHub Pages có bản mới; trên điện thoại tải lại trang là thấy.
- Dữ liệu học trên trình duyệt không bị ảnh hưởng khi cập nhật web.

## Các file

- `index.html`: khung trang, 7 màn.
- `css/style.css`: màu, chữ, bố cục.
- `js/app.js`: khởi động, đổi màn, nền sáng tối.
- `js/dates.js`, `plan.js`, `progress.js`, `srs.js`, `score.js`, `proofs.js`, `store.js`: logic, không đụng tới trang.
- `js/ui-*.js`: từng màn.
- `data/`: dữ liệu lộ trình (xem dưới).
- `scripts/`: test.

## Dữ liệu (đọc từ tài khoản PREP và ZIM ngày 8/12/2026)

- `data/courses.json`: 11 khoá PREP, 202 unit, 41 unit đã học.
- `data/plan.json`: giai đoạn, nhịp tuần, khung ngày, 16 mốc thi thử, luật điều chỉnh, quy tắc tính band.
- `data/resources.json`: link PREP và ZIM, số lượt đề ZIM đã dùng, mục nên bỏ qua.

Ngày thi đổi trong Cài đặt, không cần sửa `plan.json`.
