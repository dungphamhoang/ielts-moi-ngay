// Kiểm tra màn Tuần và lưới chuỗi ngày: thống kê tuần, review tuần, màu từng ô. Chạy: node scripts/test-week.mjs

import { check, report, readData } from './test-tools.mjs';
import { addDays } from '../js/dates.js';
import { buildDay, weekTitle } from '../js/plan.js';
import {
  setMode, finishBlock, addError, redoError, saveScores, saveAnswers,
  dayOutput, weekOutput, cellStatus, isBrokenWeek,
} from '../js/progress.js';
import { addCards, reviewCard } from '../js/srs.js';
import { proofOf } from '../js/proofs.js';
import { emptyState } from '../js/store.js';

const data = await readData();
const { plan } = data;


// ===== ĐỒ NGHỀ CHO TEST =====

let state;

// Bắt đầu lại từ đầu: chưa học gì, nhưng đã có câu cam kết nên không còn khối Thiết lập
function reset() {
  state = emptyState();
  state.settings.intention = 'Sau khi ăn sáng, mình học lúc 6:15';
}

// Nộp bằng chứng cho một khối
const finish = (date, id, proof = {}) => finishBlock(state, date, { id }, proof, `${date} 20:00`);

// Làm xong hết các khối của những ngày này
function finishDays(...dates) {
  for (const date of dates) {
    for (const { id, mock } of buildDay(date, state, data).blocks) finishBlock(state, date, { id, mock }, {}, `${date} 20:00`);
  }
}


// ===== TÊN TUẦN =====

check('ngày bắt đầu', weekTitle('2026-12-09', plan), 'Tuần 0 · Khởi động');
check('thứ Hai đầu tiên', weekTitle('2026-12-14', plan), 'Tuần 1 · GĐ1 · Xây nền');
check('ngày thi', weekTitle('2027-10-02', plan), 'Tuần 42 · GĐ4 · Về đích');


// ===== SỐ NGÀY XONG =====

const days = monday => {
  const { doneDays, allDays } = weekOutput(monday, state, data);
  return `${doneDays}/${allDays}`;
};
reset();
check('tuần thường có 6 ngày', days('2026-12-14'), '0/6');
check('Tuần 0 bắt đầu từ thứ Tư, Chủ nhật thi thử', days('2026-12-07'), '0/5');
check('tuần có thi thử vào Chủ nhật', days('2027-01-04'), '0/7');
check('tuần cuối, thứ Bảy là ngày thi', days('2027-09-27'), '0/5');

finishDays('2026-12-14', '2026-12-15');
finish('2026-12-16', 'srs'); // thứ Tư mới xong một khối
check('hai ngày xong, một ngày làm dở', days('2026-12-14'), '2/6');
setMode(state, '2026-12-17', 'min');
finishDays('2026-12-17');
check('ngày Tối thiểu cũng là ngày xong', days('2026-12-14'), '3/6');
check('tuần khác không bị tính lẫn', days('2026-12-21'), '0/6');


// ===== ĐẦU RA CỦA TUẦN =====

reset();
const empty = { doneDays: 0, allDays: 6, units: 0, reviewed: 0, newCards: 0, newErrors: 0, closedErrors: 0, essays: 0, practice: [] };
check('tuần chưa học gì', weekOutput('2026-12-14', state, data), empty);

// Unit: thứ Hai 1, Chủ nhật 2, thứ Hai tuần sau 1
finish('2026-12-14', 'base', { units: [{ course: 'prep-20', n: 4 }] });
finish('2026-12-20', 'skill', { units: [{ course: 'prep-49', n: 2 }, { course: 'prep-49', n: 3 }] });
finish('2026-12-21', 'base', { units: [{ course: 'prep-20', n: 5 }] });
check('3 unit', weekOutput('2026-12-14', state, data).units, 3);

// Thẻ: thứ Hai thêm 2, thứ Ba ôn 2 và thêm 1
const card = front => ({ front, back: 'b', example: 'c', source: '' });
addCards(state, '2026-12-14', [card('1'), card('2')]);
reviewCard(state, '2026-12-15', state.cards[0], true, plan.srs);
reviewCard(state, '2026-12-15', state.cards[1], false, plan.srs);
addCards(state, '2026-12-15', [card('3')]);
const cards = weekOutput('2026-12-14', state, data);
check('thẻ ôn, thẻ mới', [cards.reviewed, cards.newCards], [2, 3]);

// Lỗi: ghi 2 lỗi tuần này, đúng 2 lần thì đóng. Lần đúng thứ hai rơi vào tuần sau.
addError(state, '2026-12-16', { skill: 'L', type: 'Sai dạng từ', what: 'a', fix: 'b' });
addError(state, '2026-12-17', { skill: 'R', type: 'Sai dạng từ', what: 'a', fix: 'b' });
const [error] = state.errors;
redoError('2026-12-19', error, true);
redoError('2026-12-26', error, true);
const errorsOf = monday => {
  const { newErrors, closedErrors } = weekOutput(monday, state, data);
  return [newErrors, closedErrors];
};
check('tuần này 2 lỗi mới, chưa đóng lỗi nào', errorsOf('2026-12-14'), [2, 0]);
check('tuần sau đóng 1 lỗi', errorsOf('2026-12-21'), [0, 1]);

