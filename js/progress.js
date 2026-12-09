// Tiến độ: ghi lại việc đã làm, tính trạng thái từng ngày và chuỗi ngày.
// Không đụng tới trang web. Kiểm bằng scripts/test-plan.mjs và scripts/test-week.mjs.

import { addDays, mondayOf, weekDates } from './dates.js';
import { buildDay, dayKind, findUnit } from './plan.js';
import { cardCounts } from './srs.js';
import { SKILLS, scoredSkills } from './score.js';


// ===== GHI LẠI =====

// Chỗ ghi của một ngày, chưa có thì tạo
function dayRecord(state, date) {
  state.days[date] ??= { mode: 'full', blocks: {} };
  return state.days[date];
}

export function setMode(state, date, mode) {
  dayRecord(state, date).mode = mode;
}

// Đánh dấu một khối đã xong, kèm bằng chứng và giờ nộp
export function finishBlock(state, date, block, proof, at) {
  dayRecord(state, date).blocks[block.id] = { done: true, proof, at };
  if (block.id === 'setup') state.settings.intention = proof.text;
  if (block.id === 'mock') saveScores(state, block.mock, proof);
  for (const { course, n, ...extra } of proof.units ?? []) { // extra là số cúp, nếu có nhập
    state.units[course] ??= {};
    state.units[course][n] = { done: true, date, ...extra };
  }
}

// Bỏ đánh dấu một khối lỡ bấm Xong. Các unit của khối đó trở lại chưa học, điểm thi thử thì vẫn giữ để sửa.
export function undoBlock(state, date, blockId) {
  const { proof } = state.days[date].blocks[blockId];
  for (const { course, n } of proof.units ?? []) delete state.units[course][n];
  if (blockId === 'setup') state.settings.intention = '';
  delete state.days[date].blocks[blockId];
}

export function skipUnit(state, date, courseId, n) {
  state.skips[courseId] ??= {};
  state.skips[courseId][n] = date;
}

export function unskipUnit(state, courseId, n) {
  delete state.skips[courseId][n];
}

// Lỗi mới. redos là các ngày đã làm lại, okStreak là số lần đúng liên tiếp.
export function addError(state, date, fields) {
  state.errors.push({ id: String(Date.now()), date, ...fields, redos: [], okStreak: 0, closed: false });
}

// Ghi kết quả làm lại một lỗi. Đúng 2 lần liên tiếp thì đóng lỗi.
export function redoError(date, error, isRight) {
  error.redos = [...(error.redos ?? []), date]; // lỗi ghi từ mốc 2 chưa có redos
  error.okStreak = isRight ? error.okStreak + 1 : 0;
  error.closed = error.okStreak >= 2;
}

export function deleteError(state, id) {
  state.errors = state.errors.filter(error => error.id !== id);
}

// Lưu điểm một lần thi. Không có điểm nào thì coi như chưa thi.
export function saveScores(state, { id, date }, scores) {
  if (scoredSkills(scores).length > 0) state.mocks[id] = { date, ...scores };
  else delete state.mocks[id];
}

// Thêm một lần thi ngoài lịch. Điểm lưu bằng saveScores như các lần khác.
export function addMock(state, title, date) {
  const mock = { id: `X${Date.now()}`, title, date };
  state.extraMocks.push(mock);
  return mock;
}

export function deleteMock(state, id) {
  state.extraMocks = state.extraMocks.filter(mock => mock.id !== id);
  delete state.mocks[id];
}

// Lưu các câu trả lời review tuần. monday là thứ Hai của tuần đó.
export function saveAnswers(state, monday, answers, at) {
  state.weeks[monday] = { answers, savedAt: at };
}


// ===== TÍNH =====

// Trạng thái của một ngày:
//   done     xong mọi khối của chế độ đã chọn     rest  Chủ nhật nghỉ
//   partial  mới xong một phần                    none  ngoài lộ trình, hoặc ngày thi thật
//   missed   chưa xong khối nào
export function dayStatus(date, state, data) {
  const { kind, blocks, mock } = buildDay(date, state, data);
  if (kind === 'rest') return 'rest';
  if (blocks.length === 0) return 'none';
  const doneCount = blocks.filter(block => block.done).length;
  if (doneCount === blocks.length) return 'done';
  const hasScores = mock && state.mocks[mock.id]; // thi thử, mới có điểm vài phần
  return doneCount > 0 || hasScores ? 'partial' : 'missed';
}

// Chuỗi ngày tính tới ngày date: đếm lùi các ngày xong, ngày nghỉ thì bỏ qua, gặp ngày khác thì dừng.
// Chính ngày date chưa xong thì không làm mất chuỗi.
export function streak(date, state, data) {
  let count = dayStatus(date, state, data) === 'done' ? 1 : 0;
  for (let past = addDays(date, -1); past >= data.plan.start; past = addDays(past, -1)) {
    const status = dayStatus(past, state, data);
    if (status === 'done') count++;
    else if (status !== 'rest') break;
  }
  return count;
}

// Nhớ lại chuỗi ngày dài nhất
export function updateBestStreak(date, state, data) {
  state.bestStreak = Math.max(state.bestStreak, streak(date, state, data));
}

