// Kiểm tra js/srs.js và những chỗ dùng tới thẻ từ. Chạy: node scripts/test-srs.mjs

import { check, report, readData } from './test-tools.mjs';
import { ifRemembered, reviewCard, addCards, deleteCard, parseLines, dueCards, cardCounts } from '../js/srs.js';
import { buildDay } from '../js/plan.js';
import { finishBlock, dayOutput, lastUnitName } from '../js/progress.js';
import { proofOf } from '../js/proofs.js';
import { emptyState } from '../js/store.js';

const data = await readData();
const { plan, courses } = data;


// ===== ĐỒ NGHỀ CHO TEST =====

// Thêm count thẻ vào ngày date
function add(state, date, count) {
  const fields = { front: 'spacious', back: 'rộng rãi', example: 'The room is spacious.', source: '' };
  addCards(state, date, Array(count).fill(fields));
}

// Tiến độ có sẵn count thẻ, đều thêm ngày 9/12
function stateWith(count) {
  const state = emptyState();
  add(state, '2026-12-09', count);
  return state;
}

// Ôn count thẻ đến hạn
function review(state, date, count, isRemembered = true) {
  for (const card of dueCards(date, state).slice(0, count)) reviewCard(state, date, card, isRemembered, plan.srs);
}


// ===== NHỚ, QUÊN =====

check('ví dụ ở SPEC: hộp 2, nhớ ngày 10/12', ifRemembered({ box: 2 }, '2026-12-10', plan.srs), { box: 3, due: '2026-12-14' });

let state = stateWith(1);
const [card] = state.cards;
check('thẻ mới ở hộp 1, ôn được ngay', [card.box, card.due, card.created], [1, '2026-12-09', '2026-12-09']);

// Lần nào cũng nhớ, ôn đúng ngày hẹn
const steps = [];
for (let i = 0; i < 6; i++) {
  review(state, card.due, 1);
  steps.push(`${card.box} ${card.due}`);
}
check('nhớ mãi thì lên dần tới thuộc', steps, [
  '2 2026-12-11', '3 2026-12-15', '4 2026-12-23', '5 2027-01-08', 'mastered 2027-02-07', 'mastered 2027-03-09',
]);

review(state, '2027-03-09', 1, false);
check('quên thì về hộp 1, mai ôn lại', [card.box, card.due], [1, '2027-03-10']);
check('số lần ôn, số lần quên', [card.reviews, card.lapses], [7, 1]);


// ===== THÊM, XOÁ, ĐẾM =====

state = stateWith(30);
check('mỗi thẻ một mã riêng', new Set(state.cards.map(item => item.id)).size, 30);
check('thẻ thêm hôm nay không tính là đến hạn đầu ngày', cardCounts('2026-12-09', state), { due: 0, reviewed: 0, added: 30, waiting: 30 });
check('hôm sau cả 30 thẻ đến hạn', cardCounts('2026-12-10', state), { due: 30, reviewed: 0, added: 0, waiting: 30 });

review(state, '2026-12-10', 12);
add(state, '2026-12-10', 3);
check('ôn 12 thẻ, thêm 3 thẻ', cardCounts('2026-12-10', state), { due: 30, reviewed: 12, added: 3, waiting: 21 });

deleteCard(state, '2026-12-10', state.cards.at(-1).id);
check('xoá thẻ mới thêm hôm nay', cardCounts('2026-12-10', state), { due: 30, reviewed: 12, added: 2, waiting: 20 });
deleteCard(state, '2026-12-10', state.cards[20].id);
check('xoá thẻ cũ', cardCounts('2026-12-10', state), { due: 30, reviewed: 12, added: 2, waiting: 19 });
check('còn lại 31 thẻ', state.cards.length, 31);

state = emptyState();
state.cards = ['2026-12-12', '2026-12-10', '2026-12-09'].map(due => ({ due }));
check('thẻ đến hạn, hạn cũ nhất trước', dueCards('2026-12-10', state).map(item => item.due), ['2026-12-09', '2026-12-10']);

check('dán nhiều dòng', parseLines('spacious | rộng rãi | The room is spacious.\n\n  tidy|gọn gàng|She is tidy.\r\nmessy | bừa bộn'), {
  cards: [
    { front: 'spacious', back: 'rộng rãi', example: 'The room is spacious.' },
    { front: 'tidy', back: 'gọn gàng', example: 'She is tidy.' },
  ],
  badLines: ['messy | bừa bộn'],
});


