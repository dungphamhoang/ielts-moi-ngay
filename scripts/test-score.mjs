// Kiểm tra js/score.js và những chỗ dùng tới điểm thi thử. Chạy: node scripts/test-score.mjs

import { check, report, readData } from './test-tools.mjs';
import { overall, rawToBand, totalText, readScores, targetAt, allMocks, judge } from '../js/score.js';
import { saveScores, addMock, deleteMock, finishBlock, undoBlock, dayStatus } from '../js/progress.js';
import { buildDay } from '../js/plan.js';
import { proofOf } from '../js/proofs.js';
import { emptyState } from '../js/store.js';

const data = await readData();
const { plan } = data;
const { scoring } = plan;


// ===== TÍNH BAND =====

for (const [[L, R, W, S], band] of scoring.overallExamples) {
  check(`overall của ${L}, ${R}, ${W}, ${S}`, overall({ L, R, W, S }), band);
}

check('Listening 30 câu', rawToBand('L', 30, scoring), 7);
check('Listening 32 câu', rawToBand('L', 32, scoring), 7.5);
check('Reading 33 câu', rawToBand('R', 33, scoring), 7.5);
check('Reading 29 câu', rawToBand('R', 29, scoring), 6.5);
check('đúng cả 40 câu', rawToBand('L', 40, scoring), 9);
check('4 câu là dòng cuối bảng', rawToBand('R', 4, scoring), 2.5);
check('dưới 4 câu', [rawToBand('L', 3, scoring), rawToBand('R', 0, scoring)], [2, 2]);

check('đủ 4 kỹ năng', totalText({ L: 5, R: 5.5, W: 5, S: 4.5 }), 'Overall 5.0');
check('thiếu Speaking', totalText({ L: 5, R: 5.5, W: 5 }), 'Trung bình 5.2 (chưa đủ 4 kỹ năng)');
check('mới có một phần', totalText({ L: 6 }), 'Trung bình 6.0 (chưa đủ 4 kỹ năng)');


// ===== ĐỌC Ô NHẬP ĐIỂM =====

// Đọc một ô: ra band, hoặc undefined nếu viết sai
const read = (skill, text) => readScores(new Map([[skill, text]]), [skill], scoring)[skill];
for (const [text, band] of [['5', 5], ['5.5', 5.5], ['5,5', 5.5], [' 6.0 ', 6], ['9.0', 9], ['0', 0], ['17/40', 5], ['40/40', 9], ['0/40', 2]]) {
  check(`Listening ghi "${text}"`, read('L', text), band);
}
for (const text of ['', '9.5', '10', '5.3', '41/40', '13/20', '/40', 'năm', '-5']) {
  check(`Listening ghi sai "${text}"`, read('L', text), undefined);
}
check('Writing không ghi số câu được', read('W', '17/40'), undefined);

const values = new Map([['L', '17/40'], ['R', '5.5'], ['W', ''], ['S', 'x']]);
check('đọc cả bài thi', readScores(values, ['L', 'R', 'W', 'S'], scoring), { raw: { L: '17/40' }, L: 5, R: 5.5 });


// ===== ĐƯỜNG MỤC TIÊU =====

const target = date => targetAt(date, plan.targets.line);
for (const { date, overall: band } of plan.targets.line) check(`mục tiêu đúng ngày ${date}`, target(date), band);
check('trước mốc đầu', target('2026-12-09'), 5);
check('sau ngày thi', target('2027-10-09'), 7);
check('chính giữa 13/12 và 7/3', target('2027-01-24'), 5.25);


// ===== KẾT QUẢ MỘT LẦN THI =====

// Nhập điểm cho vài lần thi rồi lấy kết quả của lần cuối cùng trong scoresById
function resultOf(scoresById) {
  const state = emptyState();
  for (const [id, scores] of Object.entries(scoresById)) saveScores(state, plan.mocks.find(mock => mock.id === id), scores);
  const mocks = allMocks(state, plan);
  const lastId = Object.keys(scoresById).at(-1);
  return judge(mocks.find(({ id }) => id === lastId), mocks, data);
}
const same = band => ({ L: band, R: band, W: band, S: band }); // bốn kỹ năng bằng điểm nhau
const rulesOf = scoresById => resultOf(scoresById).rules.map(rule => rule.when);

const LOW = 'Thi thử thấp hơn đường mục tiêu từ 0.5 band trở lên';
const MAY = 'Mốc 30/5/2027 dưới 6.0';
const AUGUST = 'Mốc 22/8/2027 dưới 6.5';
const FALLING = 'Một kỹ năng tụt 2 lần thi thử liên tiếp';

