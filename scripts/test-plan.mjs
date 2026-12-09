// Kiểm tra js/plan.js, js/progress.js và js/proofs.js. Chạy: node scripts/test-plan.mjs

import { check, report, readData } from './test-tools.mjs';
import { addDays, diffDays } from '../js/dates.js';
import { buildDay, modeChoices, nextUnits, countDone, dayKind, findPhase, weekTitle, planWithExam, examDateError } from '../js/plan.js';
import {
  setMode, finishBlock, undoBlock, skipUnit, unskipUnit, addError, redoError, deleteError,
  dayStatus, dayOutput, streak, skippedOn,
} from '../js/progress.js';
import { proofOf } from '../js/proofs.js';
import { emptyState } from '../js/store.js';

const data = await readData();
const { plan, courses } = data;


// ===== ĐỒ NGHỀ CHO TEST =====

// Chưa học gì nhưng đã có câu cam kết, nên không còn khối Thiết lập
function readyState() {
  const state = emptyState();
  state.settings.intention = 'Sau khi ăn sáng, mình học lúc 6:15';
  return state;
}

const blockOf = (day, id) => day.blocks.find(block => block.id === id);

// Viết gọn các khối của một ngày: "Ôn thẻ từ 15', Nền tảng 30'"
const listOf = day => day.blocks.map(block => `${block.label} ${block.minutes}'`).join(', ');

// Làm xong một khối như Dũng làm: khối có unit thì học xong unitCount unit
function finish(state, date, id, unitCount = 1) {
  const block = blockOf(buildDay(date, state, data), id);
  const units = block.units.slice(0, unitCount).map(({ course, n }) => ({ course: course.id, n }));
  finishBlock(state, date, block, units.length > 0 ? { units } : {}, `${date} 20:00`);
}

function finishAll(state, date) {
  for (const { id } of buildDay(date, state, data).blocks) finish(state, date, id);
}

// Đánh dấu đã học hết mọi unit của một môn
function finishTrack(state, track) {
  for (const { course, n } of nextUnits(track, 999, state, courses)) {
    state.units[course.id] ??= {};
    state.units[course.id][n] = { done: true, date: '2026-12-09' };
  }
}


// ===== 12 NGÀY MẪU Ở SPEC MỤC 8 =====

let day = buildDay('2026-12-08', emptyState(), data);
check('8/12: chưa bắt đầu', day.kind, 'before');
check('8/12: bắt đầu sau 1 ngày', diffDays(day.date, plan.start), 1);

day = buildDay('2026-12-09', emptyState(), data);
check('9/12: giai đoạn', day.phase.name, 'Tuần 0 · Khởi động');
check('9/12: các khối', listOf(day), "Thiết lập 10', Ôn thẻ từ 15', Nền tảng 30', Kỹ năng của ngày 50', Nói không áp lực 15', Chốt ngày 10'");
check('9/12: thẻ từ', blockOf(day, 'srs').task, 'Tạo 15 thẻ đầu tiên từ unit Từ vựng đã học');
check('9/12: nền tảng', blockOf(day, 'base').task, 'Từ Vựng Cơ Bản Plus · Unit 4 · Nhà cửa');
check('9/12: nền tảng chỉ 1 unit', blockOf(day, 'base').next, '');
check('9/12: kỹ năng', blockOf(day, 'skill').task, 'IELTS - Reading Cơ bản · Unit 1 · Kĩ năng Skimming (đang 1/6 phần)');
check('9/12: kỹ năng, sau đó', blockOf(day, 'skill').next, 'Unit 2 · Kĩ năng Scanning');
check('9/12: link khoá', blockOf(day, 'skill').url, 'https://app.prepedu.com/vi/course-details/42');
check('9/12: nói', blockOf(day, 'speak').task, 'Shadowing 15 phút');

day = buildDay('2026-12-10', readyState(), data);
check('10/12: nền tảng', blockOf(day, 'base').task, 'Phát âm Cơ Bản Plus · Unit 1 · Chunking');
check('10/12: kỹ năng', blockOf(day, 'skill').task, 'IELTS Speaking Cơ bản Plus · Unit 1 · Các tiêu chí chấm và đánh giá IELTS Speaking');
check('10/12: kỹ năng, sau đó', blockOf(day, 'skill').next, 'Unit 3 · Chủ đề: Giới thiệu bản thân');

