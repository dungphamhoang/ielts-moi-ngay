// Bằng chứng: mỗi khối bắt nộp một loại (SPEC mục 5.3). Mỗi loại có 4 phần:
//   fields  các ô nhập, viết bằng HTML
//   read    đọc các ô đó thành bằng chứng để lưu
//   isOk    bằng chứng đã đủ chưa; chưa đủ thì nút Xong bị khoá
//   show    dòng chữ hiện lại khi khối đã xong
// Loại nào có thêm phần tell thì hiện một dòng nhắc ngay lúc đang nhập.
// fields và read được đưa thêm đầu ra trong ngày (dayOutput trong js/progress.js) và nội dung 3 file trong thư mục data.

import { joinText } from './html.js';
import { scoredSkills, scorePattern, readScores, totalText } from './score.js';

const ENOUGH_REVIEWS = 20; // ôn chừng này thẻ là đủ, dù còn thẻ đến hạn
const ENOUGH_NEW = 5;      // ngày không có thẻ đến hạn thì thêm chừng này thẻ mới
const ENOUGH_REDOS = 5;    // làm lại chừng này lỗi là đủ, dù còn lỗi mở
const MIN_WORDS = { 'Task 1': 150, 'Task 2': 250, 'Đoạn văn': 80 }; // bài viết phải đủ chừng này từ

