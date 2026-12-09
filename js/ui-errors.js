// Màn Sổ lỗi: ghi lỗi, làm lại lỗi cũ, xem mình hay sai gì.
// Hộp "Ghi lỗi" nằm ở cuối file, màn Hôm nay cũng dùng.

import { today, shortDate } from './dates.js';
import { addError, redoError, deleteError, dayOutput } from './progress.js';
import { proofOf } from './proofs.js';
import { saveState } from './store.js';
import { esc, joinText } from './html.js';

const LIST_MAX = 30; // danh sách chỉ hiện chừng này lỗi, nhiều quá thì điện thoại chậm
const REDO_MAX = 10; // mỗi lượt chỉ làm lại chừng này lỗi, nhiều quá thì ngợp

let box, state, data; // khung trên trang, tiến độ, dữ liệu: app.js đưa vào lúc khởi động
const filter = { skill: '', status: 'open' }; // danh sách đang lọc theo kỹ năng nào, còn mở hay đã đóng

// Lượt làm lại
let queue = [];         // các lỗi còn phải làm, lỗi đang làm đứng đầu; trống là không làm
let isRevealed = false; // lỗi đang làm đã mở ra so chưa


// ===== MỞ MÀN, VẼ LẠI =====

export function startErrors(theBox, theState, theData) {
  [box, state, data] = [theBox, theState, theData];
  box.addEventListener('click', onClick);
  box.addEventListener('change', onFilter);
  fillSkills();
}

export function showErrors() {
  queue = [];
  draw();
}

function draw() {
  box.innerHTML = queue.length > 0 ? redoHtml(queue[0]) : topHtml() + typesHtml() + listHtml();
}

// Lưu rồi vẽ lại
function update() {
  saveState(state);
  draw();
}

const skillName = id => data.courses.tracks[id].name;
const findError = id => state.errors.find(error => error.id === id);

// Các lựa chọn của một ô <select>
function optionsHtml(values, nameOf = value => value, selected = null) {
  return values.map(value => `<option value="${esc(value)}" ${value === selected ? 'selected' : ''}>${esc(nameOf(value))}</option>`).join('');
}


// ===== PHẦN TRÊN CÙNG =====

function topHtml() {
  if (state.errors.length === 0) {
    return `
      <p class="lede">Chưa có lỗi nào. Sai câu nào thì ghi câu đó, kèm cách làm lần sau.</p>
      <p class="links-row"><button class="button go" type="button" data-action="add">Ghi lỗi</button></p>`;
  }

  const counts = dayOutput(today(), state).errors;
  const isEnough = counts.redone > 0 && proofOf({ proofType: 'errorsReviewed' }).isOk(counts); // hôm nay làm lại vậy là đủ
  const list = redoList();
  const openCount = state.errors.filter(error => !error.closed).length;
  const doneToday = [counts.added > 0 && `ghi ${counts.added}`, counts.redone > 0 && `làm lại ${counts.redone}`].filter(Boolean);
  return `
    <p class="lede">${joinText(
      openCount > 0 ? `${openCount} lỗi còn mở` : 'Không còn lỗi mở',
      doneToday.length > 0 && `hôm nay ${doneToday.join(', ')}`,
    )}</p>
    <p class="links-row">
      ${isEnough ? '<a class="button go" href="#hom-nay">Về Hôm nay</a>' : ''}
      ${list.length > 0 ? `<button class="button ${isEnough ? '' : 'go'}" type="button" data-action="redo">Làm lại ${list.length} lỗi</button>` : ''}
      <button class="button" type="button" data-action="add">Ghi lỗi</button>
    </p>`;
}

// Năm loại lỗi nhiều nhất, tính cả lỗi đã đóng
function typesHtml() {
  const types = {};
  for (const { skill, type } of state.errors) {
    const name = joinText(skillName(skill), type);
    types[name] ??= { name, skill, count: 0 };
    types[name].count++;
  }
  const top = Object.values(types).sort((a, b) => b.count - a.count).slice(0, 5);
  if (top.length === 0) return '';

  const rows = top.map(({ name, skill, count }) => `
    <li class="count" data-track="${skill}">
      <span>${esc(name)}</span>
      <span class="mono">${count}</span>
      <span class="bar"><i style="width: ${Math.round(100 * count / top[0].count)}%"></i></span>
    </li>`);
  return `
    <section class="block">
      <div class="block-head"><h2>Hay sai nhất</h2></div>
      <ul class="card">${rows.join('')}</ul>
    </section>`;
}