day = buildDay('2026-12-11', readyState(), data);
check('11/12: nền tảng', blockOf(day, 'base').task, 'Ngữ pháp trung cấp · Unit 8 · Giới từ');
check('11/12: kỹ năng', blockOf(day, 'skill').task, 'IELTS Writing Cơ Bản Plus 2 · Unit 2 · Cấu trúc của câu (đang 5/6 phần)');
check('11/12: kỹ năng, sau đó', blockOf(day, 'skill').next, 'Unit 6 · Phòng ảo Writing Prep AI - Đề 1: Biểu đồ xu hướng');
check('11/12: có ghi chú Phòng ảo', blockOf(day, 'skill').notes.map(note => note.slice(0, 11)), ['Phòng ảo AI']);

day = buildDay('2026-12-12', readyState(), data);
check('12/12: khung thứ Bảy', listOf(day), "Ôn thẻ từ 15', Kỹ năng của ngày 30', Làm lại câu sai 20', Review tuần 15', Xem lịch tuần sau 10'");
check('12/12: kỹ năng Speaking', blockOf(day, 'skill').skill, 'S');
check('12/12: chỉ 1 unit', blockOf(day, 'skill').units.length, 1);

day = buildDay('2026-12-13', emptyState(), data);
check('13/12: ngày thi thử', day.kind, 'mock');
check('13/12: đề M0', day.mock.id, 'M0');
check('13/12: một khối', day.blocks.map(block => block.task), ['ZIM Test 21 (đầu ra 5.5)']);

day = buildDay('2026-12-14', readyState(), data);
check('14/12: Tuần 1', day.weekNo, 1);
check('14/12: giai đoạn', day.phase.name, 'GĐ1 · Xây nền');
check('14/12: nền tảng', blockOf(day, 'base').task, 'Từ Vựng Cơ Bản Plus · Unit 4 · Nhà cửa');
check('14/12: kỹ năng', blockOf(day, 'skill').task, 'IELTS - Listening Cơ bản · Unit 2 · Các phương pháp dự đoán câu trả lời');
check('14/12: kỹ năng, sau đó', blockOf(day, 'skill').next, 'Unit 3 · Kĩ năng ghi chú');

day = buildDay('2026-12-20', emptyState(), data);
check('20/12: nghỉ', [day.kind, day.blocks.length], ['rest', 0]);

day = buildDay('2027-02-08', emptyState(), data);
check('8/2: ép chế độ vì Tết', [day.mode, day.forced.id], ['min', 'tet']);
check('8/2: hai khối', listOf(day), "Ôn thẻ từ 10', Nói không áp lực 5'");

day = buildDay('2027-06-01', readyState(), data);
check('1/6: giai đoạn luyện đề', day.phase.dayKind, 'exam');
check('1/6: các khối', listOf(day), "Ôn thẻ từ 15', Kỹ năng của ngày 50', Chữa phần đề 30', Nói không áp lực 15', Chốt ngày 10'");
check('1/6: kỹ năng là bài luyện Writing', blockOf(day, 'skill').task, plan.practice.W.exam.label);
check('1/6: nói', blockOf(day, 'speak').task, 'Part 2 + Part 3 bấm giờ');

day = buildDay('2027-09-05', readyState(), data);
check('5/9: đề M11', day.mock.id, 'M11');
check('5/9: tên đề', day.blocks[0].task, 'PREP Recent Actual Test 8 + Writing + Speaking');

check('2/10: ngày thi thật', buildDay('2027-10-02', emptyState(), data).kind, 'exam');
check('3/10: đã qua ngày thi', buildDay('2027-10-03', emptyState(), data).kind, 'after');


// ===== CẢ LỘ TRÌNH =====

// Không ngày nào, chế độ nào bị lỗi hay thiếu việc: mọi khối đều có nhãn, số phút và cách làm
for (const mode of Object.keys(plan.modes)) {
  const badDays = [];
  for (let date = plan.start; date < plan.exam.date; date = addDays(date, 1)) {
    const aState = emptyState();
    setMode(aState, date, mode);
    const { kind, blocks } = buildDay(date, aState, data);
    const isFine = blocks.every(block => block.label && block.minutes > 0 && block.how);
    if (!isFine || (kind !== 'rest' && blocks.length === 0)) badDays.push(date);
  }
  check(`chế độ ${mode}: ngày nào cũng có việc`, badDays, []);
}


