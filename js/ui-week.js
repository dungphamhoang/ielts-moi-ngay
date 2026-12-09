// Màn Tuần: đầu ra của tuần này, 3 câu review, các tuần trước.

import { today, nowText, addDays, mondayOf, shortDate } from './dates.js';
import { buildDay, weekTitle } from './plan.js';
import { weekOutput, isBrokenWeek, saveAnswers, dayOutput, finishBlock, undoBlock, updateBestStreak } from './progress.js';
import { saveState } from './store.js';
import { weekCellsHtml } from './ui-days.js';
import { ruleHtml } from './ui-mocks.js';
import { esc, joinText } from './html.js';

// Các ô đếm của một tuần. Tên bên trái là tên con số trong weekOutput (js/progress.js).
const COUNTS = {
  units: 'unit xong', reviewed: 'thẻ ôn', newCards: 'thẻ mới',
  newErrors: 'lỗi mới', closedErrors: 'lỗi đóng', essays: 'bài viết',
};

let box, state, data; // khung trên trang, tiến độ, dữ liệu: app.js đưa vào lúc khởi động
let monday;           // thứ Hai của tuần này


// ===== MỞ MÀN =====

export function startWeek(theBox, theState, theData) {
  [box, state, data] = [theBox, theState, theData];
  box.addEventListener('input', onInput);
}

export function showWeek() {
  const { start, exam } = data.plan;
  let date = today();
  if (date < start) date = start;         // chưa tới ngày bắt đầu thì hiện tuần đầu
  if (date > exam.date) date = exam.date; // thi xong rồi thì hiện tuần cuối
  monday = mondayOf(date);

  box.innerHTML = thisWeekHtml() + reviewHtml() + pastHtml();
  drawCount();
}

// Ngày đầu của một tuần. Tuần 0 thì là ngày bắt đầu lộ trình, vì thứ Hai của tuần đó chưa học.
const firstDay = week => (week < data.plan.start ? data.plan.start : week);
const titleOf = week => esc(weekTitle(firstDay(week), data.plan));
const datesOf = week => `${shortDate(firstDay(week))} – ${shortDate(addDays(week, 6))}`; // "14/12 – 20/12"


// ===== TUẦN NÀY =====

function thisWeekHtml() {
  return `
    <p class="lede">${titleOf(monday)}<br>${datesOf(monday)}</p>
    <div class="card sheet week">${outputHtml(monday)}${brokenHtml()}</div>`;
}

// Luật "Đứt chuỗi" trong plan.json dặn việc cho tuần kế tiếp, nên hiện ở tuần bị đứt và cả tuần ngay sau đó
function brokenHtml() {
  const rule = data.plan.adjustRules.find(({ when }) => when.startsWith('Đứt chuỗi'));
  const isBroken = week => isBrokenWeek(week, today(), state, data);
  if (rule && isBroken(monday)) return ruleHtml(rule);
  if (rule && isBroken(addDays(monday, -7))) return ruleHtml({ ...rule, when: `Tuần trước: ${rule.when}` });
  return '';
}

// Đầu ra của một tuần
function outputHtml(week) {
  const output = weekOutput(week, state, data);
  const counts = Object.entries(COUNTS).map(([id, name]) => `<li><b>${output[id]}</b>${name}</li>`);
  return `
    <p class="result">${output.doneDays}/${output.allDays} ngày xong</p>
    ${weekCellsHtml(week, state, data)}
    <ul class="boxes card">${counts.join('')}</ul>
    ${output.practice.length > 0 ? `<ul class="card">${output.practice.map(practiceHtml).join('')}</ul>` : ''}`;
}

// Bài luyện của một kỹ năng đúng được mấy phần trăm
function practiceHtml({ skill, right, total }) {
  const percent = Math.round(100 * right / total);
  return `
    <li class="count" data-track="${skill}">
      <span>Bài luyện ${data.courses.tracks[skill].name}</span>
      <span class="mono">${percent}%</span>
      <span class="bar"><i style="width: ${percent}%"></i></span>
    </li>`;
}


// ===== REVIEW TUẦN =====

function reviewHtml() {
  const answers = state.weeks[monday]?.answers ?? [];
  const fields = data.plan.weeklyQuestions.map((question, i) => `
    <label class="field">${esc(question)} <textarea name="answer" rows="2">${esc(answers[i] ?? '')}</textarea></label>`);
  return `
    <section class="block">
      <div class="block-head"><h2>Review tuần</h2><span class="mono" id="week-count"></span></div>
      <form class="card sheet">
        ${fields.join('')}
        <p class="hint">Gõ tới đâu lưu tới đó.</p>
        <a class="button go" href="#hom-nay" id="week-back">Về Hôm nay</a>
      </form>
    </section>`;
}

// "2/3 câu". Đủ 3 câu thì hiện nút Về Hôm nay.
function drawCount() {
  const { answered } = dayOutput(monday, state);
  const total = data.plan.weeklyQuestions.length;
  box.querySelector('#week-count').textContent = `${answered}/${total} câu`;
  box.querySelector('#week-back').hidden = answered < total;
}

// Gõ tới đâu lưu tới đó
function onInput(event) {
  const answers = new FormData(event.target.form).getAll('answer').map(text => text.trim());
  saveAnswers(state, monday, answers, nowText());
  updateBlock(answers);
  saveState(state);
  drawCount();
}

// Khối Review tuần của thứ Bảy: đủ 3 câu là xong, thiếu câu là chưa xong.
// Như mọi bằng chứng, chỉ nộp được trong ngày hoặc hôm sau, tức là thứ Bảy và Chủ nhật.
function updateBlock(answers) {
  const saturday = addDays(monday, 5);
  const isOpen = saturday === today() || saturday === addDays(today(), -1);
  const block = buildDay(saturday, state, data).blocks.find(({ id }) => id === 'weekly');
  const isFull = answers.every(Boolean);
  if (!isOpen || !block || block.done === isFull) return;

  if (isFull) finishBlock(state, saturday, block, { answered: answers.length }, nowText());
  else undoBlock(state, saturday, block.id);
  updateBestStreak(today(), state, data);
}


// ===== CÁC TUẦN TRƯỚC =====

function pastHtml() {
  const rows = [];
  for (let week = addDays(monday, -7); week >= mondayOf(data.plan.start); week = addDays(week, -7)) {
    rows.push(rowHtml(week));
  }
  if (rows.length === 0) return '';
  return `
    <section class="block">
      <div class="block-head"><h2>Các tuần trước</h2></div>
      <ul class="card rows">${rows.join('')}</ul>
    </section>`;
}

function rowHtml(week) {
  const { doneDays, allDays, units, reviewed } = weekOutput(week, state, data);
  return `
    <li>
      <details name="week">
        <summary>
          <span class="name">${titleOf(week)}</span>
          <span class="mono">${datesOf(week)}</span>
          <span class="what">${joinText(`${doneDays}/${allDays} ngày xong`, units > 0 && `${units} unit`, reviewed > 0 && `${reviewed} thẻ ôn`)}</span>
        </summary>
        <div class="sheet week">${outputHtml(week)}${answersHtml(week)}</div>
      </details>
    </li>`;
}

// Các câu đã trả lời của một tuần trước, chỉ để đọc lại
function answersHtml(week) {
  const answers = state.weeks[week]?.answers ?? [];
  return data.plan.weeklyQuestions
    .map((question, i) => (answers[i] ? `<div><p class="hint">${esc(question)}</p><p class="answer">${esc(answers[i])}</p></div>` : ''))
    .join('');
}
