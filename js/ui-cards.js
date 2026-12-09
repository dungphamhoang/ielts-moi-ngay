// Màn Thẻ từ: ôn thẻ đến hạn, thêm thẻ, tìm, sửa và xoá thẻ. Luật ôn nằm ở js/srs.js.

import { today, diffDays, shortDate } from './dates.js';
import { ifRemembered, reviewCard, addCards, deleteCard, parseLines, dueCards, cardCounts } from './srs.js';
import { lastUnitName } from './progress.js';
import { saveState } from './store.js';
import { esc, joinText } from './html.js';

const LIST_MAX = 30; // danh sách chỉ hiện chừng này thẻ, nhiều quá thì điện thoại chậm

let box, state, data; // khung trên trang, tiến độ, dữ liệu: app.js đưa vào lúc khởi động

// Lượt ôn
let card = null;       // thẻ đang ôn, null là không ôn
let isFlipped = false; // thẻ đó đã lật chưa
let left = 0;          // còn mấy thẻ, tính cả thẻ đang ôn


// ===== MỞ MÀN, VẼ LẠI =====

// Vẽ khung một lần lúc khởi động. Về sau draw() chỉ vẽ lại phần trên cùng và danh sách,
// nên chữ đang gõ dở trong ô Thêm thẻ không bị mất.
export function startCards(theBox, theState, theData) {
  [box, state, data] = [theBox, theState, theData];
  box.innerHTML = `
    <div id="cards-top"></div>
    <div id="cards-rest">
      <section class="block">
        <div class="block-head"><h2>Thêm thẻ</h2><span class="mono" id="cards-new"></span></div>
        <form class="card sheet" data-form="add">
          <p class="hint" role="status"></p>
          ${fieldsHtml({})}
          <button class="button finish">Thêm thẻ</button>
        </form>
        <details class="card">
          <summary>Dán nhiều thẻ một lúc</summary>
          <form class="sheet" data-form="paste">
            <p class="hint" role="status"></p>
            <label class="field">Mỗi dòng một thẻ: từ | nghĩa | câu ví dụ
              <textarea name="lines" rows="5" placeholder="spacious | rộng rãi | The living room is spacious." required></textarea>
            </label>
            <label class="field">Nguồn <input name="source"></label>
            <button class="button finish">Thêm các thẻ này</button>
          </form>
        </details>
      </section>

      <section class="block" id="cards-all">
        <div class="block-head"><h2>Tất cả thẻ</h2><span class="mono" id="cards-total"></span></div>
        <input id="cards-search" aria-label="Tìm thẻ" placeholder="Tìm thẻ" autocapitalize="none">
        <ul class="card rows" id="cards-list"></ul>
        <p class="hint" id="cards-note"></p>
      </section>
    </div>`;

  box.addEventListener('click', onClick);
  box.addEventListener('submit', onSubmit);
  find('#cards-search').addEventListener('input', drawList);
  document.addEventListener('keydown', onKey);
}

export function showCards() {
  card = null;
  const source = lastUnitName(state, data.courses);
  find('[data-form="add"]').elements.source.value = source;
  find('[data-form="paste"]').elements.source.value = source;
  for (const line of box.querySelectorAll('[role="status"]')) line.textContent = ''; // xoá dòng báo của lần trước
  draw();
}

function draw() {
  const { added } = cardCounts(today(), state);
  find('#cards-top').innerHTML = card ? reviewHtml() : overviewHtml();
  find('#cards-rest').hidden = card !== null; // đang ôn thì chỉ hiện thẻ
  find('#cards-new').textContent = `hôm nay ${added}/${data.plan.srs.dailyNewMax}`;
  drawList();
}

// Lưu rồi vẽ lại
function update() {
  saveState(state);
  draw();
}

const find = selector => box.querySelector(selector);
const boxName = id => (id === 'mastered' ? 'Thuộc' : `Hộp ${id}`);


// ===== PHẦN TRÊN CÙNG =====

