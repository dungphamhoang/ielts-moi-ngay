// Logic của lộ trình: ngày nào học gì. Kiểm bằng scripts/test-plan.mjs.
// Chỉ có hàm thuần: nhận dữ liệu, trả kết quả, không đụng tới trang web.
//
// Hai thứ đi qua hầu hết các hàm:
//   state  tiến độ đã lưu (xem js/store.js)
//   data   nội dung 3 file trong thư mục data: { courses, plan, resources }

import { addDays, isDate, weekday, weekNo } from './dates.js';
import { cardCounts } from './srs.js';

const WEEKDAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']; // cách plan.json gọi tên thứ


// ===== NGÀY THI =====

// Kế hoạch theo ngày thi chọn trong Cài đặt (SPEC mục 4.7). Ngày thi và buổi thi thật dời theo,
// các giai đoạn giữ nguyên ngày, lần thi thử nào rơi vào ngày thi hoặc sau đó thì bỏ.
// Trả về kế hoạch mới, không sửa kế hoạch đọc từ plan.json.
export function planWithExam(plan, examDate) {
  const mocks = plan.mocks
    .map(mock => (mock.id === 'EXAM' ? { ...mock, date: examDate } : mock))
    .filter(mock => mock.id === 'EXAM' || mock.date < examDate);
  return { ...plan, exam: { ...plan.exam, date: examDate }, mocks };
}

// Ngày thi gõ trong Cài đặt có dùng được không. Được thì trả về chuỗi rỗng, không thì trả về lý do.
export function examDateError(date, now) {
  if (!isDate(date)) return 'Chọn một ngày.';
  if (date < now) return 'Ngày thi phải từ hôm nay trở đi.';
  if (date > addDays(now, 730)) return 'Ngày thi phải trong vòng 2 năm tới.';
  return '';
}


// ===== VIỆC CỦA MỘT NGÀY =====

export function buildDay(date, state, data) {
  const { plan } = data;
  const forced = plan.specialPeriods.find(period => period.forceMode && isInside(date, period)) ?? null; // Tết
  const day = {
    date,
    kind: dayKind(date, plan),
    weekNo: weekNo(date, plan.week1Monday),
    phase: findPhase(plan, date),
    mode: forced?.forceMode ?? state.days[date]?.mode ?? 'full',
    forced,
    mock: plan.mocks.find(mock => mock.date === date) ?? null,
  };
  day.blocks = daySlots(day, state, plan).map(([id, minutes]) => buildBlock(id, minutes, day, state, data));
  return day;
}

// Loại ngày:
//   before  chưa tới ngày bắt đầu     study  ngày học        mock  ngày thi thử
//   after   đã qua ngày thi           rest   Chủ nhật nghỉ   exam  ngày thi thật
export function dayKind(date, plan) {
  if (date < plan.start) return 'before';
  if (date > plan.exam.date) return 'after';
  if (date === plan.exam.date) return 'exam';
  if (plan.mocks.some(mock => mock.date === date)) return 'mock';
  return rhythmOf(date, plan).template === 'rest' ? 'rest' : 'study';
}

// Các khối của ngày, mỗi khối là một cặp [mã khối, số phút]
function daySlots(day, state, plan) {
  if (day.kind === 'mock') return plan.dayTemplates.mock;
  if (day.kind !== 'study') return [];
  if (day.mode !== 'full') return plan.modes[day.mode].keep;

  const slots = fullSlots(day, plan);
  // Chưa có câu cam kết thì thêm khối Thiết lập lên đầu. Làm xong, khối này còn hiện tới hết ngày.
  const needsSetup = !state.settings.intention || state.days[day.date]?.blocks.setup;
  return needsSetup ? [['setup', plan.blocks.setup.minutes], ...slots] : slots;
}

// Các khối của một ngày học ở chế độ Đủ
function fullSlots(day, plan) {
  const weekdayTemplate = day.phase.dayKind === 'exam' ? 'weekdayExam' : 'weekdayBuild';
  return plan.dayTemplates[rhythmOf(day.date, plan).template ?? weekdayTemplate];
}

// Các chế độ chọn được trong một ngày học
export function modeChoices(day, state, plan) {
  const ids = ['full', 'busy', 'min'];
  // Đang đi làm và đang trong kỳ thực tập: ngày thường có thêm chế độ Ngày đi làm
  const period = plan.specialPeriods.find(item => item.suggestMode && isInside(day.date, item));
  const isWeekday = !rhythmOf(day.date, plan).template;
  if (state.settings.working && period && isWeekday) ids.push(period.suggestMode);

  return ids.map(id => {
    const { label, minutes } = plan.modes[id];
    if (id !== 'full') return { id, label, minutes };
    const total = fullSlots(day, plan).reduce((sum, [, blockMinutes]) => sum + blockMinutes, 0); // thứ Bảy chỉ 90 phút
    return { id, label, minutes: total };
  });
}


