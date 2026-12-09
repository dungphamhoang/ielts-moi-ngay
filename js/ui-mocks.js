// Màn Thi thử: lịch thi, nhập điểm, so với đường mục tiêu. Luật tính điểm nằm ở js/score.js.

import { today, nowText, addDays, diffDays, longDate, shortDate } from './dates.js';
import { SKILLS, scoredSkills, totalText, allMocks, judge, verdict } from './score.js';
import { buildDay } from './plan.js';
import { finishBlock, undoBlock, saveScores, addMock, deleteMock, updateBestStreak } from './progress.js';
import { proofOf } from './proofs.js';
import { saveState } from './store.js';
import { esc, linkHtml, openButtonHtml, joinText } from './html.js';

const SOON = 3; // hiện sẵn chừng này lần thi sắp tới, các lần sau nữa thì bấm mới hiện

const scoreForm = proofOf({ proofType: 'mockScores' }); // các ô điểm, dùng chung với khối Thi thử ở màn Hôm nay

let box, state, data; // khung trên trang, tiến độ, dữ liệu: app.js đưa vào lúc khởi động


// ===== MỞ MÀN, VẼ LẠI =====

export function startMocks(theBox, theState, theData) {
  [box, state, data] = [theBox, theState, theData];
  box.addEventListener('click', onClick);
  box.addEventListener('input', onInput);
  box.addEventListener('submit', onSubmit);
}

export function showMocks() {
  // Mở sẵn lần thi đang chờ điểm: thi hôm nay, hôm qua, hoặc thi thật
  const waiting = allMocks(state, data.plan).find(mock => (
    isMissing(mock) && mock.date <= today() && (isRecent(mock) || mock.id === 'EXAM')
  ));
  draw(waiting?.id);
}

// openId là mã của lần thi được mở sẵn
function draw(openId) {
  const mocks = allMocks(state, data.plan);
  const isPast = ({ date, scores }) => scores || date < today();
  const coming = mocks.filter(mock => !isPast(mock));
  const past = mocks.filter(isPast).reverse(); // lần gần nhất lên đầu
  const rows = list => list.map(mock => rowHtml(mock, mock.id === openId)).join('');

  box.innerHTML = nextHtml(coming[0])
    + sectionHtml('Sắp tới', rows(coming.slice(0, SOON)), moreHtml(coming.length - SOON, rows(coming.slice(SOON))))
    + sectionHtml('Đã qua', rows(past))
    + addHtml();
}

const findMock = id => allMocks(state, data.plan).find(mock => mock.id === id);
const isRecent = mock => mock.date >= addDays(today(), -1); // từ hôm qua trở đi
const isMissing = mock => !mock.isExtra && !scoreForm.isOk(mock.scores ?? {}, { mock }); // chưa đủ điểm các phần
const skillName = skill => data.courses.tracks[skill].name;


// ===== DANH SÁCH =====

// "Lần tới: Chủ nhật 13/12, còn 4 ngày."
function nextHtml(mock) {
  if (!mock) return '';
  const days = diffDays(today(), mock.date);
  return `<p class="lede">${days > 0 ? `Lần tới: ${longDate(mock.date)}, còn ${days} ngày.` : `Hôm nay: ${esc(mock.title)}.`}</p>`;
}

function sectionHtml(title, rows, more = '') {
  if (!rows) return '';
  return `
    <section class="block">
      <div class="block-head"><h2>${title}</h2></div>
      <ul class="card rows">${rows}</ul>
      ${more}
    </section>`;
}

function moreHtml(count, rows) {
  return count > 0 ? `<details class="card"><summary>${count} lần sau đó</summary><ul class="rows">${rows}</ul></details>` : '';
}

function rowHtml(mock, isOpen) {
  return `
    <li>
      <details name="mock" data-id="${mock.id}" ${isOpen ? 'open' : ''}>
        <summary>
          <span class="name">${esc(mock.title)}</span>
          <span class="mono">${shortDate(mock.date)}</span>
          <span class="what">${esc(mock.scores ? doneText(mock) : waitingText(mock))}</span>
        </summary>
        <div class="sheet">
          ${mock.scores ? doneHtml(mock) : waitingHtml(mock)}
          ${mock.isExtra ? deleteHtml(mock) : ''}
        </div>
      </details>
    </li>`;
}


// ===== LẦN THI CHƯA CÓ ĐIỂM =====

// "Chẩn đoán · đủ 4 kỹ năng · mục tiêu 5.0"
function waitingText({ id, date, isExtra, role, parts, targetOverall }) {
  let status = '';
  if (date === today()) status = 'Hôm nay';
  if (date < today()) status = isExtra || id === 'EXAM' ? 'Chưa có điểm' : 'Bỏ lỡ';
  return joinText(
    status,
    role,
    parts.length === 4 ? 'đủ 4 kỹ năng' : parts.map(skillName).join(', '),
    targetOverall && `mục tiêu ${targetOverall.toFixed(1)}`,
  );
}

function waitingHtml(mock) {
  const { date, url, extraUrl, how } = mock;
  return `
    ${url ? `<p class="links-row">${openButtonHtml(url, 'button go')} ${extraUrl ? linkHtml(extraUrl, 'Mở đề Writing', 'button') : ''}</p>` : ''}
    <p class="hint">${esc(how)}</p>
    ${date <= today() ? formHtml(mock) : ''}`;
}

