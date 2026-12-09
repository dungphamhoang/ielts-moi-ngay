// Màn Hôm nay: việc của ngày, chế độ, bằng chứng.
// Mỗi khi dữ liệu đổi, draw() vẽ lại cả màn, nên chữ trên màn luôn khớp với dữ liệu.

import { today, nowText, addDays, diffDays, longDate, shortDate } from './dates.js';
import { buildDay, modeChoices, findUnit, weekTitle } from './plan.js';
import {
  setMode, finishBlock, undoBlock, skipUnit, unskipUnit, addError,
  dayStatus, dayOutput, skippedOn, streak, updateBestStreak,
} from './progress.js';
import { proofOf } from './proofs.js';
import { saveState } from './store.js';
import { openErrorForm } from './ui-errors.js';
import { resultHtml } from './ui-mocks.js';
import { esc, linkHtml, openButtonHtml, joinText } from './html.js';

// Bằng chứng do màn khác đếm: nút dẫn sang màn đó
const SCREEN_LINKS = {
  cardsReviewed: '<a class="button go" href="#the-tu">Mở Thẻ từ</a>',
  cardsAdded: '<a class="button go" href="#the-tu">Mở Thẻ từ</a>',
  errorsReviewed: '<a class="button go" href="#so-loi">Mở Sổ lỗi</a>',
  weeklyReview: '<a class="button go" href="#tuan">Mở Tuần</a>',
};

let box, state, data; // khung trên trang, tiến độ, dữ liệu: app.js đưa vào lúc khởi động
let date;             // ngày đang xem
let day;              // việc của ngày đó, do buildDay() sinh ra


// ===== MỞ MÀN, ĐỔI NGÀY, VẼ LẠI =====

export function startToday(theBox, theState, theData) {
  [box, state, data] = [theBox, theState, theData];
  box.addEventListener('click', onClick);
  box.addEventListener('input', onInput);
  box.addEventListener('submit', onSubmit);
}

export function showToday() {
  goTo(today());
}

function goTo(newDate) {
  date = newDate;
  box.innerHTML = ''; // xoá hẳn, để chữ gõ dở của ngày cũ không lẫn sang
  // Hôm nay đang học dở thì mở sẵn khối kế tiếp. Chưa học gì thì để nút Bắt đầu.
  const { kind, blocks } = buildDay(date, state, data);
  const { cards, errors } = dayOutput(date, state);
  const hasStarted = kind === 'mock' || blocks.some(block => block.done) || cards.reviewed + cards.added + errors.redone > 0;
  draw(date === today() && hasStarted ? 'next' : null);
  // Điện thoại nhỏ: cuộn vừa đủ để thấy nút đầu tiên của khối đang mở
  box.querySelector('.task > details[open] .button')?.scrollIntoView({ block: 'nearest' });
}

// open cho biết khối nào mở: 'same' giữ nguyên, 'next' khối kế tiếp, null không khối nào, hoặc mã của một khối
function draw(open = 'same') {
  const typed = [...box.querySelectorAll('form')].map(form => [form.dataset.id, new FormData(form)]); // chữ đang gõ dở
  const openBefore = box.querySelector('.task > details[open]')?.dataset.id;

  day = buildDay(date, state, data);
  if (open === 'same') open = openBefore;
  if (open === 'next') open = nextBlock()?.id;
  box.innerHTML = headHtml() + bodyHtml(open) + footHtml();

  for (const [id, values] of typed) fillForm(box.querySelector(`form[data-id="${id}"]`), values);
  for (const form of box.querySelectorAll('form')) checkForm(form);
}

// Lưu rồi vẽ lại
function update(open) {
  updateBestStreak(today(), state, data);
  saveState(state);
  draw(open);
}

const nextBlock = () => day.blocks.find(block => !block.done);
const blockById = id => day.blocks.find(block => block.id === id);
const isYesterday = () => date === addDays(today(), -1);
const canEdit = () => date === today() || isYesterday(); // chỉ nộp bằng chứng cho hôm nay và hôm qua


// ===== ĐẦU TRANG =====