// ===== MỘT KHỐI =====

// Khối nào phải tính thêm thì có hàm riêng. Các khối còn lại chỉ lấy nhãn và cách làm trong plan.json.
const FILLERS = { srs: fillSrs, base: fillBase, skill: fillSkill, speak: fillSpeak, weekly: fillWeekly, mock: fillMock };

function buildBlock(id, minutes, day, state, data) {
  const info = data.plan.blocks[id];
  const block = {
    id,
    kind: id,
    label: info.label,
    minutes,
    skill: '',   // mã kỹ năng để tô màu: L, R, W, S
    task: '',    // việc cụ thể
    next: '',    // xong việc trên mà còn giờ thì làm tiếp việc này
    url: '',     // trang cần mở trên PREP hoặc ZIM
    how: info.how,
    notes: [],   // ghi chú thêm
    units: [],   // các unit của khối
    proofType: info.proof,
    done: Boolean(state.days[day.date]?.blocks[id]?.done),
  };
  return FILLERS[id] ? { ...block, ...FILLERS[id](block, day, state, data) } : block;
}

function fillSrs(block, day, state, { plan }) {
  const { due } = cardCounts(day.date, state);
  const isFirstTime = state.cards.every(card => card.created >= day.date); // trước ngày này chưa có thẻ nào
  if (isFirstTime) return { task: `Tạo ${plan.srs.dailyNewMax} thẻ đầu tiên từ unit Từ vựng đã học` };
  if (due === 0) return { task: 'Không có thẻ đến hạn, thêm thẻ mới' };
  return { task: `Ôn ${Math.min(due, plan.srs.dailyReviewMax)} thẻ đến hạn` };
}

function fillBase(block, day, state, { plan, courses }) {
  // Môn của hôm nay trước, hết unit thì tới các môn dự phòng, hết nữa thì chuyển sang Sentence mining
  const tracks = [rhythmOf(day.date, plan).base, ...plan.baseFallback].filter(track => courses.tracks[track]);
  const units = blockUnits(block, day, tracks, state, courses);
  if (units.length > 0) return unitTask(units, courses);

  const { label, url, how, proof, minCards } = plan.blocks.mining;
  return { kind: 'mining', label, url, how, proofType: proof, minCards };
}

function fillSkill(block, day, state, { plan, courses }) {
  const rhythm = rhythmOf(day.date, plan);
  const { dayKind } = day.phase; // "build" là đang học khoá (tới hết GĐ2), "exam" là luyện đề (GĐ3, GĐ4)
  let tracks = [rhythm.skill];
  if (dayKind === 'exam') {
    // Thứ Hai tới thứ Sáu chỉ luyện đề. Unit còn lại của cả 4 kỹ năng dồn vào thứ Bảy.
    tracks = rhythm.template === 'saturday' ? [rhythm.skill, ...Object.keys(plan.practice)] : [];
  }
  const units = blockUnits(block, day, tracks, state, courses);
  if (units.length > 0) return unitTask(units, courses);

  const { label, url, how, proof } = plan.practice[rhythm.skill][dayKind];
  return { kind: 'practice', skill: rhythm.skill, task: label, url, how, proofType: proof };
}

function fillSpeak(block, day, state, { plan }) {
  // Ngày thi dời ra sau 2/10/2027 thì những ngày thêm vẫn luyện như bậc cuối
  const step = plan.speakLadder.find(item => item.from <= day.date && day.date <= item.to) ?? plan.speakLadder.at(-1);
  const isShort = block.minutes < plan.blocks.speak.minutes; // chế độ Tối thiểu chỉ nói 5 phút
  return { skill: 'S', task: step.label + (isShort ? ` (chỉ cần ${block.minutes} phút)` : ''), how: step.how };
}

function fillWeekly(block, day, state, { plan }) {
  return { questions: plan.weeklyQuestions, how: plan.weeklyQuestions.join(' ') };
}

function fillMock(block, { mock }, state, { courses }) {
  const label = mock.role ? `${block.label} · ${mock.role}` : block.label; // "Thi thử · Chẩn đoán"
  const parts = mock.parts.map(part => courses.tracks[part].name).join(', ');
  const notes = [mock.how, `Phần thi: ${parts}`];
  return { label, task: mock.title, url: mock.url, notes, mock, scores: state.mocks[mock.id] };
}