// ===== NGÀY THI ĐỔI TRONG CÀI ĐẶT =====

const moved = date => ({ ...data, plan: planWithExam(plan, date) });
const later = moved('2027-10-16');   // dời muộn 2 tuần
const earlier = moved('2027-09-18'); // dời sớm 2 tuần
const onMock = moved('2027-09-26');  // trùng ngày thi thử tổng duyệt M14
const ids = ({ plan: { mocks } }) => mocks.map(mock => mock.id).join(' ');

check('giữ ngày thi: kế hoạch như plan.json', planWithExam(plan, '2027-10-02'), plan);
check('đổi ngày thi không sửa plan.json', [plan.exam.date, plan.mocks.length, plan.mocks.at(-1).date], ['2027-10-02', 16, '2027-10-02']);

// Dời muộn: những ngày thêm sau 2/10 vẫn là GĐ4, học như tuần trước đó
const sameAsWeekBefore = date => listOf(buildDay(date, readyState(), later)) === listOf(buildDay(addDays(date, -7), readyState(), data));
check('dời muộn: ngày thi mới', dayKind('2027-10-16', later.plan), 'exam');
check('dời muộn: buổi thi thật dời theo', buildDay('2027-10-16', readyState(), later).mock.title, 'IELTS Academic · thi thật');
check('dời muộn: sau ngày thi mới', dayKind('2027-10-17', later.plan), 'after');
check('dời muộn: thứ Bảy 2/10 thành ngày học', [dayKind('2027-10-02', later.plan), sameAsWeekBefore('2027-10-02')], ['study', true]);
check('dời muộn: thứ Ba 5/10 học như thứ Ba tuần trước', sameAsWeekBefore('2027-10-05'), true);
check('dời muộn: 5/10 vẫn là GĐ4', buildDay('2027-10-05', readyState(), later).phase.name, 'GĐ4 · Về đích');
check('dời muộn: tên tuần', weekTitle('2027-10-11', later.plan), 'Tuần 44 · GĐ4 · Về đích');
check('dời muộn: Nói theo bậc cuối', blockOf(buildDay('2027-10-05', readyState(), later), 'speak').task, 'Part 2 + Part 3 bấm giờ');
check('dời muộn: giữ đủ 16 lần thi', later.plan.mocks.length, 16);

// Dời sớm: các lần thi thử sau ngày thi bị bỏ
check('dời sớm: ngày thi mới', dayKind('2027-09-18', earlier.plan), 'exam');
check('dời sớm: ngày thi thử cũ thành sau ngày thi', dayKind('2027-09-19', earlier.plan), 'after');
check('dời sớm: bỏ M13, M14', ids(earlier), 'M0 M1 M2 M3 M4 M5 M6 M7 M8 M9 M10 M11 M12 EXAM');
check('dời sớm: trước ngày thi vẫn là GĐ4', findPhase(earlier.plan, '2027-09-17').name, 'GĐ4 · Về đích');
check('dời sớm: sau ngày thi không còn giai đoạn', findPhase(earlier.plan, '2027-09-25'), null);

// Trùng ngày một lần thi thử: ngày đó là ngày thi thật
check('trùng ngày thi thử: là ngày thi', [dayKind('2027-09-26', onMock.plan), buildDay('2027-09-26', readyState(), onMock).mock.id], ['exam', 'EXAM']);
check('trùng ngày thi thử: bỏ M14', ids(onMock).includes('M14'), false);

// Cả lộ trình với ngày thi mới: không ngày nào bị lỗi
for (const aData of [later, earlier, onMock]) {
  const badDays = [];
  for (let date = plan.start; date <= aData.plan.exam.date; date = addDays(date, 1)) {
    const day = buildDay(date, readyState(), aData);
    if (day.kind === 'study') modeChoices(day, readyState(), aData.plan);
    if (day.blocks.some(block => !(block.label && block.minutes > 0 && block.how))) badDays.push(date);
  }
  check(`thi ngày ${aData.plan.exam.date}: ngày nào cũng ổn`, badDays, []);
}

