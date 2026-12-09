// Màn Lộ trình: biểu đồ band, giai đoạn, tiến độ các khoá, lưới chuỗi ngày, kho tài liệu.
// Biểu đồ nằm ở js/ui-chart.js, lưới chuỗi ngày nằm ở js/ui-days.js.

import { today, diffDays, shortDate } from './dates.js';
import { findPhase, countDone } from './plan.js';
import { chartHtml, mockNear } from './ui-chart.js';
import { gridHtml } from './ui-days.js';
import { esc, linkHtml, joinText } from './html.js';

let box, state, data; // khung trên trang, tiến độ, dữ liệu: app.js đưa vào lúc khởi động
let pickedId;         // lần thi đang chọn trên biểu đồ

export function startRoadmap(theBox, theState, theData) {
  [box, state, data] = [theBox, theState, theData];
  box.addEventListener('click', onPick);
  box.addEventListener('mousemove', onPick);
}

export function showRoadmap() {
  const { courses, plan, resources } = data;
  pickedId = null;
  box.innerHTML = `
    <div id="chart">${chartHtml(state, data, pickedId)}</div>
    ${phasesHtml(plan, today())}
    ${coursesHtml(courses, plan, state)}
    ${gridHtml(state, data)}
    ${resourcesHtml(resources)}`;
}

// Bấm hoặc rê chuột trên biểu đồ thì hiện điểm của lần thi gần chỗ đó nhất
function onPick(event) {
  const drawing = event.target.closest('.drawing');
  if (!drawing) return;
  const { left, width } = drawing.getBoundingClientRect();
  const id = mockNear(100 * (event.clientX - left) / width, state, data.plan);
  if (!id || id === pickedId) return;
  pickedId = id;
  box.querySelector('#chart').innerHTML = chartHtml(state, data, pickedId);
}


// ===== GIAI ĐOẠN =====

function phasesHtml(plan, date) {
  const current = findPhase(plan, date);
  const rows = plan.phases.map(phase => `
    <li class="phase ${phase.end < date && phase !== current ? 'past' : ''}" ${phase === current ? 'aria-current="step"' : ''}>
      <span class="name">${esc(phase.name)}</span>
      <span class="mono dates">${shortDate(phase.start)} – ${shortDate(phase.end)}${phase === current ? ' · đang ở đây' : ''}</span>
      <span class="mono band">${phase.checkpoint ? `band ${phase.checkpoint.overall.toFixed(1)}` : ''}</span>
    </li>`);

  return `
    <section class="block">
      ${current ? currentPhaseHtml(current, date) : ''}
      <ol class="card">${rows.join('')}</ol>
    </section>`;
}

function currentPhaseHtml(phase, date) {
  const target = phase.checkpoint?.date ?? phase.end; // Tuần 0 không có mốc band, lấy ngày cuối
  const daysLeft = diffDays(date, target);
  const left = daysLeft > 0 ? `còn ${daysLeft} ngày` : daysLeft === 0 ? 'là hôm nay' : 'đã qua'; // ngày thi dời muộn thì mốc GĐ4 có thể đã qua
  return `
    <div class="card now">
      <p class="label">Giai đoạn hiện tại</p>
      <h2>${esc(phase.name)}</h2>
      <dl>
        <dt>Mục tiêu</dt><dd>${esc(phase.goal)}</dd>
        <dt>Xong khi</dt><dd>${esc(phase.doneWhen)}</dd>
        <dt>Mốc</dt><dd>${shortDate(target, true)}, ${left}</dd>
      </dl>
    </div>`;
}


// ===== TIẾN ĐỘ CÁC KHOÁ =====

function coursesHtml({ asOf, tracks, courses }, plan, state) {
  // Từ vựng, Ngữ pháp, Phát âm gom vào một nhóm "Nền tảng". Bốn kỹ năng thì mỗi kỹ năng một nhóm.
  const isBase = track => plan.baseFallback.includes(track);
  const skills = Object.keys(tracks).filter(track => !isBase(track));
  const groups = [
    trackHtml('base', plan.blocks.base.label, courses.filter(course => isBase(course.track)), state),
    ...skills.map(track => trackHtml(track, tracks[track].name, courses.filter(course => course.track === track), state)),
  ];

  const done = courses.reduce((sum, course) => sum + countDone(course, state), 0);
  const total = courses.reduce((sum, course) => sum + course.units.length, 0);
  return `
    <section class="block">
      <div class="block-head">
        <h2>Tiến độ ${courses.length} khoá</h2>
        <span class="mono">${done}/${total} unit</span>
      </div>
      <p class="block-note">Theo PREP ngày ${shortDate(asOf, true)}, cộng các unit đã đánh dấu ở màn Hôm nay.</p>
      <div class="card">${groups.join('')}</div>
    </section>`;
}