// Lúc không ôn: số thẻ đến hạn, nút Ôn, số thẻ trong từng hộp
function overviewHtml() {
  if (state.cards.length === 0) return '<p class="lede">Chưa có thẻ nào. Thêm thẻ đầu tiên ở dưới.</p>';

  const { waiting, reviewed } = cardCounts(today(), state);
  const { dailyReviewMax } = data.plan.srs;
  const isEnough = reviewed >= dailyReviewMax || (reviewed > 0 && waiting === 0); // hôm nay ôn vậy là đủ
  return `
    <p class="lede">${joinText(`${waiting || 'Không có'} thẻ đến hạn`, reviewed > 0 && `hôm nay đã ôn ${reviewed} thẻ`)}</p>
    ${isEnough && waiting > 0 ? `<p class="hint">Mỗi ngày ôn ${dailyReviewMax} thẻ là đủ, phần còn lại để mai.</p>` : ''}
    ${isEnough ? '<a class="button go start" href="#hom-nay">Về Hôm nay</a>' : ''}
    ${waiting > 0 ? `<button class="button ${isEnough ? '' : 'go'} start" type="button" data-action="review">Ôn ${sessionSize()} thẻ</button>` : ''}
    ${boxesHtml()}`;
}

function boxesHtml() {
  const cells = [1, 2, 3, 4, 5, 'mastered'].map(id => {
    const count = state.cards.filter(item => item.box === id).length;
    return `<li><b>${count}</b>${boxName(id)}</li>`;
  });
  return `
    <ul class="boxes card">${cells.join('')}</ul>
    <p class="hint">Nhớ thì thẻ lên một hộp, lên càng cao càng lâu mới ôn lại. Quên thì về hộp 1.</p>`;
}

// Lúc ôn: một thẻ, lật rồi mới hiện nghĩa
function reviewHtml() {
  const daysLater = diffDays(today(), ifRemembered(card, today(), data.plan.srs).due);
  const back = `
    <p class="back">${esc(card.back)}</p>
    <p lang="en">${esc(card.example)}</p>
    <p class="hint">${esc(card.source)}</p>`;
  const answers = `
    <button class="button" type="button" data-action="forget">Quên <small>mai ôn lại</small></button>
    <button class="button finish" type="button" data-action="remember">Nhớ <small>${daysLater} ngày nữa ôn lại</small></button>`;
  return `
    <div class="flash-head">
      <p>Còn ${left} thẻ</p>
      <button class="text-button" type="button" data-action="stop">Dừng</button>
    </div>
    <div class="flash card">
      <p class="front" lang="en">${esc(card.front)}</p>
      ${isFlipped ? back : ''}
    </div>
    <div class="answers">
      ${isFlipped ? answers : '<button class="button finish" type="button" data-action="flip">Lật</button>'}
    </div>
    <p class="hint keys">Phím tắt: Space lật, 1 quên, 2 nhớ.</p>`;
}


// ===== LƯỢT ÔN =====

// Lượt ôn gồm mấy thẻ. Mỗi ngày nên ôn tối đa 60; ôn đủ rồi mà muốn ôn nữa thì không chặn.
function sessionSize() {
  const { waiting, reviewed } = cardCounts(today(), state);
  const room = data.plan.srs.dailyReviewMax - reviewed; // hôm nay còn nên ôn mấy thẻ
  return room > 0 ? Math.min(waiting, room) : waiting;
}

// Sang thẻ kế tiếp. Chọn ngẫu nhiên, để khỏi nhớ theo thứ tự.
function nextCard() {
  const cards = dueCards(today(), state).slice(0, left);
  card = cards[Math.floor(Math.random() * cards.length)] ?? null; // hết thẻ thì hết lượt
  isFlipped = false;
  draw();
}

function answer(isRemembered) {
  reviewCard(state, today(), card, isRemembered, data.plan.srs);
  saveState(state);
  left--;
  nextCard();
}


// ===== DANH SÁCH THẺ =====

function drawList() {
  const words = plain(find('#cards-search').value.trim());
  const found = state.cards.filter(item => plain(joinText(item.front, item.back, item.example, item.source)).includes(words));
  found.reverse(); // thẻ mới thêm lên đầu

  let note = '';
  if (found.length === 0) note = 'Không có thẻ nào khớp.';
  if (found.length > LIST_MAX) note = `Hiện ${LIST_MAX} trong ${found.length} thẻ. Gõ vào ô tìm để thấy thẻ khác.`;

  find('#cards-all').hidden = state.cards.length === 0;
  find('#cards-total').textContent = `${state.cards.length} thẻ`;
  find('#cards-list').innerHTML = found.slice(0, LIST_MAX).map(itemHtml).join('');
  find('#cards-note').textContent = note;
}

