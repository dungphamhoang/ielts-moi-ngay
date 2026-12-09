# Dự án: IELTS mỗi ngày — web học IELTS 5.0 → 7.0 của Dũng

File này là lời dặn cố định cho Claude Code. Đọc hết, rồi đọc `SPEC.md` và 3 file trong `data/`, trước khi làm bất cứ việc gì.

## Vì sao làm
- Người dùng duy nhất: Phạm Hoàng Dũng, sinh viên năm 3 UEL. IELTS hiện khoảng 5.0. Thi thật thứ Bảy 2/10/2027, mục tiêu overall 7.0 (Listening 7.5 · Reading 7.5 · Writing 6.5 · Speaking 6.5).
- Vấn đề cần giải: Dũng đã có đủ tài liệu (gói PREP Cơ bản + Trung cấp mua 11/2023, tài khoản ZIM) nhưng học dở dang: 3 năm mới xong 41/202 unit PREP, 8/10 lượt thi thử ZIM bỏ dở ở 0 điểm. Lý do Dũng tự nêu: ngại bắt đầu, ngợp không biết học gì trước, học mà không thấy tiến bộ, bận việc khác. Dũng sợ nhất Writing và Speaking.
- Web này không dạy tiếng Anh. Nó là bảng điều khiển: mỗi ngày nói đúng việc cần làm, mở thẳng bài trên PREP/ZIM, bắt nộp bằng chứng đầu ra, và cho thấy tiến bộ thật qua thi thử.
- Dũng phải hiểu và tự sửa được code: viết đơn giản, giải thích bằng tiếng Việt sau mỗi bước.

## Dữ liệu (đã chuẩn bị sẵn ngày 8/12/2026, đọc trực tiếp từ tài khoản của Dũng)
- `data/courses.json`: 11 khoá PREP, từng unit (số thứ tự, tên, loại), trạng thái tại 8/12/2026, link khoá, chuỗi khoá theo kỹ năng.
- `data/plan.json`: ngày bắt đầu, ngày thi, 5 giai đoạn, nhịp tuần, các khối học, khung ngày, 4 chế độ, Tết và thực tập, thang Speaking, bài luyện, 16 mốc thi thử, luật điều chỉnh, Leitner, quy tắc làm tròn band và bảng đổi số câu đúng.
- `data/resources.json`: link PREP/ZIM theo nhóm, số lượt đề ZIM đã dùng, mục nên bỏ qua.
- Quy tắc:
  - Không sửa nội dung 3 file này trừ khi Dũng yêu cầu. Không tự thêm unit, đề, link hay con số.
  - PREP và ZIM không có API công khai. Web chỉ mở link; không đăng nhập hộ, không cào dữ liệu, không nhúng iframe.
  - PREP không có link sâu tới từng unit: mở trang khoá rồi chỉ rõ "Unit n · tên unit".

## Phạm vi: làm đúng chừng này (chi tiết ở SPEC.md)
- Web tĩnh cho GitHub Pages, giống dự án `tra-cuu-kiem-ke-knk`: HTML + CSS + JavaScript thuần, không framework, không bước build.
- Lưu tiến độ bằng localStorage, có Xuất/Nhập file JSON để chuyển giữa điện thoại và laptop.
- Màn hình: Hôm nay · Thẻ từ · Sổ lỗi · Thi thử · Lộ trình · Tuần · Cài đặt.
- Đọc tốt trên điện thoại (375px) là ưu tiên số 1; tiếng Việt toàn bộ giao diện.
- Không làm: tài khoản, máy chủ, đồng bộ đám mây, AI chấm bài, thông báo đẩy, điểm thưởng hay huy hiệu. Muốn thêm gì thì hỏi Dũng trước.

## Cách làm việc
1. Bắt đầu ở plan mode: tóm tắt bằng tiếng Việt sẽ xây gì và kế hoạch mốc 1 (SPEC mục 9). Chưa viết code khi Dũng chưa đồng ý.
2. Làm từng mốc. Hết mỗi mốc: liệt kê thao tác thử bằng tay và kết quả mong đợi, chạy các test bằng node, rồi dừng chờ Dũng xác nhận.
3. Logic sinh nhiệm vụ ngày, Leitner và làm tròn band viết thành hàm thuần (không đụng DOM), có test trong `scripts/`.
4. Ngày giờ luôn theo Asia/Ho_Chi_Minh. Không dùng `toISOString()` để lấy "hôm nay" (Việt Nam là UTC+7: từ 0h đến 7h sáng giờ Việt Nam, giờ UTC vẫn là ngày hôm trước).
5. Trước khi báo xong một mốc: thử ở 375px và 1280px, console không lỗi, kiểm các ngày mẫu ở SPEC mục 8.
6. Hỏi Dũng trước khi tạo repo GitHub, commit hay push. Repo đề xuất: `ielts-moi-ngay` dưới tài khoản `dungphamhoang`, bật GitHub Pages từ nhánh `main`.

## Thiết kế
- Theo hệ thiết kế chung của các trang dự án Career path (mã màu, font ở SPEC mục 7). Masthead: "Dự án Career path · Phần 7".
- Gọn, yên, không emoji. Thông tin quan trọng nhất của màn Hôm nay (việc kế tiếp + nút mở bài) phải thấy ngay mà không cuộn trên điện thoại.