// ===== UNIT TRÊN PREP =====

// Các unit kế tiếp của một môn: chưa học, chưa bỏ qua, khoá Cơ bản trước rồi tới Trung cấp
export function nextUnits(track, count, state, courses) {
  const units = [];
  for (const courseId of courses.tracks[track].courses) {
    const course = findCourse(courseId, courses);
    for (const unit of course.units) {
      const skipped = state.skips[courseId]?.[unit.n];
      if (!skipped && !isUnitDone(unit, course, state)) units.push({ ...unit, course });
    }
  }
  return units.slice(0, count);
}

// Các unit hiện trong một khối. Khối đã xong thì hiện unit vừa học, chưa xong thì hiện unit kế tiếp.
function blockUnits(block, day, tracks, state, courses) {
  if (block.done) {
    const finished = state.days[day.date].blocks[block.id].proof.units ?? [];
    return finished.map(({ course, n }) => findUnit(course, n, courses));
  }
  const count = block.minutes >= 50 ? 2 : 1;
  for (const track of tracks) {
    const units = nextUnits(track, count, state, courses);
    if (units.length > 0) return units;
  }
  return [];
}

// Đổi danh sách unit thành việc của một khối
function unitTask(units, courses) {
  const [first, second] = units;
  const fullName = unit => `${unit.course.name} · ${unitName(unit)}`;
  let next = '';
  if (second) next = second.course === first.course ? unitName(second) : fullName(second);
  return {
    units,
    skill: first.course.track,
    task: fullName(first),
    next,
    url: first.course.url,
    how: `Trang khoá mở ra thì bấm Unit ${first.n}.`,
    notes: unitNotes(units, courses),
  };
}

// "Unit 1 · Kĩ năng Skimming (đang 1/6 phần)"
function unitName({ n, title, partial }) {
  return `Unit ${n} · ${title}${partial ? ` (đang ${partial})` : ''}`;
}

// Ghi chú cho unit loại Phòng ảo và Bài chấm, tìm theo chữ đầu câu trong courses.json → notes
const NOTE_STARTS = { 'ai-room': 'Phòng ảo AI', graded: 'Bài chấm' };

function unitNotes(units, courses) {
  const starts = units.map(unit => NOTE_STARTS[unit.type]).filter(Boolean);
  return courses.notes.filter(note => starts.some(start => note.startsWith(start)));
}

export function isUnitDone(unit, course, state) {
  return unit.done || Boolean(state.units[course.id]?.[unit.n]?.done);
}

// Số unit đã học xong của một khoá: tính cả lúc bắt đầu lộ trình và những gì đánh dấu sau này
export function countDone(course, state) {
  return course.units.filter(unit => isUnitDone(unit, course, state)).length;
}

function findCourse(courseId, courses) {
  return courses.courses.find(course => course.id === courseId);
}

// Unit đã học thì bỏ chữ "đang làm dở"
export function findUnit(courseId, n, courses) {
  const course = findCourse(courseId, courses);
  return { ...course.units.find(unit => unit.n === n), course, partial: '' };
}


// ===== HÀM NHỎ =====

// Giai đoạn chứa một ngày. Ngày nằm ngoài lộ trình thì trả về null.
// Ngày thi dời ra sau ngày cuối GĐ4 thì những ngày thêm vẫn tính là GĐ4.
export function findPhase(plan, date) {
  if (date < plan.start || date > plan.exam.date) return null;
  return plan.phases.find(phase => isInside(date, phase)) ?? plan.phases.at(-1);
}

// Tên của tuần chứa một ngày: "Tuần 1 · GĐ1 · Xây nền". Tên giai đoạn 0 có sẵn chữ "Tuần 0".
export function weekTitle(date, plan) {
  const phase = findPhase(plan, date);
  return phase.id > 0 ? `Tuần ${weekNo(date, plan.week1Monday)} · ${phase.name}` : phase.name;
}

// Nhịp của thứ đó: học kỹ năng gì, môn nền tảng gì. Thứ Bảy và Chủ nhật có thêm template.
function rhythmOf(date, plan) {
  return plan.weeklyRhythm[WEEKDAYS[weekday(date)]];
}

// Ngày viết dạng "2026-12-09" nên so sánh như so chữ cũng ra đúng thứ tự trước sau
function isInside(date, { start, end }) {
  return start <= date && date <= end;
}
