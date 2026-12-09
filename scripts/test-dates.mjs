// Kiểm tra js/dates.js. Chạy: node scripts/test-dates.mjs

import { check, report } from './test-tools.mjs';
import { today, nowText, addDays, diffDays, weekday, mondayOf, weekDates, weekNo, shortDate, longDate, isDate } from '../js/dates.js';

// Hôm nay ở Việt Nam. Chữ Z ở cuối nghĩa là giờ UTC, giờ Việt Nam = UTC + 7.
check('6:15 sáng 14/12', today(new Date('2026-12-13T23:15:00Z')), '2026-12-14');
check('0:00 ngày 9/12', today(new Date('2026-12-08T17:00:00Z')), '2026-12-09');
check('23:59 ngày 9/12', today(new Date('2026-12-09T16:59:00Z')), '2026-12-09');
check('6:15 sáng ngày đầu năm', today(new Date('2026-12-31T23:15:00Z')), '2027-01-01');
check('ngày giờ lúc 6:15 sáng', nowText(new Date('2026-12-13T23:15:00Z')), '2026-12-14 06:15');
check('ngày giờ lúc nửa đêm', nowText(new Date('2026-12-08T17:00:00Z')), '2026-12-09 00:00');
check('ngày giờ buổi tối', nowText(new Date('2026-12-09T13:05:00Z')), '2026-12-09 20:05');

// Cộng trừ ngày
check('cộng qua tháng', addDays('2027-02-28', 1), '2027-03-01');
check('cộng qua năm', addDays('2026-12-31', 1), '2027-01-01');
check('lùi qua năm', addDays('2027-01-01', -1), '2026-12-31');
check('tháng 2 năm nhuận', addDays('2028-02-28', 1), '2028-02-29');

// Đếm ngày
check('từ 9/12 tới ngày thi', diffDays('2026-12-09', '2027-10-02'), 297);
check('từ 14/12 tới ngày thi', diffDays('2026-12-14', '2027-10-02'), 292);
check('cùng một ngày', diffDays('2026-12-09', '2026-12-09'), 0);
check('đếm ngược về hôm qua', diffDays('2026-12-09', '2026-12-08'), -1);

// Thứ trong tuần
check('13/12/2026 là Chủ nhật', weekday('2026-12-13'), 0);
check('14/12/2026 là thứ Hai', weekday('2026-12-14'), 1);
check('ngày thi là thứ Bảy', weekday('2027-10-02'), 6);

// Tuần thứ mấy
check('1/12 vẫn là Tuần 0', weekNo('2026-12-01', '2026-12-14'), 0);
check('13/12 là Tuần 0', weekNo('2026-12-13', '2026-12-14'), 0);
check('14/12 là Tuần 1', weekNo('2026-12-14', '2026-12-14'), 1);
check('20/12 là Tuần 1', weekNo('2026-12-20', '2026-12-14'), 1);
check('21/12 là Tuần 2', weekNo('2026-12-21', '2026-12-14'), 2);
check('ngày thi là Tuần 42', weekNo('2027-10-02', '2026-12-14'), 42);

// Chữ hiện trên màn hình
check('ngày ngắn', shortDate('2026-12-09'), '9/12');
check('ngày ngắn có năm', shortDate('2027-03-07', true), '7/3/2027');
check('ngày kèm thứ', longDate('2026-12-09'), 'Thứ Tư 9/12');

// Tuần tính từ thứ Hai tới Chủ nhật
check('thứ Tư 9/12: thứ Hai là 7/12', mondayOf('2026-12-09'), '2026-12-07');
check('Chủ nhật 13/12 vẫn thuộc tuần 7/12', mondayOf('2026-12-13'), '2026-12-07');
check('thứ Hai là chính nó', mondayOf('2026-12-14'), '2026-12-14');
check('tuần vắt qua năm mới', mondayOf('2027-01-03'), '2026-12-28');
check('bảy ngày của một tuần', [weekDates('2026-12-28')[0], weekDates('2026-12-28')[6]], ['2026-12-28', '2027-01-03']);

// Chuỗi ngày đúng dạng
check('ngày đúng dạng', isDate('2026-12-09'), true);
for (const text of ['2026-12-9', '20277-10-02', '9/12/2026', '', undefined]) check(`"${text}" không phải ngày`, isDate(text), false);

report('test-dates');