// ===== DANH SÁCH LỖI =====

function listHtml() {
  if (state.errors.length === 0) return '';

  const closed = state.errors.filter(error => error.closed);
  const open = state.errors.filter(error => !error.closed);
  const found = (filter.status === 'closed' ? closed : open)
    .filter(error => !filter.skill || error.skill === filter.skill)
    .reverse(); // lỗi mới ghi lên đầu

  let note = '';
  if (found.length === 0) note = 'Không có lỗi nào.';
  if (found.length > LIST_MAX) note = `Hiện ${LIST_MAX} lỗi mới nhất trong ${found.length} lỗi. Lọc theo kỹ năng để thấy lỗi khác.`;

  const skills = ['', ...Object.keys(data.plan.errorTypes)];
  const statusNames = { open: `Còn mở (${open.length})`, closed: `Đã đóng (${closed.length})` };
  return `
    <section class="block">
      <div class="block-head"><h2>Tất cả lỗi</h2></div>
      <div class="filters">
        <select name="skill" aria-label="Kỹ năng">${optionsHtml(skills, id => (id ? skillName(id) : 'Mọi kỹ năng'), filter.skill)}</select>
        <select name="status" aria-label="Trạng thái">${optionsHtml(['open', 'closed'], id => statusNames[id], filter.status)}</select>
      </div>
      <ul class="card rows">${found.slice(0, LIST_MAX).map(itemHtml).join('')}</ul>
      <p class="hint">${note}</p>
    </section>`;
}

function itemHtml({ id, date, skill, type, what, why, fix, source, okStreak, closed }) {
  return `
    <li>
      <details name="error">
        <summary>
          <span class="name">${esc(what)}</span>
          <span class="mono">${shortDate(date)}</span>
          <span class="what">${esc(joinText(skillName(skill), type, !closed && okStreak > 0 && `đã đúng ${okStreak} lần`))}</span>
        </summary>
        <div class="sheet">
          <p><b>Lần sau:</b> ${esc(fix)}</p>
          ${why ? `<p><b>Vì sao sai:</b> ${esc(why)}</p>` : ''}
          ${source ? `<p class="hint">${esc(source)}</p>` : ''}
          <button class="button" type="button" data-action="edit" data-id="${id}">Sửa</button>
          <details class="skip">
            <summary>Xoá lỗi này</summary>
            <button class="button" type="button" data-action="delete" data-id="${id}">Xoá hẳn</button>
          </details>
        </div>
      </details>
    </li>`;
}


// ===== LÀM LẠI =====

// Các lỗi của một lượt làm lại, cũ nhất trước.
// Lỗi hôm nay làm lại rồi thì thôi, trừ khi đã làm hết mà muốn làm thêm lượt nữa.
function redoList() {
  const open = state.errors.filter(error => !error.closed).sort((a, b) => a.date.localeCompare(b.date));
  const left = open.filter(error => !error.redos?.includes(today()));
  return (left.length > 0 ? left : open).slice(0, REDO_MAX);
}

// Một lỗi: hiện chỗ sai, tự nhắc lại cách làm rồi mới mở ra so
function redoHtml({ skill, type, what, why, fix, source, okStreak }) {
  const back = `
    <p class="back">${esc(fix)}</p>
    ${why ? `<p class="hint">Vì sao sai: ${esc(why)}</p>` : ''}`;
  const answers = `
    <button class="button" type="button" data-action="wrong">Vẫn sai <small>lần sau làm lại</small></button>
    <button class="button finish" type="button" data-action="right">Đúng <small>${okStreak > 0 ? 'đóng lỗi này' : 'đúng lần nữa thì đóng'}</small></button>`;
  return `
    <div class="flash-head">
      <p>Còn ${queue.length} lỗi</p>
      <button class="text-button" type="button" data-action="stop">Dừng</button>
    </div>
    <div class="flash long card">
      <p class="hint">${esc(joinText(skillName(skill), type, source))}</p>
      <p class="front">${esc(what)}</p>
      ${isRevealed ? back : '<p class="hint">Lần sau làm gì? Tự nhắc lại rồi mở ra so.</p>'}
    </div>
    <div class="answers">
      ${isRevealed ? answers : '<button class="button finish" type="button" data-action="reveal">Mở ra so</button>'}
    </div>`;
}