// ===== KHỐI ÔN THẺ TỪ Ở MÀN HÔM NAY =====

const taskOn = date => buildDay(date, state, data).blocks.find(block => block.id === 'srs').task;

state = emptyState();
check('chưa có thẻ nào', taskOn('2026-12-09'), 'Tạo 15 thẻ đầu tiên từ unit Từ vựng đã học');
add(state, '2026-12-09', 3);
check('thêm được vài thẻ thì vẫn là việc đó', taskOn('2026-12-09'), 'Tạo 15 thẻ đầu tiên từ unit Từ vựng đã học');
check('hôm sau thì ôn', taskOn('2026-12-10'), 'Ôn 3 thẻ đến hạn');
review(state, '2026-12-10', 3);
check('ôn xong vẫn ghi số thẻ lúc đầu ngày', taskOn('2026-12-10'), 'Ôn 3 thẻ đến hạn');
check('ngày không có thẻ đến hạn', taskOn('2026-12-11'), 'Không có thẻ đến hạn, thêm thẻ mới');
state = stateWith(75);
check('nhiều thẻ thì ôn 60', taskOn('2026-12-10'), 'Ôn 60 thẻ đến hạn');

// Nộp được chưa
function isOk(date, block) {
  const { read, isOk: isEnough } = proofOf(block);
  return isEnough(read(null, block, dayOutput(date, state)), block);
}
const srs = { proofType: 'cardsReviewed' };

state = emptyState();
add(state, '2026-12-09', 4);
check('không có thẻ đến hạn, thêm 4 thẻ: chưa đủ', isOk('2026-12-09', srs), false);
add(state, '2026-12-09', 1);
check('không có thẻ đến hạn, thêm 5 thẻ: đủ', isOk('2026-12-09', srs), true);

state = stateWith(3);
review(state, '2026-12-10', 2);
check('3 thẻ đến hạn, ôn 2: chưa đủ', isOk('2026-12-10', srs), false);
review(state, '2026-12-10', 1);
check('3 thẻ đến hạn, ôn cả 3: đủ', isOk('2026-12-10', srs), true);

state = stateWith(50);
review(state, '2026-12-10', 19);
check('50 thẻ đến hạn, ôn 19: chưa đủ', isOk('2026-12-10', srs), false);
review(state, '2026-12-10', 1);
check('50 thẻ đến hạn, ôn 20: đủ', isOk('2026-12-10', srs), true);

state = stateWith(12);
review(state, '2026-12-10', 11);
deleteCard(state, '2026-12-10', dueCards('2026-12-10', state)[0].id);
check('12 thẻ đến hạn, ôn 11, xoá 1: đủ', isOk('2026-12-10', srs), true);

check('khối nộp từ mốc 2, chưa có số thẻ', proofOf(srs).show({}), '');
check('dòng chữ khi đã xong', proofOf(srs).show({ reviewed: 34, added: 12 }), 'Đã ôn 34 thẻ · Đã thêm 12 thẻ mới');

// Khối Sentence mining: thêm ít nhất 8 thẻ
const mining = { proofType: 'cardsAdded', minCards: 8 };
state = stateWith(7);
check('thêm 7 thẻ: chưa đủ', isOk('2026-12-09', mining), false);
add(state, '2026-12-09', 1);
check('thêm 8 thẻ: đủ', isOk('2026-12-09', mining), true);


// ===== NGUỒN ĐIỀN SẴN CỦA THẺ MỚI =====

state = emptyState();
check('chưa đánh dấu unit nào', lastUnitName(state, courses), 'Từ Vựng Cơ Bản Plus · Unit 3');
finishBlock(state, '2026-12-09', { id: 'skill' }, { units: [{ course: 'prep-42', n: 1 }, { course: 'prep-42', n: 2 }] }, '2026-12-09 20:00');
finishBlock(state, '2026-12-09', { id: 'base' }, { units: [{ course: 'prep-20', n: 4 }] }, '2026-12-09 07:00');
check('unit nộp sau cùng', lastUnitName(state, courses), 'IELTS - Reading Cơ bản · Unit 2');

report('test-srs');
