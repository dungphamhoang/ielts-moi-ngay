// Màn Cài đặt: xuất và nhập dữ liệu, câu cam kết, giờ học, ngày thi, đi làm, xoá tất cả.
// Phần đọc và ghi dữ liệu nằm ở js/store.js, luật của ngày thi nằm ở js/plan.js.

import { today, diffDays, shortDate } from './dates.js';
import { examDateError } from './plan.js';
import { proofOf } from './proofs.js';
import { saveState, saveNow, exportText, exportName, readImport, countRecords, replaceState, clearAll } from './store.js';
import { esc } from './html.js';

const promiseRule = proofOf({ proofType: 'intention' }); // câu cam kết theo đúng luật của khối Thiết lập ở màn Hôm nay

let box, state, data; // khung trên trang, tiến độ, dữ liệu: app.js đưa vào lúc khởi động
let picked = null;    // file vừa chọn để nhập: { name, state } nếu đọc được, { name, error } nếu không


// ===== MỞ MÀN, VẼ LẠI =====

export function startSettings(theBox, theState, theData) {
  [box, state, data] = [theBox, theState, theData];
  box.addEventListener('click', onClick);
  box.addEventListener('input', onInput);
  box.addEventListener('change', onChange);
  box.addEventListener('submit', onSubmit);
}

export function showSettings() {
  picked = null;
  draw();
}

function draw() {
  box.innerHTML = dataHtml() + promiseHtml() + examHtml() + workHtml() + clearHtml();
  for (const form of box.querySelectorAll('form')) checkForm(form);
}

// Một phần của màn: tiêu đề nằm trên, nội dung nằm trong thẻ
function blockHtml(title, body) {
  return `
    <section class="block">
      <div class="block-head"><h2>${title}</h2></div>
      ${body}
    </section>`;
}


// ===== DỮ LIỆU: XUẤT, NHẬP =====

function dataHtml() {
  const here = countRecords(state);
  return blockHtml('Dữ liệu', `
    <div class="card settings">
      <p>Dữ liệu chỉ nằm trên trình duyệt này. Xuất file mỗi Chủ nhật.</p>
      <p class="hint">Đang có ${recordsText(here)}.</p>
      <p class="links-row">
        <button class="button" type="button" data-action="export">Xuất dữ liệu</button>
        <label class="button">Nhập dữ liệu<input class="file" type="file" accept=".json,application/json"></label>
      </p>
      <p class="hint" id="export-tell" role="status"></p>
      ${picked ? pickedHtml(here) : ''}
    </div>`);
}

// "3 ngày đã học (gần nhất 11/12/2026), 20 thẻ, 4 lỗi, 1 lần thi có điểm"
function recordsText({ days, lastDay, cards, errors, mocks }) {
  const daysText = days > 0 ? `${days} ngày đã học (gần nhất ${shortDate(lastDay, true)})` : '0 ngày đã học';
  return `${daysText}, ${cards} thẻ, ${errors} lỗi, ${mocks} lần thi có điểm`;
}

// Xem trước file vừa chọn. Phải bấm xác nhận mới ghi đè.
function pickedHtml(here) {
  if (picked.error) return `<p class="notice">${esc(picked.name)}: ${esc(picked.error)}</p>`;
  const file = countRecords(picked.state);
  const isOlder = file.lastDay < here.lastDay; // ngày học gần nhất trong file cũ hơn ngày học gần nhất đang có
  return `
    <div class="import">
      <p>File <b>${esc(picked.name)}</b> có ${recordsText(file)}.</p>
      ${isOlder ? '<p><b>File này cũ hơn dữ liệu đang có.</b></p>' : ''}
      <p>Nhập file này sẽ ghi đè mọi dữ liệu đang có trên trình duyệt này. Muốn giữ dữ liệu đang có thì Xuất dữ liệu trước.</p>
      <p class="links-row">
        <button class="button finish" type="button" data-action="import">Ghi đè bằng file này</button>
        <button class="button" type="button" data-action="cancel">Huỷ</button>
      </p>
    </div>`;
}

// Đọc file vừa chọn rồi hiện phần xem trước
async function readFile(file) {
  picked = { name: file.name, ...readImport(await file.text()) };
  draw();
  box.querySelector('.import, .settings .notice')?.scrollIntoView({ block: 'nearest' });
}

// Tải file về máy: tạo một link tạm trỏ tới nội dung file rồi bấm vào link đó
function download(text, name) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000); // chờ một phút: iPhone hỏi có tải không rồi mới đọc file
}


// ===== CÂU CAM KẾT, NGÀY THI, ĐI LÀM =====

function promiseHtml() {
  const { intention, slots } = state.settings;
  return blockHtml('Câu cam kết', `
    <form class="card settings" data-form="promise">
      <label class="field">Câu cam kết, hiện ở đầu màn Hôm nay
        <textarea name="intention" rows="2" placeholder="Sau khi ăn sáng, mình học ở bàn học lúc 6:15">${esc(intention)}</textarea>
      </label>
      <p class="hint">Cần có chữ “Sau khi” và một giờ cụ thể.</p>
      <label class="field">Giờ học sáng, tối
        <input name="slots" value="${esc(slots)}" placeholder="Ví dụ: sáng 6:15, tối 20:30" autocomplete="off">
      </label>
      <p class="hint tell" role="status"></p>
      <button class="button finish">Lưu</button>
    </form>`);
}

