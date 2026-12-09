// Biểu đồ band ở đầu màn Lộ trình: đường mục tiêu, điểm các lần thi thử, vạch hôm nay. Vẽ bằng SVG.
//
// Vị trí trong hình tính bằng phần trăm, nên hình tự giãn theo bề ngang màn hình:
//   x(ngày)  0 là mép trái, ngày bắt đầu     100 là mép phải, ngày thi (xem axisEnd)
//   y(band)  0 là mép trên, band cao nhất    100 là mép dưới, band thấp nhất

import { today, diffDays, longDate, shortDate } from './dates.js';
import { SKILLS, scoredSkills, overall, totalText, allMocks, judge, verdict } from './score.js';
import { esc, joinText } from './html.js';

// Hình của overall và của từng kỹ năng. Mỗi kỹ năng một hình, vì chỉ nhìn màu thì dễ lẫn.
// Toạ độ 0 0 là giữa hình.
const SHAPES = {
  all: '<circle r="6"/>',
  L: '<circle r="4"/>',
  R: '<path d="M-4 -4 H4 V4 H-4 Z"/>',     // vuông
  W: '<path d="M0 -5 L5 0 L0 5 L-5 0 Z"/>', // thoi
  S: '<path d="M0 -5 L5 4 H-5 Z"/>',        // tam giác
};

let x, y; // hai hàm nói ở trên, đặt lại mỗi lần vẽ

// pickedId là lần thi đang chọn để xem điểm. Chưa chọn thì lấy lần gần nhất.
export function chartHtml(state, data, pickedId) {
  const mocks = drawnMocks(state, data.plan);
  const picked = mocks.find(({ id }) => id === pickedId) ?? mocks.at(-1);
  return `
    <section class="block">
      <div class="block-head"><h2>Band so với mục tiêu</h2></div>
      <div class="card chart">
        ${drawingHtml(mocks, picked, data.plan)}
        ${legendHtml(data.courses)}
        ${picked ? pickedHtml(picked, mocks, data) : emptyHtml(data.plan)}
      </div>
    </section>`;
}

// Các lần thi có trên biểu đồ: đã có điểm, ngày thi nằm trong lộ trình
function drawnMocks(state, plan) {
  return allMocks(state, plan).filter(({ date, scores }) => scores && plan.start <= date && date <= axisEnd(plan));
}

// Mép phải của trục ngày: ngày thi, hoặc ngày cuối GĐ4 nếu ngày thi dời sớm hơn (Cài đặt)
function axisEnd({ exam, phases }) {
  const phasesEnd = phases.at(-1).end;
  return exam.date > phasesEnd ? exam.date : phasesEnd;
}

// Mã của lần thi gần chỗ bấm nhất. percent là chỗ bấm cách mép trái của hình mấy phần trăm.
export function mockNear(percent, state, plan) {
  const distance = ({ date }) => Math.abs(x(date) - percent);
  return drawnMocks(state, plan).sort((a, b) => distance(a) - distance(b))[0]?.id;
}


// ===== HÌNH VẼ =====
// Thứ vẽ sau nằm đè lên thứ vẽ trước.

function drawingHtml(mocks, picked, { start, exam, phases, targets }) {
  const bands = mocks.flatMap(({ scores }) => scoredSkills(scores).map(skill => scores[skill]));
  const lowest = Math.floor(Math.min(4, ...bands)); // trục dọc từ band 4 tới band 8, có điểm nằm ngoài thì nới ra
  const highest = Math.ceil(Math.max(8, ...bands));
  const end = axisEnd({ exam, phases });
  x = date => 100 * diffDays(start, date) / diffDays(start, end);
  y = band => 100 * (highest - band) / (highest - lowest);

  const rulers = [];
  for (let band = lowest; band <= highest; band++) rulers.push(rulerHtml(band));
  const targetPoints = targets.line.map(point => ({ date: point.date, band: point.overall }));
  const overallPoints = mocks.filter(hasOverall).map(({ date, scores }) => ({ date, band: overall(scores) }));

  return `
    <svg class="drawing" role="img" aria-label="Biểu đồ band các lần thi thử so với đường mục tiêu">
      ${phases.map(phaseHtml).join('')}
      ${rulers.join('')}
      ${picked ? dayLineHtml('picked', picked.date) : ''}
      ${start <= today() && today() <= end ? nowHtml() : ''}
      ${lineHtml('target', targetPoints)}
      ${lineHtml('overall', overallPoints)}
      ${mocks.map(skillsHtml).join('')}
      ${overallPoints.map(({ date, band }) => shapeHtml('all', date, band)).join('')}
    </svg>`;
}