// Ngày gõ trong Cài đặt
check('ngày thi hợp lệ', examDateError('2027-10-16', '2026-12-09'), '');
check('ngày thi là hôm nay', examDateError('2026-12-09', '2026-12-09'), '');
check('ngày thi trước hôm nay', examDateError('2026-12-08', '2026-12-09'), 'Ngày thi phải từ hôm nay trở đi.');
check('ngày thi trống', examDateError('', '2026-12-09'), 'Chọn một ngày.');
check('ngày thi năm 5 chữ số', examDateError('20277-10-02', '2026-12-09'), 'Chọn một ngày.');
check('ngày thi trong 2 năm', examDateError('2028-06-01', '2026-12-09'), '');
check('ngày thi quá 2 năm', examDateError('2028-12-31', '2026-12-09'), 'Ngày thi phải trong vòng 2 năm tới.');


// ===== CHẾ ĐỘ =====

let state = readyState();
setMode(state, '2026-12-14', 'busy');
day = buildDay('2026-12-14', state, data);
check('Bận: hai khối', listOf(day), "Ôn thẻ từ 15', Kỹ năng của ngày 25'");
check('Bận: kỹ năng chỉ 1 unit', blockOf(day, 'skill').units.length, 1);

setMode(state, '2026-12-19', 'min');
check('Tối thiểu vào thứ Bảy', listOf(buildDay('2026-12-19', state, data)), "Ôn thẻ từ 10', Nói không áp lực 5'");
check('Chế độ Tối thiểu không có khối Thiết lập', buildDay('2027-02-08', emptyState(), data).blocks.length, 2);

const minutesOf = (date, aState) => modeChoices(buildDay(date, aState, data), aState, plan).map(mode => `${mode.label} ${mode.minutes}`);
check('số phút ngày thường', minutesOf('2026-12-14', state), ['Đủ 120', 'Bận 40', 'Tối thiểu 15']);
check('số phút thứ Bảy', minutesOf('2026-12-12', state), ['Đủ 90', 'Bận 40', 'Tối thiểu 15']);
check('chưa đi làm thì không có Ngày đi làm', minutesOf('2027-06-01', state).length, 3);
state.settings.working = true;
check('đang đi làm, trong kỳ thực tập', minutesOf('2027-06-01', state), ['Đủ 120', 'Bận 40', 'Tối thiểu 15', 'Ngày đi làm 90']);
check('đang đi làm, ngoài kỳ thực tập', minutesOf('2027-05-04', state).length, 3);


// ===== UNIT KẾ TIẾP =====

// Học xong thì con trỏ tới unit sau, khối đã xong vẫn hiện unit vừa học
state = readyState();
finish(state, '2026-12-14', 'skill', 2);
day = buildDay('2026-12-14', state, data);
check('khối xong vẫn hiện unit vừa học', day.blocks.find(block => block.id === 'skill').units.map(unit => unit.n), [2, 3]);
check('tuần sau tới Unit 4', blockOf(buildDay('2026-12-21', state, data), 'skill').units.map(unit => unit.n), [4, 5]);
check('khoá Listening Cơ bản tăng lên 3 unit', countDone(courses.courses.find(course => course.id === 'prep-49'), state), 3);

undoBlock(state, '2026-12-14', 'skill');
check('bỏ đánh dấu thì quay lại Unit 2', blockOf(buildDay('2026-12-14', state, data), 'skill').units.map(unit => unit.n), [2, 3]);

// Unit đang làm dở, học xong thì hết chữ "đang"
finish(state, '2026-12-09', 'skill');
check('unit xong không còn chữ đang làm dở', blockOf(buildDay('2026-12-09', state, data), 'skill').task, 'IELTS - Reading Cơ bản · Unit 1 · Kĩ năng Skimming');

// Bỏ qua unit
state = readyState();
skipUnit(state, '2026-12-14', 'prep-20', 4);
check('bỏ qua Unit 4 thì tới Unit 5', blockOf(buildDay('2026-12-14', state, data), 'base').task, 'Từ Vựng Cơ Bản Plus · Unit 5 · Mini Test 1');
check('danh sách bỏ qua trong ngày', skippedOn('2026-12-14', state), [{ course: 'prep-20', n: 4 }]);
unskipUnit(state, 'prep-20', 4);
check('lấy lại Unit 4', blockOf(buildDay('2026-12-14', state, data), 'base').units[0].n, 4);