check('M0 được 5.0: đúng tiến độ', resultOf({ M0: same(5) }).behind, 0);
check('M0 được 6.0: vẫn chỉ là đúng tiến độ', resultOf({ M0: same(6) }).behind, 0);
check('M0 được 5.0: không có luật nào', rulesOf({ M0: same(5) }), []);
check('M0 được 4.5: chậm 0.5 band', resultOf({ M0: same(4.5) }).behind, 0.5);
check('M4 được 5.5, mục tiêu 5.67: chậm 0.2 band', resultOf({ M4: same(5.5) }).behind, 0.2);
check('chậm 0.2 band thì chưa phải điều chỉnh', rulesOf({ M4: same(5.5) }), []);
check('M1 thiếu Speaking, trung bình 5.2, mục tiêu 5.2', resultOf({ M1: { L: 5, R: 5.5, W: 5 } }).behind, 0);

const low = resultOf({ M0: { L: 4.5, R: 4.5, W: 4, S: 3.5 } });
check('chậm từ 0.5 band thì có luật', low.rules.map(rule => rule.when), [LOW]);
check('nói rõ kỹ năng mạnh, yếu', low.rules[0].extra, 'Lần này mạnh nhất: Listening, Reading. Yếu nhất: Speaking.');

check('30/5 dưới 6.0', rulesOf({ M6: same(5.5) }), [LOW, MAY]);
check('30/5 được 6.0', rulesOf({ M6: same(6) }), []);
check('30/5 chưa đủ điểm thì chưa nói gì về dời ngày thi', rulesOf({ M6: { L: 5.5, R: 5.5 } }), [LOW]);
check('22/8 dưới 6.5', rulesOf({ M9: same(6) }), [LOW, AUGUST]);

check('Speaking tụt 2 lần liên tiếp', rulesOf({ M0: same(6), M2: { L: 6, R: 6, S: 5.5 }, M4: { ...same(6), S: 5 } }), [FALLING]);
check('tụt rồi giữ nguyên thì không tính', rulesOf({ M0: same(6), M2: { L: 6, R: 6, S: 5.5 }, M4: { ...same(6), S: 5.5 } }), []);
check('mới tụt 1 lần thì chưa tính', rulesOf({ M0: same(6), M4: { ...same(6), S: 5.5 } }), []);
check('lần này không thi Speaking thì không nhắc lại', rulesOf({ M0: same(7), M2: { L: 7, R: 7, S: 6.5 }, M4: { ...same(7), S: 6 }, M5: { L: 7, R: 7 } }), []);


// ===== LƯU ĐIỂM =====

let state = emptyState();
const M0 = plan.mocks[0];
saveScores(state, M0, { raw: { L: '17/40' }, L: 5, R: 5.5 });
check('lưu điểm', state.mocks, { M0: { date: '2026-12-13', raw: { L: '17/40' }, L: 5, R: 5.5 } });
saveScores(state, M0, { raw: {} });
check('xoá hết các ô rồi lưu thì coi như chưa thi', state.mocks, {});

check('trong lịch có 16 lần', allMocks(state, plan).length, 16);
const extra = addMock(state, 'Cambridge 20 Test 1', '2026-12-25');
saveScores(state, extra, { L: 6 });
check('thi ngoài lịch xếp đúng ngày', allMocks(state, plan).slice(0, 3).map(mock => mock.title.slice(0, 9)), ['ZIM Test ', 'Cambridge', 'PREP Rece']);
check('thi ngoài lịch có điểm', allMocks(state, plan)[1].scores.L, 6);
deleteMock(state, extra.id);
check('xoá lần thi ngoài lịch', [allMocks(state, plan).length, state.mocks], [16, {}]);


// ===== KHỐI THI THỬ Ở MÀN HÔM NAY =====

const mockBlock = () => buildDay('2026-12-13', state, data).blocks[0];
const { read: readForm, isOk } = proofOf(mockBlock());
const isDone = fields => isOk(readForm(new Map(Object.entries(fields)), mockBlock(), null, data), mockBlock());
check('thiếu một phần thì chưa nộp được', isDone({ L: '17/40', R: '5.5', W: '5', S: '' }), false);
check('đủ bốn phần thì nộp được', isDone({ L: '17/40', R: '5.5', W: '5', S: '4.5' }), true);

const status = () => dayStatus('2026-12-13', state, data);
check('chưa có điểm nào: bỏ lỡ', status(), 'missed');
saveScores(state, M0, { raw: {}, L: 5 });
check('có điểm vài phần: làm được một phần', status(), 'partial');
finishBlock(state, '2026-12-13', mockBlock(), { raw: {}, ...same(5) }, '2026-12-13 11:00');
check('nộp đủ điểm: xong', status(), 'done');
check('nộp xong thì lưu điểm', state.mocks.M0.L, 5);
check('khối Thi thử đã xong', mockBlock().done, true);
undoBlock(state, '2026-12-13', 'mock');
check('bỏ đánh dấu xong thì vẫn giữ điểm', [mockBlock().done, mockBlock().scores.L], [false, 5]);

report('test-score');