function headHtml() {
  const { plan } = data;
  const daysLeft = diffDays(date, plan.exam.date);
  return `
    <div class="day-title">
      <h1>${longDate(date)}</h1>
      <div class="day-nav">
        ${arrowHtml('prev', 'Ngày trước', 'M14.5 5l-7 7 7 7', date <= plan.start)}
        ${arrowHtml('next', 'Ngày sau', 'M9.5 5l7 7-7 7', date >= plan.exam.date)}
      </div>
    </div>
    <p class="lede">
      ${day.phase ? `${esc(weekTitle(date, plan))}<br>` : ''}
      ${joinText(daysLeft > 0 && `Còn ${daysLeft} ngày tới ngày thi`, `Chuỗi ${streak(today(), state, data)} ngày`)}
    </p>
    ${state.settings.intention ? `<p class="promise">${esc(state.settings.intention)}</p>` : ''}
    ${date === today() ? '' : otherDayHtml()}`;
}

function arrowHtml(action, label, path, isDisabled) {
  return `
    <button class="icon" type="button" data-action="${action}" aria-label="${label}" title="${label}" ${isDisabled ? 'disabled' : ''}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>
    </button>`;
}

function otherDayHtml() {
  const text = isYesterday() ? 'Đang xem hôm qua, vẫn nộp bằng chứng được.' : 'Chỉ xem.';
  return `<p class="other-day">${text} <button class="text-button" type="button" data-action="today">Về hôm nay</button></p>`;
}


// ===== PHẦN GIỮA =====

function bodyHtml(openId) {
  const { plan } = data;
  switch (day.kind) {
    case 'before':
      return messageHtml(`Bắt đầu sau ${diffDays(date, plan.start)} ngày`, `Lộ trình bắt đầu ${longDate(plan.start)}.`);
    case 'rest':
      return messageHtml(date === today() ? 'Hôm nay nghỉ' : 'Ngày nghỉ', 'Muốn thì ôn thẻ 10 phút. Ngày nghỉ không làm đứt chuỗi.');
    case 'exam':
      return messageHtml('Ngày thi', `${day.mock.title}. ${day.mock.how}.`) + examHtml();
    case 'after':
      return messageHtml('Đã thi xong', `Chuỗi ngày dài nhất: ${state.bestStreak} ngày.`) + examHtml();
    default:
      return warningHtml() + modesHtml() + listHtml(openId);
  }
}

function messageHtml(title, text) {
  return `<div class="card now message"><h2>${esc(title)}</h2><p>${esc(text)}</p></div>`;
}

// Điểm thi thật, chưa có thì hiện nút để nhập
function examHtml() {
  if (date > today()) return '';
  return state.mocks.EXAM
    ? `<div class="card sheet">${resultHtml('EXAM')}</div>`
    : '<a class="button go start" href="#thi-thu">Nhập điểm thi thật</a>';
}

function warningHtml() {
  const missed = dayStatus(addDays(date, -1), state, data) === 'missed';
  return missed && date === today() && day.kind === 'study' && nextBlock()
    ? '<p class="notice">Hôm qua đã nghỉ. Hôm nay làm ít nhất chế độ Tối thiểu để không bỏ 2 ngày liền.</p>'
    : '';
}

function modesHtml() {
  const { plan } = data;
  if (day.forced) {
    const { name, start, end } = day.forced;
    const { label, minutes } = plan.modes[day.mode];
    return `<p class="lede">${esc(name)} (${shortDate(start)} – ${shortDate(end)}): chỉ cần chế độ ${label} ${minutes}'.</p>`;
  }
  if (day.kind !== 'study' || !canEdit()) return '';
  const choices = modeChoices(day, state, plan).map(({ id, label, minutes }) => `
    <label>
      <input type="radio" name="mode" value="${id}" ${id === day.mode ? 'checked' : ''}>
      ${esc(label)} <span class="mono">${minutes}'</span>
    </label>`);
  return `<div class="modes" role="radiogroup" aria-label="Chế độ">${choices.join('')}</div>`;
}

function listHtml(openId) {
  const next = nextBlock();
  const hasResult = !next && day.mock && state.mocks[day.mock.id]; // thi thử xong, đã có điểm
  const isFresh = date === today() && !openId && day.blocks.every(block => !block.done);
  return `
    ${isFresh ? '<button class="button go start" type="button" data-action="start">Bắt đầu</button>' : ''}
    ${next ? '' : '<p class="finished">Xong cả ngày.</p>'}
    ${hasResult ? `<div class="card sheet">${resultHtml(day.mock.id)}</div>` : ''}
    <ol class="tasks card">${day.blocks.map(block => blockHtml(block, block === next, block.id === openId)).join('')}</ol>`;
}