// Hết khoá Cơ bản thì sang Trung cấp
state = readyState();
for (const n of [2, 3, 4, 5, 6, 7, 8]) skipUnit(state, '2026-12-09', 'prep-49', n);
day = buildDay('2026-12-14', state, data);
check('unit cuối của khoá Cơ bản', blockOf(day, 'skill').task, 'IELTS - Listening Cơ bản · Unit 9 · Kiểm tra cuối khoá Listening');
check('sau đó là khoá Trung cấp', blockOf(day, 'skill').next, 'IELTS Listening Trung cấp · Unit 4 · Dạng bài trả lời câu hỏi ngắn');

// Hết môn nền tảng thì tới môn dự phòng, hết nữa thì Sentence mining
state = readyState();
finishTrack(state, 'PRO');
check('hết Phát âm thì học Từ vựng', blockOf(buildDay('2026-12-17', state, data), 'base').task, 'Từ Vựng Cơ Bản Plus · Unit 4 · Nhà cửa');
finishTrack(state, 'VOC');
check('hết cả Từ vựng thì học Ngữ pháp', blockOf(buildDay('2026-12-17', state, data), 'base').task, 'Ngữ pháp trung cấp · Unit 8 · Giới từ');
finishTrack(state, 'GRA');
day = buildDay('2026-12-17', state, data);
check('hết cả ba thì Sentence mining', [blockOf(day, 'base').kind, blockOf(day, 'base').proofType], ['mining', 'cardsAdded']);
check('Sentence mining cần 8 thẻ', blockOf(day, 'base').minCards, 8);

// Hết khoá kỹ năng thì làm bài luyện
finishTrack(state, 'L');
check('hết Listening thì luyện theo dạng', blockOf(buildDay('2026-12-14', state, data), 'skill').task, plan.practice.L.build.label);

// GĐ3: unit còn lại dồn vào thứ Bảy, Speaking trước rồi tới các kỹ năng khác
state = readyState();
check('thứ Bảy GĐ3 học unit Speaking còn lại', blockOf(buildDay('2027-06-05', state, data), 'skill').skill, 'S');
finishTrack(state, 'S');
check('hết Speaking thì tới Listening', blockOf(buildDay('2027-06-05', state, data), 'skill').skill, 'L');
for (const track of ['L', 'R', 'W']) finishTrack(state, track);
check('hết mọi unit thì luyện Speaking', blockOf(buildDay('2027-06-05', state, data), 'skill').task, plan.practice.S.exam.label);


// ===== TRẠNG THÁI NGÀY VÀ CHUỖI NGÀY =====

state = readyState();
check('chưa làm gì', dayStatus('2026-12-09', state, data), 'missed');
finish(state, '2026-12-09', 'srs');
check('làm một khối', dayStatus('2026-12-09', state, data), 'partial');
finishAll(state, '2026-12-09');
check('làm hết', dayStatus('2026-12-09', state, data), 'done');
check('Chủ nhật nghỉ', dayStatus('2026-12-20', state, data), 'rest');
check('trước ngày bắt đầu', dayStatus('2026-12-08', state, data), 'none');

check('chuỗi ngày đầu', streak('2026-12-09', state, data), 1);
check('hôm nay chưa làm không mất chuỗi', streak('2026-12-10', state, data), 1);
check('bỏ một ngày thì mất chuỗi', streak('2026-12-11', state, data), 0);

// Làm một mạch từ 9/12 tới 19/12, trong đó 13/12 là thi thử
for (let date = '2026-12-10'; date <= '2026-12-19'; date = addDays(date, 1)) finishAll(state, date);
check('làm đủ 11 ngày', streak('2026-12-19', state, data), 11);
check('Chủ nhật nghỉ không làm đứt chuỗi', streak('2026-12-21', state, data), 11);

// Ngày làm dở làm đứt chuỗi; đổi sang Tối thiểu thì cứu được
state = readyState();
finishAll(state, '2026-12-14');
finish(state, '2026-12-15', 'srs');
finish(state, '2026-12-15', 'speak');
check('ngày làm dở làm đứt chuỗi', streak('2026-12-16', state, data), 0);
setMode(state, '2026-12-15', 'min');
check('chế độ Tối thiểu cứu chuỗi', streak('2026-12-16', state, data), 2);