// Trạng thái để tô ô của một ngày, now là hôm nay. Giống dayStatus, chỉ thêm "soon": ngày chưa tới, hoặc hôm nay chưa làm gì.
export function cellStatus(date, now, state, data) {
  const kind = dayKind(date, data.plan);
  if (date > now && ['study', 'mock', 'exam'].includes(kind)) return 'soon';
  if (kind === 'exam') return 'done';
  const status = dayStatus(date, state, data);
  return status === 'missed' && date === now ? 'soon' : status;
}

// Trong tuần có lúc nào đứt chuỗi 3 ngày liền không. Chỉ xét các ngày đã qua.
export function isBrokenWeek(monday, now, state, data) {
  return weekDates(monday).some(date => date < now && isBroken(date, state, data));
}

// Tính tới ngày date đã 3 ngày liền chưa xong. Ngày nghỉ thì bỏ qua.
function isBroken(date, state, data) {
  let count = 0;
  for (let past = date; past >= data.plan.start && count < 3; past = addDays(past, -1)) {
    const status = dayStatus(past, state, data);
    if (status === 'done') return false;
    if (status === 'missed' || status === 'partial') count++;
  }
  return count === 3;
}

// Đầu ra của một ngày: đếm thứ làm ra được, không đếm giờ
export function dayOutput(date, state) {
  const units = Object.values(state.units).flatMap(course => Object.values(course)); // mọi unit đã đánh dấu
  const blocks = Object.values(state.days[date]?.blocks ?? {}); // các khối đã xong trong ngày
  return {
    units: units.filter(unit => unit.date === date).length,
    essays: blocks.filter(({ proof }) => proof.words > 0).length, // bài viết
    mocks: Object.values(state.mocks).filter(mock => mock.date === date).length, // bài thi thử
    answered: (state.weeks[mondayOf(date)]?.answers ?? []).filter(Boolean).length, // câu review của tuần đó đã trả lời
    errors: errorCounts(date, state),
    cards: cardCounts(date, state),
  };
}

// Đếm lỗi của một ngày:
//   added  số lỗi mới ghi     redone  số lỗi đã làm lại     left  số lỗi còn mở mà chưa làm lại
function errorCounts(date, { errors }) {
  const isRedone = error => Boolean(error.redos?.includes(date));
  return {
    added: errors.filter(error => error.date === date).length,
    redone: errors.filter(isRedone).length,
    left: errors.filter(error => !error.closed && error.date <= date && !isRedone(error)).length,
  };
}

// Đầu ra của một tuần. monday là thứ Hai của tuần đó.
export function weekOutput(monday, state, data) {
  const dates = weekDates(monday);
  const statuses = dates.map(date => dayStatus(date, state, data));
  const days = dates.map(date => dayOutput(date, state));
  const sum = count => days.reduce((total, day) => total + count(day), 0); // cộng một con số của cả 7 ngày
  return {
    doneDays: statuses.filter(status => status === 'done').length,
    allDays: statuses.filter(status => status !== 'rest' && status !== 'none').length, // thường là 6, Chủ nhật có thi thử thì 7
    units: sum(day => day.units),
    reviewed: sum(day => day.cards.reviewed),
    newCards: sum(day => day.cards.added),
    newErrors: sum(day => day.errors.added),
    closedErrors: state.errors.filter(({ closed, redos }) => closed && dates.includes(redos.at(-1))).length, // lần làm lại cuối là lúc đóng
    essays: sum(day => day.essays),
    practice: practiceScores(dates, state),
  };
}

// Số câu đúng của các bài luyện, gộp theo kỹ năng: [{ skill: 'L', right: 31, total: 40 }]
function practiceScores(dates, state) {
  const blocks = dates.flatMap(date => Object.values(state.days[date]?.blocks ?? {}));
  const scores = {};
  for (const { proof: { skill, right, total } } of blocks) {
    if (!total) continue; // khối này không phải bài luyện
    scores[skill] ??= { skill, right: 0, total: 0 };
    scores[skill].right += right;
    scores[skill].total += total;
  }
  return SKILLS.filter(skill => scores[skill]).map(skill => scores[skill]);
}

// Tên unit vừa học, ví dụ "Từ Vựng Cơ Bản Plus · Unit 4", để điền sẵn vào ô Nguồn của thẻ mới
export function lastUnitName(state, courses) {
  const finished = Object.values(state.days)
    .flatMap(day => Object.values(day.blocks))
    .filter(block => block.proof.units)
    .sort((a, b) => a.at.localeCompare(b.at)); // nộp sau cùng thì đứng cuối
  if (finished.length > 0) {
    const { course, n } = finished.at(-1).proof.units.at(-1);
    return `${findUnit(course, n, courses).course.name} · Unit ${n}`;
  }
  // Chưa đánh dấu unit nào trên web thì lấy unit Từ vựng học gần nhất trên PREP
  const course = courses.courses.find(({ track }) => track === 'VOC');
  return `${course.name} · Unit ${course.units.findLast(unit => unit.done).n}`;
}

// Các unit bị bỏ qua trong ngày, để lỡ tay thì lấy lại được
export function skippedOn(date, state) {
  return Object.entries(state.skips).flatMap(([course, units]) => (
    Object.keys(units).filter(n => units[n] === date).map(n => ({ course, n: Number(n) }))
  ));
}