// ===== MỘT KHỐI =====

function blockHtml(block, isNext, isOpen) {
  const status = block.done ? 'done' : isNext ? 'next' : 'waiting';
  const isLate = !block.done && date < today() && !canEdit(); // ngày cũ, hết hạn nộp bằng chứng
  const task = isLate ? 'Chưa làm' : block.task;
  let body = block.done ? doneHtml(block) : todoHtml(block);
  if (isLate) body = '<p class="hint">Đã hết hạn nộp bằng chứng.</p>';
  return `
    <li class="task ${status}" data-track="${block.skill}">
      <details name="task" data-id="${block.id}" ${isOpen ? 'open' : ''}>
        <summary>
          <span class="name">${esc(block.label)}</span>
          <span class="mono">${block.minutes}'</span>
          ${task ? `<span class="what">${esc(task)}</span>` : ''}
        </summary>
        <div class="task-body">${body}</div>
      </details>
    </li>`;
}

// Khối chưa xong: link mở bài, cách làm, ô bằng chứng
function todoHtml(block) {
  // Thẻ ôn, lỗi làm lại hôm nay thì chỉ tính cho hôm nay. Review tuần thì Chủ nhật vẫn làm bù cho thứ Bảy được.
  const canOpenScreen = date === today() || (block.id === 'weekly' && isYesterday());
  const links = [
    block.url && openButtonHtml(block.url, 'button go'),
    block.kind === 'mock' && day.mock.extraUrl && linkHtml(day.mock.extraUrl, 'Mở đề Writing', 'button'),
    canOpenScreen && SCREEN_LINKS[block.proofType],
  ].filter(Boolean);
  return `
    ${block.next ? `<p>Sau đó: ${esc(block.next)}</p>` : ''}
    ${links.length > 0 ? `<p class="links-row">${links.join('')}</p>` : ''}
    ${[...block.notes, block.how].map(text => `<p class="hint">${esc(text)}</p>`).join('')}
    ${canEdit() ? proofHtml(block) : ''}`;
}

function proofHtml(block) {
  return `
    <form class="proof" data-id="${block.id}">
      ${proofOf(block).fields(block, dayOutput(date, state), data)}
      <p class="hint tell" role="status"></p>
      <button class="button finish">Xong</button>
    </form>
    ${block.kind === 'mock' ? '<p class="hint">Mới có điểm vài phần thì <a href="#thi-thu">ghi trước ở màn Thi thử</a>.</p>' : ''}
    ${block.units.length > 0 ? skipHtml(block) : ''}`;
}

function skipHtml(block) {
  return `
    <details class="skip">
      <summary>Bỏ qua unit này</summary>
      <p class="hint">Dùng khi đã biết rồi, hoặc Bài chấm hết lượt. Web sẽ chuyển sang unit sau.</p>
      <button class="button" type="button" data-action="skip" data-id="${block.id}">Bỏ qua Unit ${block.units[0].n}</button>
    </details>`;
}

// Khối đã xong: hiện lại bằng chứng
function doneHtml(block) {
  const { proof, at } = state.days[date].blocks[block.id];
  const proofText = proofOf(block).show(proof);
  return `
    ${block.next ? `<p>${esc(block.next)}</p>` : ''}
    ${proofText ? `<p>${esc(proofText)}</p>` : ''}
    <p class="hint">Nộp lúc ${at.slice(11)}.</p>
    ${canEdit() ? `<button class="text-button" type="button" data-action="undo" data-id="${block.id}">Bỏ đánh dấu xong</button>` : ''}`;
}


// ===== CUỐI TRANG =====