function answer(isRight) {
  redoError(today(), queue.shift(), isRight); // shift() lấy lỗi đầu hàng ra
  isRevealed = false;
  update();
  window.scrollTo(0, 0);
}


// ===== BẤM NÚT, LỌC =====

// Nút nào có data-action="redo" thì chạy dòng redo ở đây, và tương tự với các nút khác
const actions = {
  add: () => openErrorForm('', fields => {
    addError(state, today(), fields);
    update();
  }),
  edit: ({ id }) => openEditForm(findError(id)),
  delete: ({ id }) => {
    deleteError(state, id);
    update();
  },
  redo: () => {
    queue = redoList();
    isRevealed = false;
    draw();
  },
  reveal: () => {
    isRevealed = true;
    draw();
    box.querySelector('.back').scrollIntoView({ block: 'center' }); // câu sai viết dài thì cuộn tới cách làm
  },
  right: () => answer(true),
  wrong: () => answer(false),
  stop: () => {
    queue = [];
    draw();
  },
};

function onClick(event) {
  const button = event.target.closest('[data-action]');
  if (button) actions[button.dataset.action](button.dataset);
}

function onFilter(event) {
  const { name, value } = event.target;
  filter[name] = value;
  draw();
  box.querySelector(`[name="${name}"]`).focus();
}


// ===== HỘP GHI LỖI =====

const dialog = document.getElementById('error-dialog'); // hộp này viết sẵn trong index.html
const form = dialog.querySelector('form');
const inputs = form.elements;

let onSave;            // việc cần làm khi bấm Lưu, do nơi mở hộp đưa vào
let needsReset = true; // lần ghi lỗi tới phải xoá sạch các ô: vì chưa mở lần nào, hoặc vừa sửa một lỗi cũ

// Điền các kỹ năng. Đổi kỹ năng thì đổi danh sách loại lỗi theo.
function fillSkills() {
  inputs.skill.innerHTML = optionsHtml(Object.keys(data.plan.errorTypes), skillName);
  inputs.skill.addEventListener('change', fillTypes);
  fillTypes();
}

function fillTypes() {
  inputs.type.innerHTML = optionsHtml(data.plan.errorTypes[inputs.skill.value]);
}

function openDialog(title, save) {
  document.getElementById('error-title').textContent = title;
  onSave = save;
  dialog.showModal();
}

// Ghi lỗi mới. Lần đầu mở thì chọn sẵn kỹ năng skill, về sau giữ kỹ năng và nguồn của lỗi vừa ghi.
export function openErrorForm(skill, save) {
  if (needsReset) {
    form.reset();
    if (data.plan.errorTypes[skill]) inputs.skill.value = skill;
    fillTypes();
    needsReset = false;
  }
  openDialog('Ghi lỗi', save);
}

// Sửa một lỗi cũ
function openEditForm(error) {
  inputs.skill.value = error.skill;
  fillTypes();
  for (const name of ['type', 'what', 'why', 'fix', 'source']) inputs[name].value = error[name];
  needsReset = true;
  openDialog('Sửa lỗi', fields => {
    Object.assign(error, fields);
    update();
  });
}

// Bấm Lưu: lưu xong thì hộp tự đóng
form.addEventListener('submit', event => {
  for (const field of inputs) field.value = field.value.trim(); // ô chỉ gõ dấu cách thì coi như để trống
  if (!form.reportValidity()) {
    event.preventDefault(); // còn ô bắt buộc bị trống thì chưa đóng
    return;
  }
  onSave(Object.fromEntries(new FormData(form)));
  for (const name of ['what', 'why', 'fix']) inputs[name].value = '';
});

document.getElementById('error-close').addEventListener('click', () => dialog.close());