// Khối Thiết lập: xong thì còn hiện hết ngày, hôm sau không hiện nữa
state = emptyState();
finishBlock(state, '2026-12-09', { id: 'setup' }, { text: 'Sau khi ăn tối, mình học ở bàn lúc 20h' }, '2026-12-09 06:20');
check('lưu câu cam kết', state.settings.intention, 'Sau khi ăn tối, mình học ở bàn lúc 20h');
check('Thiết lập còn hiện trong ngày', buildDay('2026-12-09', state, data).blocks[0].done, true);
check('hôm sau không còn Thiết lập', buildDay('2026-12-10', state, data).blocks[0].id, 'srs');
undoBlock(state, '2026-12-09', 'setup');
check('bỏ đánh dấu Thiết lập thì viết lại câu cam kết', buildDay('2026-12-10', state, data).blocks[0].id, 'setup');

// Đầu ra trong ngày
state = readyState();
finish(state, '2026-12-14', 'base');
finish(state, '2026-12-14', 'skill', 2);
addError(state, '2026-12-14', { skill: 'L', type: 'Sai dạng từ', source: '', what: 'a', why: '', fix: 'b' });
const { units, errors } = dayOutput('2026-12-14', state);
check('đầu ra: 3 unit, 1 lỗi', [units, errors.added], [3, 1]);
finishBlock(state, '2026-12-14', { id: 'essay' }, { task: 'Task 2', words: 260, band: '' }, '2026-12-14 21:00');
check('đầu ra: 1 bài viết', dayOutput('2026-12-14', state).essays, 1);
state.mocks.M1 = { date: '2027-01-10', L: 5 };
check('đầu ra: 1 bài thi thử', [dayOutput('2027-01-10', state).mocks, dayOutput('2027-01-11', state).mocks], [1, 0]);


// ===== SỔ LỖI =====

const errorsOn = date => dayOutput(date, state).errors;
state = readyState();
for (const date of ['2026-12-09', '2026-12-10', '2026-12-11']) addError(state, date, { skill: 'L', type: 'Sai dạng từ', what: 'a', fix: 'b' });
check('3 lỗi còn mở', errorsOn('2026-12-12'), { added: 0, redone: 0, left: 3 });
check('lỗi ghi sau ngày đó thì không tính', errorsOn('2026-12-10'), { added: 1, redone: 0, left: 2 });

const [error] = state.errors;
redoError('2026-12-12', error, true);
check('đúng 1 lần: chưa đóng', [error.okStreak, error.closed], [1, false]);
check('làm lại 1 lỗi, còn 2 lỗi', errorsOn('2026-12-12'), { added: 0, redone: 1, left: 2 });
redoError('2026-12-19', error, false);
check('sai thì đếm lại từ đầu', [error.okStreak, error.closed], [0, false]);
redoError('2026-12-26', error, true);
redoError('2027-01-02', error, true);
check('đúng 2 lần liên tiếp: đóng', [error.okStreak, error.closed], [2, true]);
check('nhớ các ngày đã làm lại', error.redos, ['2026-12-12', '2026-12-19', '2026-12-26', '2027-01-02']);
check('lỗi đã đóng không còn phải làm', errorsOn('2027-01-09').left, 2);
deleteError(state, error.id);
check('xoá một lỗi', state.errors.length < 3, true);

// Lỗi ghi từ mốc 2 chưa có danh sách ngày làm lại
const oldError = { id: '1', date: '2026-12-09', okStreak: 0, closed: false };
state.errors = [oldError];
check('lỗi ghi từ mốc 2', errorsOn('2026-12-12').left, 1);
redoError('2026-12-12', oldError, true);
check('làm lại lỗi ghi từ mốc 2', errorsOn('2026-12-12'), { added: 0, redone: 1, left: 0 });


// ===== BẰNG CHỨNG Ở SPEC MỤC 5.3 =====