function trackHtml(track, name, courses, state) {
  return `
    <div class="track" data-track="${track}">
      <h3 class="label">${esc(name)}</h3>
      ${courses.map(course => courseHtml(course, state)).join('')}
    </div>`;
}

function courseHtml(course, state) {
  const done = countDone(course, state);
  const total = course.units.length;
  return `
    <a class="course" href="${esc(course.url)}" target="_blank" rel="noopener">
      <span class="name">${esc(course.name)}</span>
      <span class="mono">${done}/${total}</span>
      <span class="bar"><i style="width: ${Math.round(100 * done / total)}%"></i></span>
    </a>`;
}


// ===== KHO TÀI LIỆU =====
// Mỗi mục có tên, địa chỉ và ghi chú. Địa chỉ, ghi chú lấy từ data/resources.json.

function resourcesHtml({ prep, zim }) {
  const prepItems = [
    { name: 'Khoá học của tôi', url: prep.myCourses },
    { name: 'Kế hoạch học', url: prep.studyPlan },
    { name: 'Luyện đề', url: prep.testPractice, note: prep.aiQuota },
    { name: 'Luyện theo dạng bài', url: prep.practiceByType.url, note: prep.practiceByType.how },
    ...prep.testSets.filter(set => set.free).map(set => (
      { name: set.name, url: set.url, note: joinText(set.count && `${set.count} đề`, set.parts, set.use) }
    )),
    { name: 'Từ điển PREP', url: prep.dictionary },
  ];

  const room = zim.selfStudyRoom;
  const zimItems = [
    { name: 'Trang chính ZIM', url: zim.dashboard },
    { name: 'Đề thi thử đủ 4 kỹ năng', url: zim.fullTests.url, note: `${zim.fullTests.how} ${zim.fullTests.structure}.` },
    { name: 'Lịch sử thi thử', url: zim.history },
    { name: 'Tài liệu', url: zim.documents.url, note: zim.documents.folders.join(' · ') },
    { name: 'Bài giảng', url: zim.lectures.url, note: zim.lectures.note },
    { name: 'Phòng tự học', url: room.url, note: joinText(room.center, room.price, room.use) },
    { name: 'Bộ từ vựng', url: zim.vocabSets },
  ];

  const skipItems = [
    ...zim.skip.map(text => ({ name: `ZIM: ${text}` })),
    ...prep.testSets.filter(set => !set.free).map(set => ({ name: `PREP: ${set.name}`, note: set.use })),
  ];

  return `
    <section class="block">
      <div class="block-head"><h2>Kho tài liệu</h2></div>
      ${resourceGroupHtml('PREP', prepItems)}
      ${resourceGroupHtml('ZIM', zimItems, zimTestsHtml(zim))}
      ${resourceGroupHtml('Bỏ qua', skipItems)}
    </section>`;
}

function resourceGroupHtml(title, items, extra = '') {
  const rows = items.map(({ name, url, note }) => `
    <li>${linkHtml(url, name)}${note ? `<p>${esc(note)}</p>` : ''}</li>`);
  return `
    <details class="card">
      <summary>${esc(title)}</summary>
      <ul class="links">${rows.join('')}</ul>
      ${extra}
    </details>`;
}

function zimTestsHtml(zim) {
  const rows = zim.tests.map(test => `
    <tr>
      <td>${linkHtml(test.url, test.name)}<small>đầu ra ${esc(test.level)}</small></td>
      <td class="mono">${test.attemptsUsed}</td>
      <td>${esc(test.use ?? test.note ?? '')}</td>
    </tr>`);
  return `
    <table class="tests">
      <caption>Đề ZIM · ${esc(zim.fullTests.rule)}</caption>
      <thead><tr><th>Đề</th><th>Đã dùng</th><th>Dùng cho</th></tr></thead>
      <tbody>${rows.join('')}</tbody>
    </table>`;
}