function examHtml() {
  const { exam } = data.plan;
  const daysLeft = diffDays(today(), exam.date);
  const left = daysLeft > 0 ? `còn ${daysLeft} ngày` : daysLeft === 0 ? 'là hôm nay' : 'đã qua';
  return blockHtml('Ngày thi', `
    <form class="card settings" data-form="exam">
      <label class="field">Ngày thi thật
        <input type="date" name="examDate" value="${exam.date}" min="${today()}" required>
      </label>
      <p class="hint">Thi ngày ${shortDate(exam.date, true)}, ${left}. Đổi ngày thi thì số ngày đếm ngược và buổi thi thật dời theo. Các giai đoạn giữ nguyên ngày, lần thi thử nào rơi vào ngày thi hoặc sau đó thì bỏ.</p>
      <p class="hint tell" role="status"></p>
      <button class="button finish">Lưu ngày thi</button>
    </form>`);
}

function workHtml() {
  const { specialPeriods, modes } = data.plan;
  const period = specialPeriods.find(item => item.suggestMode); // kỳ thực tập hè
  const { label, minutes } = modes[period.suggestMode];
  return blockHtml('Đi làm', `
    <div class="card settings">
      <label class="choice"><input type="checkbox" name="working" ${state.settings.working ? 'checked' : ''}> Đang đi làm</label>
      <p class="hint">Bật thì ngày thường trong kỳ ${esc(period.name)} (${shortDate(period.start)} – ${shortDate(period.end, true)}) có thêm chế độ ${esc(label)} ${minutes}'.</p>
    </div>`);
}


// ===== XOÁ TẤT CẢ =====

function clearHtml() {
  return `
    <section class="block">
      <details class="card">
        <summary>Xoá tất cả</summary>
        <form class="settings" data-form="clear">
          <p class="hint">Xoá mọi thứ trên trình duyệt này: ngày đã học, thẻ, lỗi, điểm thi, câu cam kết, cài đặt. Không lấy lại được, trừ khi đã Xuất dữ liệu.</p>
          <label class="field">Gõ XOA để xác nhận
            <input name="confirm" autocomplete="off" autocapitalize="characters" spellcheck="false">
          </label>
          <button class="button finish">Xoá tất cả</button>
        </form>
      </details>
    </section>`;
}


// ===== KIỂM TRA RỒI LƯU =====

// Mỗi form có một hàm kiểm tra: isOk là nút đã bấm được chưa, tell là dòng nhắc dưới form
const CHECKS = {
  promise: ({ intention, slots }) => {
    const text = intention.value.trim();
    const isChanged = text !== state.settings.intention || slots.value.trim() !== state.settings.slots;
    return { isOk: promiseRule.isOk({ text }) && isChanged }; // không cho để trống câu cam kết
  },
  exam: ({ examDate }) => {
    const error = examDateError(examDate.value, today());
    return { isOk: !error && examDate.value !== data.plan.exam.date, tell: error };
  },
  clear: ({ confirm }) => ({ isOk: confirm.value.trim().toUpperCase() === 'XOA' }),
};

// Và một hàm lưu, chạy khi bấm nút của form
const SAVES = {
  promise: ({ intention, slots }) => {
    state.settings.intention = intention.value.trim();
    state.settings.slots = slots.value.trim();
    saveState(state);
    draw();
    box.querySelector('[data-form="promise"] .tell').textContent = 'Đã lưu.';
  },
  exam: ({ examDate }) => {
    state.settings.examDate = examDate.value;
    saveState(state);
    saveNow();
    location.reload(); // tải lại trang để mọi màn tính theo ngày thi mới
  },
  clear: () => {
    clearAll();
    location.reload();
  },
};

function checkForm(form) {
  const { isOk, tell = '' } = CHECKS[form.dataset.form](form.elements);
  form.querySelector('.finish').disabled = !isOk;
  const line = form.querySelector('.tell');
  if (line) line.textContent = tell;
}

function onInput(event) {
  const { form } = event.target;
  if (form?.dataset.form) checkForm(form);
}

function onSubmit(event) {
  event.preventDefault();
  const form = event.target;
  if (CHECKS[form.dataset.form](form.elements).isOk) SAVES[form.dataset.form](form.elements);
}

function onChange(event) {
  const field = event.target;
  if (field.name === 'working') {
    state.settings.working = field.checked;
    saveState(state);
  }
  if (field.type === 'file' && field.files[0]) readFile(field.files[0]);
}


// ===== BẤM NÚT =====

const actions = {
  export: () => {
    const name = exportName(today());
    download(exportText(state), name);
    box.querySelector('#export-tell').textContent = `Đã xuất ${name}. File nằm trong thư mục Tải về của máy.`;
  },
  import: () => {
    if (replaceState(picked.state)) {
      location.reload(); // tải lại trang để mọi màn đọc dữ liệu vừa nhập
    } else {
      picked = { name: picked.name, error: 'Chưa ghi được. Trình duyệt này không cho lưu, có thể vì đang mở ở chế độ ẩn danh.' };
      draw();
    }
  },
  cancel: () => {
    picked = null;
    draw();
  },
};

function onClick(event) {
  const button = event.target.closest('[data-action]');
  if (button) actions[button.dataset.action]();
}