const isOk = (proofType, proof) => Boolean(proofOf({ proofType }).isOk(proof));
check('unitsDone: chưa chọn unit nào', isOk('unitsDone', { units: [] }), false);
check('unitsDone: 1 unit', isOk('unitsDone', { units: [{ course: 'prep-20', n: 4 }] }), true);
check('note: 9 ký tự', isOk('note', { text: '123456789' }), false);
check('note: 10 ký tự', isOk('note', { text: '1234567890' }), true);
check('errorsLogged: chưa ghi, chưa tick', isOk('errorsLogged', { errors: 0, none: false }), false);
check('errorsLogged: ghi 1 lỗi', isOk('errorsLogged', { errors: 1, none: false }), true);
check('errorsLogged: tick không có lỗi', isOk('errorsLogged', { errors: 0, none: true }), true);
check('check: luôn được', isOk('check', {}), true);
check('errorsReviewed: 4 lỗi, còn lỗi mở', isOk('errorsReviewed', { redone: 4, left: 3 }), false);
check('errorsReviewed: 5 lỗi', isOk('errorsReviewed', { redone: 5, left: 3 }), true);
check('errorsReviewed: chỉ có 3 lỗi, làm hết', isOk('errorsReviewed', { redone: 3, left: 0 }), true);
check('errorsReviewed: không có lỗi nào', isOk('errorsReviewed', { redone: 0, left: 0 }), true);
check('writing: Task 1 chưa đủ 150 từ', isOk('writing', { task: 'Task 1', words: 149 }), false);
check('writing: Task 1 đủ 150 từ', isOk('writing', { task: 'Task 1', words: 150 }), true);
check('writing: Task 2 chưa đủ 250 từ', isOk('writing', { task: 'Task 2', words: 249 }), false);
check('writing: Task 2 đủ 250 từ', isOk('writing', { task: 'Task 2', words: 250 }), true);
check('writing: đoạn văn 80 từ', isOk('writing', { task: 'Đoạn văn', words: 80 }), true);
check('writing: chưa chọn loại bài', isOk('writing', { task: null, words: 300 }), false);

// Đọc ô số câu đúng
const readScore = text => proofOf({ proofType: 'score' }).read(new Map([['score', text], ['type', '']]), { skill: 'R' });
check('score: đọc ra số', readScore('13/20'), { right: 13, total: 20, type: '', skill: 'R' });
for (const text of ['13/20', '0/10', ' 7 / 10 ', '10/10']) check(`score: ${text} là đúng kiểu`, isOk('score', readScore(text)), true);
for (const text of ['', '13', '13/', '13/0', '21/20', 'a/b']) check(`score: "${text}" là sai kiểu`, isOk('score', readScore(text)), false);
const reminds = text => proofOf({ proofType: 'score' }).tell(readScore(text)) !== '';
check('score: dưới 80% thì nhắc ghi lỗi', [reminds('15/20'), reminds('16/20'), reminds('')], [true, false, false]);

// Khối nộp từ mốc trước chưa có nội dung, hiện lại không được lỗi
for (const proofType of ['score', 'writing', 'errorsReviewed', 'mockScores', 'weeklyReview', 'cardsReviewed']) {
  check(`${proofType}: bằng chứng trống`, proofOf({ proofType }).show({}), '');
}
check('intention: thiếu giờ', isOk('intention', { text: 'Sau khi ăn sáng, mình học ở bàn' }), false);
check('intention: thiếu Sau khi', isOk('intention', { text: 'Mình học ở bàn lúc 6:15' }), false);
for (const time of ['6:15', '6h15', '20h', '8 giờ tối', '19g30']) {
  check(`intention: giờ viết kiểu ${time}`, isOk('intention', { text: `Sau khi ăn cơm, mình học ở bàn lúc ${time}` }), true);
}

// Đọc ô nhập của khối có unit
const unitBlock = blockOf(buildDay('2026-12-14', readyState(), data), 'skill');
const readUnits = fields => proofOf(unitBlock).read(new Map(Object.entries(fields)), unitBlock);
check('chọn 1 unit, không ghi cúp', readUnits({ count: '1', cups: '' }), { units: [{ course: 'prep-49', n: 2 }] });
check('chọn 2 unit, 3 cúp', readUnits({ count: '2', cups: '3' }), { units: [{ course: 'prep-49', n: 2 }, { course: 'prep-49', n: 3, cups: 3 }] });

report('test-plan');