function formHtml(mock) {
  return `
    <form class="proof" data-id="${mock.id}">
      ${scoreForm.fields({ mock, scores: mock.scores }, null, data)}
      <p class="hint tell" role="status"></p>
      <button class="button finish">Lưu điểm</button>
    </form>`;
}


// ===== LẦN THI ĐÃ CÓ ĐIỂM =====

// "Chẩn đoán · Overall 5.0 · Đúng tiến độ"
function doneText(mock) {
  const { behind } = judge(mock, allMocks(state, data.plan), data);
  return joinText(mock.role, totalText(mock.scores), verdict(mock, behind));
}

function doneHtml(mock) {
  return `
    ${resultHtml(mock.id)}
    <details class="skip" ${isMissing(mock) ? 'open' : ''}>
      <summary>${isMissing(mock) ? 'Nhập nốt điểm' : 'Sửa điểm'}</summary>
      ${formHtml(mock)}
    </details>`;
}

// Kết quả một lần thi. Màn Hôm nay cũng dùng.
export function resultHtml(id) {
  const mocks = allMocks(state, data.plan);
  const mock = mocks.find(other => other.id === id);
  const { date, scores, url } = mock;
  const { target, behind, rules } = judge(mock, mocks, data);

  const cells = scoredSkills(scores).map(skill => `
    <li>
      <b>${scores[skill].toFixed(1)}</b>${skillName(skill)}
      ${scores.raw?.[skill] ? `<br>${esc(scores.raw[skill])}<br>ước lượng` : ''}
    </li>`);
  const todo = `
    ${rules.map(ruleHtml).join('')}
    <p class="links-row"><a class="button go" href="#so-loi">Ghi 10 lỗi</a> ${url ? openButtonHtml(url, 'button') : ''}</p>`;
  return `
    <p class="result">${totalText(scores)}</p>
    <p>${verdict(mock, behind)}, tới ${shortDate(date)} cần ${target.toFixed(1)}.</p>
    <ul class="boxes card">${cells.join('')}</ul>
    ${id === 'EXAM' ? '' : todo}`;
}

// Một luật điều chỉnh trong plan.json. Màn Tuần cũng dùng.
export function ruleHtml({ when, then, extra = '' }) {
  return `<p class="notice"><b>${esc(when)}</b><br>${esc(then)}<br>${esc(extra)}</p>`;
}


// ===== THI THỬ NGOÀI LỊCH =====

function addHtml() {
  return `
    <section class="block">
      <details class="card">
        <summary>Thêm thi thử ngoài lịch</summary>
        <form class="sheet">
          <label class="field">Tên đề <input name="title" autocomplete="off" required></label>
          <label class="field">Ngày thi <input name="date" type="date" value="${today()}" max="${today()}" required></label>
          ${scoreForm.fields({ mock: { parts: SKILLS } }, null, data)}
          <p class="hint tell" role="status"></p>
          <button class="button finish">Thêm</button>
        </form>
      </details>
    </section>`;
}

function deleteHtml({ id }) {
  return `
    <details class="skip">
      <summary>Xoá lần thi này</summary>
      <button class="button" type="button" data-action="delete" data-id="${id}">Xoá hẳn</button>
    </details>`;
}


// ===== NHẬP ĐIỂM =====

// Form thêm thi ngoài lịch thì chưa có lần thi nào, coi như thi đủ 4 kỹ năng
function readForm(form) {
  const { parts } = findMock(form.dataset.id) ?? { parts: SKILLS };
  return scoreForm.read(new FormData(form), { mock: { parts } }, null, data);
}

// Gõ tới đâu tính điểm tới đó
function onInput(event) {
  const { form } = event.target;
  form.querySelector('.tell').textContent = scoreForm.tell(readForm(form));
}

function onSubmit(event) {
  event.preventDefault();
  const form = event.target;
  for (const field of form.elements) field.value = field.value.trim(); // ô chỉ gõ dấu cách thì coi như để trống
  if (!form.reportValidity()) return; // còn ô trống hoặc viết sai thì trình duyệt nhắc

  const { title, date } = form.elements;
  const mock = findMock(form.dataset.id) ?? addMock(state, title.value, date.value);
  save(mock, readForm(form));
  draw(mock.id);
  showRow(mock.id);
}

// Vừa thi hôm nay hay hôm qua thì khối Thi thử ở màn Hôm nay đổi theo: đủ điểm là xong, thiếu điểm là chưa xong
function save(mock, scores) {
  saveScores(state, mock, scores);
  const block = buildDay(mock.date, state, data).blocks.find(block => block.mock?.id === mock.id);
  if (block && isRecent(mock)) {
    if (scoreForm.isOk(scores, block)) finishBlock(state, mock.date, block, scores, nowText());
    else if (block.done) undoBlock(state, mock.date, block.id);
  }
  updateBestStreak(today(), state, data);
  saveState(state);
}

// Cuộn tới lần thi vừa lưu
function showRow(id) {
  const details = box.querySelector(`details[data-id="${id}"]`);
  details.scrollIntoView();
  details.querySelector('summary').focus({ preventScroll: true });
}

// Trang này chỉ có một loại nút: xoá lần thi ngoài lịch
function onClick(event) {
  const button = event.target.closest('[data-action="delete"]');
  if (!button) return;
  deleteMock(state, button.dataset.id);
  saveState(state);
  draw();
}
