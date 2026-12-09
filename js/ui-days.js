// Các ô ngày, tô theo trạng thái: lưới chuỗi ngày ở màn Lộ trình và bảy ô của một tuần ở màn Tuần.

import { today, addDays, mondayOf, weekDates, longDate } from './dates.js';
import { dayKind } from './plan.js';
import { cellStatus, streak } from './progress.js';

const WEEKDAYS = ['Hai', 'Ba', 'Tư', 'Năm', 'Sáu', 'Bảy', 'CN'];
const STATUS_NAMES = { done: 'Xong', partial: 'Một phần', missed: 'Bỏ', rest: 'Nghỉ' };


// ===== MỘT Ô =====

function cellOf(date, state, data) {
  const kind = dayKind(date, data.plan);
  const status = cellStatus(date, today(), state, data);
  let name = STATUS_NAMES[status] ?? ''; // ngày chưa tới thì không có tên
  if (kind === 'mock' && status === 'soon') name = 'Thi thử';
  if (kind === 'exam') name = 'Thi thật';
  return { date, status, name, isMock: kind === 'mock' || kind === 'exam' };
}

// Ngày thi thử là ô tròn
function cellHtml({ date, status, name, isMock }) {
  const title = name ? `${longDate(date)}: ${name.toLowerCase()}` : longDate(date);
  return `<i class="cell ${isMock ? 'mock' : ''} ${date === today() ? 'is-today' : ''}" data-status="${status}" title="${title}"></i>`;
}


// ===== BẢY Ô CỦA MỘT TUẦN =====

export function weekCellsHtml(monday, state, data) {
  const items = weekDates(monday).map((date, i) => {
    const cell = cellOf(date, state, data);
    return `<li>${WEEKDAYS[i]}${cellHtml(cell)}${cell.name}</li>`;
  });
  return `<ol class="week-cells">${items.join('')}</ol>`;
}


// ===== LƯỚI CHUỖI NGÀY =====
// Mỗi cột một tuần, mỗi hàng một thứ. Điện thoại hẹp nên lưới chia hai nửa, nửa sau nằm dưới nửa đầu.

export function gridHtml(state, data) {
  const { start, exam } = data.plan;
  const weeks = []; // mỗi tuần là bảy ô
  for (let monday = mondayOf(start); monday <= exam.date; monday = addDays(monday, 7)) {
    weeks.push(weekDates(monday).map(date => cellOf(date, state, data)));
  }
  const half = Math.ceil(weeks.length / 2);
  return `
    <section class="block">
      <div class="block-head">
        <h2>Chuỗi ngày</h2>
        <span class="mono">${streak(today(), state, data)} ngày, dài nhất ${state.bestStreak}</span>
      </div>
      <div class="card grid-card">
        <div class="grid" aria-hidden="true">${halfHtml(weeks.slice(0, half))}${halfHtml(weeks.slice(half))}</div>
        ${legendHtml(weeks.flat())}
      </div>
    </section>`;
}

function halfHtml(weeks) {
  const names = WEEKDAYS.map((name, i) => `<span>${i % 2 === 0 ? name : ''}</span>`); // đủ chỗ ghi Hai, Tư, Sáu, CN
  return `
    <ol>
      <li class="names"><b></b>${names.join('')}</li>
      ${weeks.map(columnHtml).join('')}
    </ol>`;
}

// Một cột. Cột đầu và cột nào có ngày 1 thì ghi tên tháng ở trên.
function columnHtml(cells, i) {
  const labelled = cells.find(({ date }) => date.endsWith('-01')) ?? (i === 0 ? cells.at(-1) : null);
  const month = labelled ? `T${Number(labelled.date.slice(5, 7))}` : ''; // "2026-12-13" thành "T12"
  return `<li><b>${month}</b>${cells.map(cellHtml).join('')}</li>`;
}

function legendHtml(cells) {
  const count = status => cells.filter(cell => cell.status === status).length;
  return `
    <ul class="legend">
      <li><i class="cell" data-status="done"></i>Xong ${count('done')}</li>
      <li><i class="cell" data-status="partial"></i>Một phần ${count('partial')}</li>
      <li><i class="cell" data-status="missed"></i>Bỏ ${count('missed')}</li>
      <li><i class="cell" data-status="rest"></i>Nghỉ</li>
      <li><i class="cell mock" data-status="soon"></i>Thi thử</li>
      <li><i class="cell is-today" data-status="soon"></i>Hôm nay</li>
    </ul>`;
}