function footHtml() {
  const hasOutput = ['study', 'mock', 'rest'].includes(day.kind) && date <= today();
  if (!hasOutput) return '';

  const { units, essays, mocks, cards, errors } = dayOutput(date, state);
  const output = joinText(
    units > 0 && `${units} unit`,
    cards.reviewed > 0 && `${cards.reviewed} thẻ`,
    cards.added > 0 && `${cards.added} thẻ mới`,
    errors.added > 0 && `${errors.added} lỗi mới`,
    essays > 0 && `${essays} bài viết`,
    mocks > 0 && `${mocks} bài thi thử`,
  );
  const dayName = date === today() ? 'hôm nay' : isYesterday() ? 'hôm qua' : `ngày ${shortDate(date)}`;
  return `
    <div class="day-foot">
      <p>Đầu ra ${dayName}: <b>${output || 'chưa có'}</b></p>
      ${canEdit() ? '<button class="button" type="button" data-action="error">Ghi lỗi nhanh</button>' : ''}
    </div>
    ${canEdit() ? skippedOn(date, state).map(skippedHtml).join('') : ''}`;
}

function skippedHtml({ course, n }) {
  const unit = findUnit(course, n, data.courses);
  return `
    <p class="hint">Đã bỏ qua ${esc(unit.course.name)} · Unit ${n}.
      <button class="text-button" type="button" data-action="unskip" data-course="${course}" data-n="${n}">Lấy lại</button>
    </p>`;
}


// ===== BẤM NÚT =====

// Nút nào có data-action="start" thì chạy dòng start ở đây, và tương tự với các nút khác
const actions = {
  prev: () => goTo(addDays(date, -1)),
  next: () => goTo(addDays(date, 1)),
  today: () => goTo(today()),
  start: () => {
    draw('next');
    showOpenBlock();
  },
  error: () => openErrorForm(blockById('skill')?.skill, fields => {
    addError(state, date, fields);
    update();
  }),
  undo: ({ id }) => {
    undoBlock(state, date, id);
    update(id);
  },
  skip: ({ id }) => {
    const { course, n } = blockById(id).units[0];
    box.querySelector(`form[data-id="${id}"]`).reset(); // ô đã chọn là của unit cũ
    skipUnit(state, date, course.id, n);
    update(id);
  },
  unskip: ({ course, n }) => {
    unskipUnit(state, course, n);
    update();
  },
};

function onClick(event) {
  const button = event.target.closest('[data-action]');
  if (button) actions[button.dataset.action](button.dataset);
}

function onInput(event) {
  const field = event.target;
  if (field.name === 'mode') {
    setMode(state, date, field.value);
    update();
    box.querySelector('[name="mode"]:checked').focus();
  } else if (field.form) {
    checkForm(field.form);
  }
}


// ===== NỘP BẰNG CHỨNG =====

function readProof(form, block) {
  return proofOf(block).read(new FormData(form), block, dayOutput(date, state), data);
}

// Nút Xong chỉ bật khi bằng chứng hợp lệ
function checkForm(form) {
  const block = blockById(form.dataset.id);
  const { isOk, tell } = proofOf(block);
  const proof = readProof(form, block);
  form.querySelector('.finish').disabled = !isOk(proof, block);
  form.querySelector('.tell').textContent = tell ? tell(proof) : '';
}

// Điền lại chữ đang gõ dở sau khi vẽ lại màn
function fillForm(form, values) {
  for (const field of form?.elements ?? []) {
    const value = values.get(field.name);
    if (field.type === 'radio' || field.type === 'checkbox') field.checked = field.value === value;
    else if (value !== null) field.value = value;
  }
}

function onSubmit(event) {
  event.preventDefault();
  const form = event.target;
  const block = blockById(form.dataset.id);
  const proof = readProof(form, block);
  if (block.done || !proofOf(block).isOk(proof, block)) return;

  finishBlock(state, date, block, proof, nowText());
  saveState(state);
  collapse(form.closest('.task-body'), () => {
    update('next');
    showOpenBlock();
  });
}

// Khối vừa xong thu gọn trong 200 ms, rồi mới làm việc tiếp theo
function collapse(element, then) {
  const isCalm = matchMedia('(prefers-reduced-motion: reduce)').matches; // máy đặt chế độ giảm chuyển động
  if (!isCalm) element.animate([{ height: `${element.offsetHeight}px` }, { height: 0, paddingBottom: 0, opacity: 0 }], 200);
  setTimeout(then, isCalm ? 0 : 200);
}

// Cuộn vừa đủ để thấy khối đang mở
function showOpenBlock() {
  const details = box.querySelector('.task > details[open]');
  details?.scrollIntoView({ block: 'nearest' });
  details?.querySelector('summary').focus({ preventScroll: true });
}
