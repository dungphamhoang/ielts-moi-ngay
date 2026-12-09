// Đọc và ghi tiến độ trên trình duyệt (localStorage). Tất cả nằm trong một khoá tên "ielts.v1".
// Phần cuối là Xuất, Nhập và Xoá tất cả của màn Cài đặt, kiểm bằng scripts/test-store.mjs.

import { isDate } from './dates.js';

const KEY = 'ielts.v1';
const VERSION = 1; // đổi cấu trúc dữ liệu thì tăng số này và viết thêm bước nâng dữ liệu cũ (SPEC mục 6)

// Tiến độ lúc chưa học gì. Khi có dữ liệu thì trông thế nào: xem SPEC mục 6.
export function emptyState() {
  return {
    version: VERSION,
    settings: { intention: '', slots: '', working: false, examDate: '2027-10-02', theme: 'auto' },
    units: {},       // unit đã học xong
    skips: {},       // unit bỏ qua
    days: {},        // từng ngày: chế độ và các khối đã xong
    cards: [],       // thẻ từ
    reviewLog: {},   // từng ngày: số thẻ đã ôn, số thẻ mới
    errors: [],      // sổ lỗi
    mocks: {},       // điểm thi thử theo lịch
    extraMocks: [],  // điểm thi thử ngoài lịch
    weeks: {},       // câu trả lời review tuần
    bestStreak: 0,   // chuỗi ngày dài nhất
  };
}

export function loadState() {
  let text = null;
  try {
    text = localStorage.getItem(KEY);
    return withDefaults(JSON.parse(text) ?? {});
  } catch (error) {
    console.error(error);
    if (text) localStorage.setItem(`${KEY}.hong`, text); // dữ liệu hỏng thì cất sang khoá khác, để còn cứu được
    return emptyState();
  }
}

// Thiếu mục nào thì lấy mục trống. Ví dụ dữ liệu lưu trước mốc 6 chưa có ngày thi trong settings.
function withDefaults(saved) {
  const empty = emptyState();
  return { ...empty, ...saved, settings: { ...empty.settings, ...saved.settings } };
}

let waiting = null; // tiến độ đang chờ ghi
let timer = 0;

// Ghi sau 0,3 giây. Trong lúc chờ mà có thay đổi nữa thì chỉ ghi một lần.
export function saveState(state) {
  waiting = state;
  clearTimeout(timer);
  timer = setTimeout(saveNow, 300);
}

// Ghi ngay. Không ghi được thì hiện thanh báo "Chưa lưu được".
export function saveNow() {
  if (!waiting) return;
  try {
    localStorage.setItem(KEY, JSON.stringify(waiting));
    waiting = null;
  } catch (error) {
    console.error(error);
  }
  document.getElementById('save-error').hidden = waiting === null;
}


// ===== XUẤT, NHẬP, XOÁ TẤT CẢ =====

// Nội dung file xuất: đúng object đang lưu, xuống dòng cho dễ đọc
export function exportText(state) {
  return JSON.stringify(state, null, 2);
}

// "ielts-moi-ngay-2026-12-13.json"
export function exportName(date) {
  return `ielts-moi-ngay-${date}.json`;
}

// Đọc file chọn để nhập. Đọc được thì trả về { state }, không thì trả về { error } kèm lý do.
export function readImport(text) {
  let saved;
  try {
    saved = JSON.parse(text);
  } catch {
    return { error: 'Không đọc được file này. Hãy chọn file ielts-moi-ngay-….json xuất từ màn Cài đặt.' };
  }
  if (typeof saved?.version !== 'number') return { error: 'File này không phải dữ liệu của IELTS mỗi ngày.' };
  if (saved.version > VERSION) return { error: 'File này xuất từ bản web mới hơn. Tải lại trang rồi nhập lại.' };

  // Mục nào có trong file thì phải đúng kiểu: thẻ là danh sách, ngày là bảng tra, chuỗi ngày là số, …
  const empty = emptyState();
  const broken = Object.keys(empty).find(key => key in saved && kindOf(saved[key]) !== kindOf(empty[key]));
  const state = withDefaults(saved);
  if (broken || !isDate(state.settings.examDate)) return { error: `File này bị hỏng ở mục ${broken ?? 'settings'}.` };
  return { state };
}

// "list" là danh sách, "object" là bảng tra, còn lại là "string", "number", "boolean", …
function kindOf(value) {
  if (Array.isArray(value)) return 'list';
  if (value === null) return 'null';
  return typeof value;
}

// Đếm để so trước khi ghi đè: số ngày đã học, ngày học gần nhất, số thẻ, số lỗi, số lần thi có điểm
export function countRecords(state) {
  const studied = Object.keys(state.days)
    .filter(date => Object.keys(state.days[date].blocks ?? {}).length > 0) // có ít nhất một khối đã xong
    .sort();
  return {
    days: studied.length,
    lastDay: studied.at(-1) ?? '',
    cards: state.cards.length,
    errors: state.errors.length,
    mocks: Object.keys(state.mocks).length,
  };
}

// Ghi đè cả dữ liệu bằng dữ liệu từ file nhập. Ghi được thì trả về true.
export function replaceState(next) {
  cancelSave();
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
    return true;
  } catch (error) {
    console.error(error);
    return false;
  }
}

// Xoá hết dữ liệu của web trên trình duyệt này, kể cả bản hỏng đã cất
export function clearAll() {
  cancelSave();
  localStorage.removeItem(KEY);
  localStorage.removeItem(`${KEY}.hong`);
}

// Bỏ lần ghi đang chờ, để dữ liệu cũ còn trong trang không ghi đè lên dữ liệu vừa nhập hay vừa xoá
function cancelSave() {
  clearTimeout(timer);
  waiting = null;
}
