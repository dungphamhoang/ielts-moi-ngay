// Kiểm tra phần Xuất, Nhập của js/store.js. Chạy: node scripts/test-store.mjs

import { check, report } from './test-tools.mjs';
import { emptyState, exportText, exportName, readImport, countRecords } from '../js/store.js';


// ===== ĐỒ NGHỀ CHO TEST =====

// Tiến độ có đủ các loại dữ liệu, giống ví dụ ở SPEC mục 6
function sampleState() {
  const state = emptyState();
  state.settings.intention = 'Sau khi ăn sáng, mình học ở bàn học lúc 6:15';
  state.settings.slots = 'Sáng 6:15, tối 20:30';
  state.settings.examDate = '2027-10-16';
  state.units = { 'prep-20': { 4: { done: true, date: '2026-12-09', cups: 2 } } };
  state.skips = { 'prep-211': { 15: '2026-12-11' } };
  state.days = {
    '2026-12-09': { mode: 'full', blocks: { srs: { done: true, proof: {}, at: '2026-12-09 06:40' } } },
    '2026-12-10': { mode: 'busy', blocks: {} }, // mới chọn chế độ, chưa xong khối nào: không tính là ngày đã học
    '2026-12-11': { mode: 'min', blocks: { speak: { done: true, proof: {}, at: '2026-12-11 21:00' } } },
  };
  state.cards = [{ id: 'c1', front: 'mitigate', back: 'giảm nhẹ', box: 1, due: '2026-12-10', created: '2026-12-09', reviews: 0, lapses: 0 }];
  state.reviewLog = { '2026-12-09': { reviewed: 0, added: 1 } };
  state.errors = [{ id: 'e1', date: '2026-12-09', skill: 'L', type: 'Nghe sót', what: 'Sai số', fix: 'Nghe lại', redos: [], okStreak: 0, closed: false }];
  state.mocks = { M0: { L: 5, R: 5.5, W: 5, S: 4.5, raw: { L: '17/40' } } };
  state.weeks = { '2026-12-14': { answers: ['a', 'b', 'c'], savedAt: '2026-12-19 21:00' } };
  state.bestStreak = 3;
  return state;
}

const errorOf = text => readImport(text).error ?? '';


// ===== XUẤT =====

check('tên file xuất', exportName('2026-12-13'), 'ielts-moi-ngay-2026-12-13.json');
check('settings đúng các mục ở SPEC mục 6', Object.keys(emptyState().settings), ['intention', 'slots', 'working', 'examDate', 'theme']);
check('ngày thi mặc định', emptyState().settings.examDate, '2027-10-02');


// ===== XUẤT RỒI NHẬP LẠI: MỌI THỨ NHƯ CŨ =====

const sample = sampleState();
const imported = readImport(exportText(sample));
check('nhập lại: không báo lỗi', errorOf(exportText(sample)), '');
check('nhập lại: dữ liệu như cũ', imported.state, sample);
check('nhập lại rồi xuất: file như cũ', exportText(imported.state), exportText(sample));
check('nhập dữ liệu trống', readImport(exportText(emptyState())).state, emptyState());


// ===== FILE CŨ THIẾU MỤC =====

// File lưu trước mốc 6: settings chưa có ngày thi, chưa có mục weeks
const old = sampleState();
delete old.settings.examDate;
delete old.weeks;
const fromOld = readImport(JSON.stringify(old)).state;
check('file cũ: ngày thi lấy mặc định', fromOld.settings.examDate, '2027-10-02');
check('file cũ: giữ câu cam kết', fromOld.settings.intention, sample.settings.intention);
check('file cũ: thêm mục weeks trống', fromOld.weeks, {});
check('file cũ: giữ thẻ', fromOld.cards, sample.cards);


// ===== FILE KHÔNG NHẬP ĐƯỢC =====

const NOT_JSON = 'Không đọc được file này. Hãy chọn file ielts-moi-ngay-….json xuất từ màn Cài đặt.';
const NOT_OURS = 'File này không phải dữ liệu của IELTS mỗi ngày.';
check('không phải JSON', errorOf('abc'), NOT_JSON);
check('file trống', errorOf(''), NOT_JSON);
check('JSON là danh sách', errorOf('[]'), NOT_OURS);
check('JSON là null', errorOf('null'), NOT_OURS);
check('thiếu version', errorOf('{"cards": []}'), NOT_OURS);
check('version là chữ', errorOf('{"version": "1"}'), NOT_OURS);
check('bản mới hơn', errorOf('{"version": 2}'), 'File này xuất từ bản web mới hơn. Tải lại trang rồi nhập lại.');

const broken = (key, value) => errorOf(JSON.stringify({ ...sampleState(), [key]: value }));
check('thẻ không phải danh sách', broken('cards', {}), 'File này bị hỏng ở mục cards.');
check('ngày là danh sách', broken('days', []), 'File này bị hỏng ở mục days.');
check('settings là null', broken('settings', null), 'File này bị hỏng ở mục settings.');
check('chuỗi ngày là chữ', broken('bestStreak', '3'), 'File này bị hỏng ở mục bestStreak.');
check('ngày thi sai dạng', broken('settings', { ...sample.settings, examDate: 'abc' }), 'File này bị hỏng ở mục settings.');
check('file hỏng thì không có dữ liệu', 'state' in readImport('{"version": 2}'), false);


// ===== ĐẾM TRƯỚC KHI GHI ĐÈ =====

check('đếm tiến độ mẫu', countRecords(sample), { days: 2, lastDay: '2026-12-11', cards: 1, errors: 1, mocks: 1 });
check('đếm tiến độ trống', countRecords(emptyState()), { days: 0, lastDay: '', cards: 0, errors: 0, mocks: 0 });

report('test-store');