function itemHtml(item) {
  const facts = joinText(`Ôn lại ${shortDate(item.due)}`, `đã ôn ${item.reviews} lần`, `quên ${item.lapses} lần`);
  return `
    <li>
      <details name="card">
        <summary>
          <span class="name" lang="en">${esc(item.front)}</span>
          <span class="mono">${boxName(item.box)}</span>
          <span class="what">${esc(item.back)}</span>
        </summary>
        <form class="sheet" data-form="edit" data-id="${item.id}">
          ${fieldsHtml(item)}
          <p class="hint">${facts}</p>
          <button class="button finish">Lưu</button>
          <details class="skip">
            <summary>Xoá thẻ này</summary>
            <button class="button" type="button" data-action="delete" data-id="${item.id}">Xoá hẳn</button>
          </details>
        </form>
      </details>
    </li>`;
}

// Bốn ô của một thẻ, dùng cho cả form thêm lẫn form sửa
function fieldsHtml({ front = '', back = '', example = '', source = '' }) {
  return `
    <label class="field">Từ hoặc cụm từ <input name="front" lang="en" autocapitalize="none" value="${esc(front)}" required></label>
    <label class="field">Nghĩa tiếng Việt <input name="back" autocapitalize="none" value="${esc(back)}" required></label>
    <label class="field">Câu ví dụ <textarea name="example" lang="en" rows="2" required>${esc(example)}</textarea></label>
    <label class="field">Nguồn <input name="source" value="${esc(source)}"></label>`;
}

// Viết thường và bỏ dấu, để gõ "rong rai" cũng tìm ra "rộng rãi"
function plain(text) {
  return text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replaceAll('đ', 'd');
}


// ===== BẤM NÚT, GÕ PHÍM =====

// Nút nào có data-action="flip" thì chạy dòng flip ở đây, và tương tự với các nút khác
const actions = {
  review: () => {
    left = sessionSize();
    nextCard();
  },
  flip: () => {
    isFlipped = true;
    draw();
  },
  forget: () => answer(false),
  remember: () => answer(true),
  stop: () => {
    card = null;
    draw();
  },
  delete: ({ id }) => {
    deleteCard(state, today(), id);
    update();
  },
};

function onClick(event) {
  const button = event.target.closest('[data-action]');
  if (button) actions[button.dataset.action](button.dataset);
}

// Phím tắt khi ôn trên máy tính: Space lật, 1 quên, 2 nhớ
function onKey(event) {
  if (!card || location.hash !== '#the-tu' || event.ctrlKey || event.metaKey || event.altKey) return;
  const keys = isFlipped ? { 1: 'forget', 2: 'remember' } : { ' ': 'flip' };
  const action = keys[event.key];
  if (!action) return;
  event.preventDefault();
  actions[action]();
}


// ===== NỘP FORM =====

// Form nào có data-form="add" thì chạy dòng add ở đây, và tương tự với các form khác
const submits = {
  add: (form, fields) => {
    addCards(state, today(), [fields]);
    for (const name of ['front', 'back', 'example']) form.elements[name].value = ''; // giữ ô Nguồn cho thẻ sau
    form.elements.front.focus();
    say(form, `Đã thêm “${fields.front}”.`);
  },
  paste: (form, { lines, source }) => {
    const { cards, badLines } = parseLines(lines);
    if (cards.length > 0) addCards(state, today(), cards.map(fields => ({ ...fields, source })));
    form.elements.lines.value = badLines.join('\n'); // dòng chưa đủ thì để lại cho Dũng sửa
    say(form, `Đã thêm ${cards.length} thẻ.${badLines.length > 0 ? ` Còn ${badLines.length} dòng chưa đủ 3 phần, sửa rồi thêm lại.` : ''}`);
  },
  edit: (form, fields) => {
    Object.assign(state.cards.find(item => item.id === form.dataset.id), fields);
  },
};

function onSubmit(event) {
  event.preventDefault();
  const form = event.target;
  for (const field of form.elements) field.value = field.value.trim(); // ô chỉ gõ dấu cách thì coi như để trống
  if (!form.reportValidity()) return; // còn ô bắt buộc bị trống thì trình duyệt nhắc
  submits[form.dataset.form](form, Object.fromEntries(new FormData(form)));
  update();
}

// Dòng báo ở đầu form
function say(form, text) {
  const { added } = cardCounts(today(), state);
  const { dailyNewMax } = data.plan.srs;
  const warning = ` Hôm nay đã thêm ${added} thẻ, quá ${dailyNewMax}. Thêm nhiều thì mấy ngày tới phải ôn nhiều.`;
  form.querySelector('[role="status"]').textContent = text + (added > dailyNewMax ? warning : '');
}
