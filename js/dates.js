// Ngày giờ. Trong cả web, mỗi ngày là một chuỗi dạng "2026-12-09" theo giờ Việt Nam.

const DAY_MS = 24 * 60 * 60 * 1000; // số mili giây trong một ngày
const WEEKDAY_NAMES = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];

// Hôm nay ở Việt Nam, dù máy đang đặt múi giờ nào
export function today(now = new Date()) {
  return nowText(now).slice(0, 10);
}

// Ngày và giờ lúc này ở Việt Nam, dạng "2026-12-09 06:40".
// Không dùng toISOString(): nó theo giờ UTC, nên từ 0h tới 7h sáng sẽ ra ngày hôm qua.
export function nowText(now = new Date()) {
  const format = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh', hourCycle: 'h23',
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
  });
  const parts = {};
  for (const { type, value } of format.formatToParts(now)) parts[type] = value;
  return `${parts.year}-${parts.month}-${parts.day} ${parts.hour}:${parts.minute}`;
}

// Cộng n ngày. Muốn lùi lại thì cho n là số âm.
export function addDays(date, n) {
  const d = new Date(toMs(date) + n * DAY_MS);
  const twoDigits = number => String(number).padStart(2, '0');
  return `${d.getUTCFullYear()}-${twoDigits(d.getUTCMonth() + 1)}-${twoDigits(d.getUTCDate())}`;
}

// Từ ngày from tới ngày to là mấy ngày. Ngày to nằm trước thì ra số âm.
export function diffDays(from, to) {
  return (toMs(to) - toMs(from)) / DAY_MS;
}

// 0 là Chủ nhật, 1 là thứ Hai, …, 6 là thứ Bảy
export function weekday(date) {
  return new Date(toMs(date)).getUTCDay();
}

// Thứ Hai của tuần chứa ngày date. Một tuần tính từ thứ Hai tới Chủ nhật.
export function mondayOf(date) {
  return addDays(date, -((weekday(date) + 6) % 7)); // thứ Hai lùi 0 ngày, thứ Ba lùi 1 ngày, …, Chủ nhật lùi 6 ngày
}

// Bảy ngày của tuần bắt đầu từ thứ Hai monday
export function weekDates(monday) {
  return [0, 1, 2, 3, 4, 5, 6].map(n => addDays(monday, n));
}

// Tuần thứ mấy của lộ trình. Trước thứ Hai của Tuần 1 thì là Tuần 0.
export function weekNo(date, week1Monday) {
  return Math.max(0, Math.floor(diffDays(week1Monday, date) / 7) + 1);
}

// Chuỗi có đúng dạng "2026-12-09" không
export function isDate(text) {
  return /^\d{4}-\d{2}-\d{2}$/.test(text);
}

// "2026-12-09" thành "9/12", hoặc "9/12/2026" khi cần cả năm
export function shortDate(date, withYear = false) {
  const [year, month, day] = date.split('-').map(Number);
  return withYear ? `${day}/${month}/${year}` : `${day}/${month}`;
}

// "2026-12-09" thành "Thứ Tư 9/12"
export function longDate(date) {
  return `${WEEKDAY_NAMES[weekday(date)]} ${shortDate(date)}`;
}

// Đổi chuỗi ngày sang mili giây để cộng trừ được. Tháng trong JavaScript đếm từ 0 nên phải trừ 1.
function toMs(date) {
  const [year, month, day] = date.split('-').map(Number);
  return Date.UTC(year, month - 1, day);
}