// Bài viết và bài luyện. Bài luyện gộp theo kỹ năng, đúng thứ tự L, R, W, S.
finish('2026-12-18', 'skill', { task: 'Task 2', words: 260, band: '' });
check('1 bài viết', weekOutput('2026-12-14', state, data).essays, 1);
finish('2026-12-15', 'skill', { right: 13, total: 20, type: '', skill: 'R' });
finish('2026-12-16', 'skill', { right: 8, total: 10, type: '', skill: 'L' });
finish('2026-12-17', 'skill', { right: 15, total: 20, type: '', skill: 'L' });
check('bài luyện gộp theo kỹ năng', weekOutput('2026-12-14', state, data).practice, [
  { skill: 'L', right: 23, total: 30 },
  { skill: 'R', right: 13, total: 20 },
]);


// ===== MÀU TỪNG Ô =====

const cell = (date, now) => cellStatus(date, now, state, data);
reset();
finishDays('2026-12-09');
finish('2026-12-10', 'srs');
check('ngày xong', cell('2026-12-09', '2026-12-12'), 'done');
check('ngày làm dở', cell('2026-12-10', '2026-12-12'), 'partial');
check('ngày bỏ', cell('2026-12-11', '2026-12-12'), 'missed');
check('hôm nay chưa làm gì thì chưa phải bỏ', cell('2026-12-12', '2026-12-12'), 'soon');
check('thi thử chưa tới', cell('2026-12-13', '2026-12-12'), 'soon');
check('thi thử đã qua mà không làm', cell('2026-12-13', '2026-12-14'), 'missed');
check('Chủ nhật nghỉ, dù chưa tới', cell('2026-12-20', '2026-12-12'), 'rest');
check('trước ngày bắt đầu', cell('2026-12-08', '2026-12-12'), 'none');
check('ngày thi chưa tới', cell('2027-10-02', '2026-12-12'), 'soon');
check('ngày thi đã qua', cell('2027-10-02', '2027-10-03'), 'done');
check('sau ngày thi', cell('2027-10-03', '2027-10-03'), 'none');

const M0 = plan.mocks[0];
saveScores(state, M0, { raw: {}, L: 5 });
check('thi thử mới có điểm một phần', cell('2026-12-13', '2026-12-14'), 'partial');
finish('2026-12-11', 'srs');
check('hôm nay làm dở', cell('2026-12-11', '2026-12-11'), 'partial');


// ===== ĐỨT CHUỖI 3 NGÀY =====

const broken = (monday, now) => isBrokenWeek(monday, now, state, data);
reset();
finishDays('2026-12-14');
check('mới bỏ 2 ngày', broken('2026-12-14', '2026-12-17'), false);
check('bỏ 3 ngày', broken('2026-12-14', '2026-12-18'), true);
finish('2026-12-16', 'srs');
check('làm dở cũng là chưa xong', broken('2026-12-14', '2026-12-18'), true);
finishDays('2026-12-16');
check('làm bù thì hết đứt', broken('2026-12-14', '2026-12-18'), false);

reset();
finishDays('2026-12-18', '2026-12-22');
check('bỏ thứ Bảy, Chủ nhật nghỉ, bỏ thứ Hai: mới 2 ngày', broken('2026-12-21', '2026-12-23'), false);
reset();
finishDays('2026-12-17');
check('thứ Sáu, thứ Bảy, thứ Hai: 3 ngày, tính vào tuần của thứ Hai', broken('2026-12-21', '2026-12-22'), true);
reset();
check('lộ trình mới bắt đầu 2 ngày', broken('2026-12-07', '2026-12-11'), false);
check('bỏ cả 3 ngày đầu', broken('2026-12-07', '2026-12-12'), true);


// ===== REVIEW TUẦN =====

reset();
const saturday = '2026-12-12';
const weekly = () => buildDay(saturday, state, data).blocks.find(block => block.id === 'weekly');
const read = date => proofOf(weekly()).read(new Map(), weekly(), dayOutput(date, state), data);
const isOk = () => proofOf(weekly()).isOk(read(saturday), weekly());
check('khối hiện cả 3 câu hỏi', weekly().how, plan.weeklyQuestions.join(' '));
check('chưa trả lời câu nào', [read(saturday).answered, isOk()], [0, false]);

saveAnswers(state, '2026-12-07', ['Học buổi sáng', '', 'Ngủ sớm hơn'], '2026-12-12 10:00');
check('mới trả lời 2 câu', [read(saturday).answered, isOk()], [2, false]);
saveAnswers(state, '2026-12-07', ['Học buổi sáng', 'Writing', 'Ngủ sớm hơn'], '2026-12-12 10:05');
check('đủ 3 câu', [read(saturday).answered, isOk()], [3, true]);
check('Chủ nhật vẫn thuộc tuần đó', read('2026-12-13').answered, 3);
check('thứ Hai là tuần mới', read('2026-12-14').answered, 0);
check('lưu theo thứ Hai', state.weeks, { '2026-12-07': { answers: ['Học buổi sáng', 'Writing', 'Ngủ sớm hơn'], savedAt: '2026-12-12 10:05' } });

finishBlock(state, saturday, weekly(), read(saturday), '2026-12-12 10:06');
check('khối Review tuần đã xong', weekly().done, true);
check('hiện lại bằng chứng', proofOf(weekly()).show(state.days[saturday].blocks.weekly.proof), 'Đã trả lời 3 câu.');


// ===== CẢ LỘ TRÌNH =====

// Từ 9/12/2026 tới hôm trước ngày thi là 297 ngày, trừ 27 Chủ nhật nghỉ
reset();
let total = 0;
for (let monday = '2026-12-07'; monday <= plan.exam.date; monday = addDays(monday, 7)) {
  total += weekOutput(monday, state, data).allDays;
}
check('cả lộ trình có 270 ngày học và thi thử', total, 270);

report('test-week');