// Nền và tên của một giai đoạn. Tuần 0 chỉ có 5 ngày nên không vẽ.
function phaseHtml({ id, name, start, end }) {
  if (id === 0) return '';
  const width = x(end) - x(start);
  return `
    ${id % 2 === 1 ? `<rect x="${x(start)}%" width="${width}%" height="100%"/>` : ''}
    <text x="${x(start) + width / 2}%" y="0" dy="16">${esc(name.split(' · ')[0])}</text>
    <text x="${x(end)}%" y="100%" dy="20">${shortDate(end)}</text>`;
}

// Đường kẻ ngang của một band, số band ở bên trái
function rulerHtml(band) {
  return `
    <line x1="0" x2="100%" y1="${y(band)}%" y2="${y(band)}%"/>
    <text class="left" x="0" dx="-16" y="${y(band)}%" dy=".35em">${band.toFixed(1)}</text>`;
}

// Vạch dọc ở một ngày
function dayLineHtml(className, date) {
  return `<line class="${className}" x1="${x(date)}%" x2="${x(date)}%" y1="0" y2="100%"/>`;
}

function nowHtml() {
  return `${dayLineHtml('now-line', today())}<text x="${x(today())}%" y="0" dy="-12">Hôm nay</text>`;
}

// Nối các điểm thành một đường, từng đoạn một
function lineHtml(className, points) {
  return points.slice(1).map((to, i) => {
    const from = points[i];
    return `<line class="${className}" x1="${x(from.date)}%" y1="${y(from.band)}%" x2="${x(to.date)}%" y2="${y(to.band)}%"/>`;
  }).join('');
}

// Thiếu kỹ năng thì chưa có overall
function hasOverall({ scores }) {
  return scoredSkills(scores).length === 4;
}

// Điểm từng kỹ năng của một lần thi. Các kỹ năng bằng điểm nhau thì đứng cạnh nhau, cách 10px, để không che nhau.
function skillsHtml(mock) {
  const { date, scores } = mock;
  const skills = scoredSkills(scores);
  return skills.map(skill => {
    const row = skills.filter(other => scores[other] === scores[skill]);
    const place = row.indexOf(skill);
    const isBesideOverall = hasOverall(mock) && overall(scores) === scores[skill]; // overall cũng ở đó thì nhường chỗ giữa
    const dx = isBesideOverall ? [-10, 10, -20, 20][place] : 10 * (place - (row.length - 1) / 2);
    return shapeHtml(skill, date, scores[skill], dx);
  }).join('');
}

// dx là số px lệch sang phải, âm là sang trái
function shapeHtml(id, date, band, dx = 0) {
  return `<svg x="${x(date)}%" y="${y(band)}%"><g class="shape" data-track="${id}" transform="translate(${dx})">${SHAPES[id]}</g></svg>`;
}


// ===== CHỮ BÊN DƯỚI =====

function legendHtml({ tracks }) {
  const shapes = ['all', ...SKILLS].map(id => `
    <li><svg class="shape" data-track="${id}" viewBox="-7 -7 14 14">${SHAPES[id]}</svg>${id === 'all' ? 'Overall' : tracks[id].name}</li>`);
  return `
    <ul class="legend">
      <li><svg viewBox="0 -7 24 14"><line class="target" x2="24"/></svg>Mục tiêu</li>
      ${shapes.join('')}
    </ul>`;
}

// Điểm của lần thi đang chọn
function pickedHtml(mock, mocks, data) {
  const { date, title, scores } = mock;
  const { behind } = judge(mock, mocks, data);
  const bands = scoredSkills(scores).map(skill => `${data.courses.tracks[skill].name} ${scores[skill].toFixed(1)}`);
  return `
    <p class="hint">
      <b>${shortDate(date)} · ${esc(title)}</b><br>
      ${joinText(totalText(scores), verdict(mock, behind))}<br>
      ${bands.join(', ')}
    </p>
    ${mocks.length > 1 ? '<p class="hint">Bấm vào biểu đồ để xem lần thi khác.</p>' : ''}`;
}

function emptyHtml({ mocks }) {
  const next = mocks.find(({ date }) => date >= today());
  return `<p class="hint">Chưa có điểm thi thử nào.${next ? ` Lần tới: ${longDate(next.date)}.` : ''}</p>`;
}