const PROOFS = {

  // Không phải nhập gì
  check: {
    fields: () => '',
    read: () => ({}),
    isOk: () => true,
    show: () => '',
  },

  // Vừa học xong 1 hay 2 unit, unit cuối được mấy cúp
  unitsDone: {
    fields: ({ units }) => {
      const choices = units.map((unit, i) => {
        const names = units.slice(0, i + 1).map(({ n }) => `Unit ${n}`).join(' và ');
        return `<label class="choice"><input type="radio" name="count" value="${i + 1}"> Đã học xong ${names}</label>`;
      });
      const cups = ['', 0, 1, 2, 3].map(n => `<option value="${n}">${n === '' ? 'không ghi' : n}</option>`);
      return `
        ${choices.join('')}
        <label class="choice">Số cúp của unit cuối <select name="cups">${cups.join('')}</select></label>`;
    },
    read: (values, block) => {
      const units = block.units.slice(0, Number(values.get('count'))).map(({ course, n }) => ({ course: course.id, n }));
      const cups = values.get('cups');
      if (units.length > 0 && cups) units.at(-1).cups = Number(cups);
      return { units };
    },
    isOk: proof => proof.units.length >= 1,
    show: proof => {
      const { n, cups } = proof.units.at(-1);
      return cups === undefined ? '' : `Unit ${n} được ${cups} cúp.`;
    },
  },

  // Một câu về điều mình nhận ra
  note: {
    fields: () => `
      <label class="field">Một câu: hôm nay mình nhận ra điều gì?
        <textarea name="text" rows="2"></textarea>
      </label>
      <p class="hint">Ít nhất 10 ký tự.</p>`,
    read: values => ({ text: values.get('text').trim() }),
    isOk: proof => proof.text.length >= 10,
    show: proof => proof.text,
  },

  // Ôn thẻ từ. Màn Thẻ từ tự đếm, ở đây không phải nhập gì.
  cardsReviewed: {
    fields: (block, { cards }) => (cards.due > 0
      ? `<p>Đã ôn ${cards.reviewed} thẻ, cần ít nhất ${neededReviews(cards)}.</p>`
      : `<p>Đã thêm ${cards.added} thẻ mới, cần ít nhất ${ENOUGH_NEW}.</p>`),
    read: (values, block, { cards }) => cards,
    isOk: cards => (cards.due > 0 ? cards.reviewed >= neededReviews(cards) : cards.added >= ENOUGH_NEW),
    show: ({ reviewed, added }) => joinText(reviewed > 0 && `Đã ôn ${reviewed} thẻ`, added > 0 && `Đã thêm ${added} thẻ mới`),
  },

  // Thêm thẻ mới, cũng do màn Thẻ từ đếm
  cardsAdded: {
    fields: ({ minCards }, { cards }) => `<p>Đã thêm ${cards.added} thẻ mới, cần ít nhất ${minCards}.</p>`,
    read: (values, block, { cards }) => ({ added: cards.added }),
    isOk: ({ added }, { minCards }) => added >= minCards,
    show: ({ added }) => `Đã thêm ${added} thẻ mới`,
  },

  // Ghi lỗi vào sổ, hoặc xác nhận hôm nay không có lỗi
  errorsLogged: {
    fields: (block, { errors }) => `
      ${errors.added > 0
        ? `<p>Đã ghi ${errors.added} lỗi.</p>`
        : '<label class="choice"><input type="checkbox" name="none"> Hôm nay không có lỗi đáng ghi</label>'}
      <button class="button" type="button" data-action="error">Ghi lỗi</button>`,
    read: (values, block, { errors }) => ({ errors: errors.added, none: values.has('none') }),
    isOk: proof => proof.errors > 0 || proof.none,
    show: proof => (proof.errors > 0 ? `Đã ghi ${proof.errors} lỗi.` : 'Không có lỗi đáng ghi.'),
  },

  // Làm lại lỗi cũ. Màn Sổ lỗi tự đếm.
  errorsReviewed: {
    fields: (block, { errors }) => (neededRedos(errors) > 0
      ? `<p>Đã làm lại ${errors.redone} lỗi, cần ít nhất ${neededRedos(errors)}.</p>`
      : '<p>Không có lỗi nào cần làm lại.</p>'),
    read: (values, block, { errors }) => errors,
    isOk: errors => errors.redone >= neededRedos(errors),
    show: ({ redone }) => (redone > 0 ? `Đã làm lại ${redone} lỗi.` : ''),
  },

  // Số câu đúng của một bài luyện
  score: {
    fields: () => `
      <label class="field">Số câu đúng <input name="score" placeholder="13/20" autocomplete="off"></label>
      <label class="field">Dạng câu hỏi <input name="type" placeholder="Ví dụ: Matching Headings" autocomplete="off"></label>`,
    read: (values, { skill }) => {
      const [right, total] = values.get('score').split('/').map(Number); // "13/20" thành 13 và 20
      return { right, total, type: values.get('type').trim(), skill };
    },
    isOk: ({ right, total }) => total > 0 && right >= 0 && right <= total,
    tell: ({ right, total }) => (right / total < 0.8 ? 'Dưới 80%, nhớ ghi các câu sai vào Sổ lỗi.' : ''),
    show: ({ right, total, type }) => joinText(total > 0 && `Đúng ${right}/${total} câu`, type),
  },

  // Bài viết: phải đủ số từ
  writing: {
    fields: () => `
      ${Object.entries(MIN_WORDS).map(([task, words]) => `
        <label class="choice"><input type="radio" name="task" value="${task}"> ${task} (ít nhất ${words} từ)</label>`).join('')}
      <label class="field">Số từ <input name="words" inputmode="numeric" autocomplete="off"></label>
      <label class="field">Band AI chấm, chưa chấm thì bỏ trống <input name="band" inputmode="decimal" autocomplete="off"></label>`,
    read: values => ({ task: values.get('task'), words: Number(values.get('words')), band: values.get('band').trim() }),
    isOk: ({ task, words }) => words >= MIN_WORDS[task],
    show: ({ task, words, band }) => joinText(task, words > 0 && `${words} từ`, band && `band ${band}`),
  },

  // Điểm thi thử: phải đủ các phần của đề đó. Màn Thi thử cũng dùng các ô này.
  mockScores: {
    fields: ({ mock, scores }, output, { plan, courses }) => {
      const inputs = mock.parts.map(skill => {
        const value = scores?.raw?.[skill] ?? scores?.[skill]?.toFixed(1) ?? ''; // điểm đã lưu, nếu có
        const keyboard = plan.scoring.rawToBand[skill] ? 'text' : 'decimal';     // phần nào chỉ ghi band thì hiện bàn phím số
        return `
          <label class="field">${courses.tracks[skill].name}
            <input name="${skill}" value="${value}" pattern="${scorePattern(skill, plan.scoring)}" title="Ví dụ: 5.5" inputmode="${keyboard}" autocomplete="off">
          </label>`;
      });
      return `
        <div class="scores">${inputs.join('')}</div>
        <p class="hint">Ghi band như 5.5. Listening và Reading ghi số câu đúng như 17/40 cũng được.</p>`;
    },
    read: (values, { mock }, output, { plan }) => readScores(values, mock.parts, plan.scoring),
    isOk: (scores, { mock }) => mock.parts.every(skill => skill in scores),
    tell: scores => {
      const guesses = Object.entries(scores.raw).map(([skill, raw]) => `${raw} là band ${scores[skill].toFixed(1)} (ước lượng)`);
      return joinText(...guesses, scoredSkills(scores).length > 0 && totalText(scores));
    },
    show: () => '', // màn Hôm nay hiện cả bảng kết quả thay cho một dòng chữ
  },

  // Review tuần. Trả lời ở màn Tuần, ở đây chỉ đếm.
  weeklyReview: {
    fields: ({ questions }, { answered }) => `<p>Đã trả lời ${answered}/${questions.length} câu ở màn Tuần.</p>`,
    read: (values, block, { answered }) => ({ answered }),
    isOk: ({ answered }, { questions }) => answered >= questions.length,
    show: ({ answered }) => (answered > 0 ? `Đã trả lời ${answered} câu.` : ''),
  },

  // Câu cam kết: phải có chữ "Sau khi" và một giờ cụ thể như 6:15, 6h15, 20h, 8 giờ
  intention: {
    fields: () => `
      <label class="field">Câu cam kết
        <textarea name="text" rows="2" placeholder="Sau khi ăn sáng, mình học ở bàn học lúc 6:15"></textarea>
      </label>
      <p class="hint">Cần có chữ “Sau khi” và một giờ cụ thể.</p>`,
    read: values => ({ text: values.get('text').trim() }),
    isOk: proof => /sau khi/i.test(proof.text) && /\d ?(:|h|g)/i.test(proof.text),
    show: proof => proof.text,
  },
};

// Cần ôn mấy thẻ mới đủ: hết số thẻ đến hạn, nhưng nhiều nhất là 20. Xoá bớt thẻ thì chỉ cần ôn hết số còn lại.
function neededReviews({ due, waiting, reviewed }) {
  return Math.min(due, ENOUGH_REVIEWS, reviewed + waiting);
}

// Cần làm lại mấy lỗi mới đủ: 5 lỗi, hoặc ít hơn nếu không còn đủ 5 lỗi mở
function neededRedos({ redone, left }) {
  return Math.min(ENOUGH_REDOS, redone + left);
}

export function proofOf(block) {
  return PROOFS[block.proofType] ?? PROOFS.check;
}
