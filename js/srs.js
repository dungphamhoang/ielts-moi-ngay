// Thẻ từ ôn theo 5 hộp (cách ôn Leitner, SPEC mục 5.4). Kiểm bằng scripts/test-srs.mjs.
// Nhớ thì thẻ lên một hộp, lên càng cao càng lâu mới ôn lại. Quên thì về hộp 1.
// Không đụng tới trang web.
//
// Mỗi thẻ gồm:
//   front, back, example, source   từ hoặc cụm từ, nghĩa, câu ví dụ, nguồn
//   box                            đang ở hộp mấy: 1 tới 5, hoặc "mastered" là đã thuộc
//   due                            ngày phải ôn lại
//   created, reviews, lapses       ngày tạo, số lần ôn, số lần quên

import { addDays } from './dates.js';


// ===== NHỚ, QUÊN =====

// Nếu nhớ thì thẻ sang hộp nào, ngày nào ôn lại. srs là các con số trong plan.json.
export function ifRemembered({ box }, date, srs) {
  const { intervalsDaysByBox, masteredRecheckDays } = srs;
  const isLastBox = box === 'mastered' || box === intervalsDaysByBox.length;
  if (isLastBox) return { box: 'mastered', due: addDays(date, masteredRecheckDays) };

  const nextBox = box + 1;
  return { box: nextBox, due: addDays(date, intervalsDaysByBox[nextBox - 1]) }; // danh sách đếm từ 0 nên phải trừ 1
}

// Ghi kết quả ôn một thẻ
export function reviewCard(state, date, card, isRemembered, srs) {
  dayLog(state, date).reviewed++;
  card.reviews++;
  if (isRemembered) {
    Object.assign(card, ifRemembered(card, date, srs));
  } else {
    card.lapses++;
    card.box = 1;
    card.due = addDays(date, 1);
  }
}


// ===== THÊM, XOÁ =====

// Thêm nhiều thẻ một lúc. Mỗi thẻ trong list có front, back, example, source.
export function addCards(state, date, list) {
  dayLog(state, date).added += list.length;
  for (const fields of list) {
    state.cards.push({ id: newId(), ...fields, box: 1, due: date, created: date, reviews: 0, lapses: 0 });
  }
}

export function deleteCard(state, date, id) {
  const card = state.cards.find(item => item.id === id);
  if (card.created === date) dayLog(state, date).added--; // thẻ vừa thêm hôm nay thì không tính là thẻ mới nữa
  state.cards = state.cards.filter(item => item !== card);
}

// Mã riêng của mỗi thẻ, ghép từ giờ lúc này và một số ngẫu nhiên nên không trùng nhau
function newId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

// Đọc nhiều dòng dạng "từ | nghĩa | câu ví dụ". Dòng nào thiếu phần thì trả lại trong badLines để sửa.
export function parseLines(text) {
  const cards = [];
  const badLines = [];
  for (const line of text.split('\n')) {
    const [front, back, example] = line.split('|').map(part => part.trim());
    if (front && back && example) cards.push({ front, back, example });
    else if (line.trim()) badLines.push(line);
  }
  return { cards, badLines };
}


// ===== ĐẾM =====

// Các thẻ đến hạn, hạn cũ nhất trước
export function dueCards(date, state) {
  return state.cards.filter(card => card.due <= date).sort((a, b) => a.due.localeCompare(b.due));
}

// Đếm thẻ của một ngày:
//   due       số thẻ đến hạn lúc đầu ngày     reviewed  số thẻ đã ôn
//   waiting   số thẻ còn phải ôn              added     số thẻ mới
export function cardCounts(date, state) {
  const waiting = dueCards(date, state).length;
  return { due: waiting, reviewed: 0, added: 0, ...state.reviewLog[date], waiting };
}

// Sổ đếm thẻ của một ngày. Ôn hay thêm thẻ đầu tiên trong ngày thì ghi luôn số thẻ đang đến hạn,
// vì ôn xong thẻ nào là thẻ đó hết đến hạn, về sau không đếm lại được.
function dayLog(state, date) {
  state.reviewLog[date] ??= { due: dueCards(date, state).length, reviewed: 0, added: 0 };
  return state.reviewLog[date];
}
