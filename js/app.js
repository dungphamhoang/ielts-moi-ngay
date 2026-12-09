// Điểm khởi động của web: đổi màn, đổi sáng/tối, đọc dữ liệu rồi vẽ các màn.

import { today } from './dates.js';
import { loadState, saveState, saveNow } from './store.js';
import { planWithExam } from './plan.js';
import { startToday, showToday } from './ui-today.js';
import { startCards, showCards } from './ui-cards.js';
import { startErrors, showErrors } from './ui-errors.js';
import { startMocks, showMocks } from './ui-mocks.js';
import { startRoadmap, showRoadmap } from './ui-roadmap.js';
import { startWeek, showWeek } from './ui-week.js';
import { startSettings, showSettings } from './ui-settings.js';

const state = loadState(); // tiến độ đã lưu trên trình duyệt
let data = null;           // nội dung 3 file trong thư mục data, đọc ở phần 3
const byId = id => document.getElementById(id);


// ===== 1. ĐỔI MÀN THEO ĐỊA CHỈ =====

const screens = [...document.querySelectorAll('[data-screen]')];
const navLinks = [...document.querySelectorAll('.nav a, .tools a')];

// Hàm vẽ từng màn
const painters = {
  'hom-nay': showToday,
  'the-tu': showCards,
  'so-loi': showErrors,
  'thi-thu': showMocks,
  'lo-trinh': showRoadmap,
  'tuan': showWeek,
  'cai-dat': showSettings,
};

function showScreen() {
  const name = location.hash.slice(1); // "#lo-trinh" thành "lo-trinh"
  const current = screens.find(screen => screen.dataset.screen === name) ?? screens[0]; // địa chỉ lạ thì về Hôm nay
  for (const screen of screens) screen.hidden = screen !== current;

  // Tô mục đang xem trên thanh chuyển màn
  for (const link of navLinks) {
    if (link.hash === '#' + current.dataset.screen) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  document.title = `${current.dataset.title} · IELTS mỗi ngày`;

  window.scrollTo(0, 0);
  if (data) painters[current.dataset.screen]?.();
}

window.addEventListener('hashchange', showScreen);
showScreen();


// ===== 2. NỀN SÁNG, NỀN TỐI =====
// settings.theme có 3 giá trị: "auto" (theo máy), "light" (sáng), "dark" (tối)

const page = document.documentElement; // thẻ <html>, css/style.css xem data-theme ở đây để chọn màu
const darkQuery = matchMedia('(prefers-color-scheme: dark)');
const systemTheme = () => (darkQuery.matches ? 'dark' : 'light'); // máy đang để nền nào

function applyTheme() {
  const { theme } = state.settings;
  page.dataset.theme = theme === 'light' || theme === 'dark' ? theme : systemTheme();
}

byId('theme-button').addEventListener('click', () => {
  const next = page.dataset.theme === 'dark' ? 'light' : 'dark';
  state.settings.theme = next === systemTheme() ? 'auto' : next; // chọn trùng với máy thì cứ để theo máy
  saveState(state);
  applyTheme();
});

darkQuery.addEventListener('change', applyTheme);
applyTheme();


// ===== 3. ĐỌC DỮ LIỆU RỒI VẼ =====

async function loadJson(name) {
  try {
    const response = await fetch(`data/${name}.json`);
    if (!response.ok) throw new Error(`lỗi ${response.status}`);
    return await response.json();
  } catch (error) {
    throw new Error(`Không đọc được file data/${name}.json (${error.message}).`);
  }
}

try {
  const [courses, planFile, resources] = await Promise.all(['courses', 'plan', 'resources'].map(loadJson));
  // Ngày thi lấy theo Cài đặt, nên đổi ngày thi không phải sửa plan.json
  data = { courses, plan: planWithExam(planFile, state.settings.examDate), resources };
  startToday(byId('today'), state, data);
  startCards(byId('cards'), state, data);
  startErrors(byId('errors'), state, data);
  startMocks(byId('mocks'), state, data);
  startRoadmap(byId('roadmap'), state, data);
  startWeek(byId('week'), state, data);
  startSettings(byId('settings'), state, data);
  showScreen();
} catch (error) {
  console.error(error);
  byId('notice').textContent = `${error.message} Kiểm tra mạng rồi tải lại trang. Nếu vừa sửa file, xem lại dấu phẩy và dấu ngoặc.`;
  byId('notice').hidden = false;
}


// ===== 4. RỜI TRANG, QUAY LẠI TRANG =====

let shownDate = today(); // ngày lúc vẽ màn lần gần nhất

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    saveNow(); // sắp rời trang thì ghi ngay, không chờ 0,3 giây
  } else if (today() !== shownDate) {
    shownDate = today(); // trang để mở qua đêm: quay lại đã sang ngày mới thì vẽ lại
    showScreen();
  }
});
window.addEventListener('pagehide', saveNow);

// Web mở ở 2 tab: tab kia vừa ghi thì tab này tải lại, để không lấy dữ liệu cũ ghi đè lên dữ liệu mới
window.addEventListener('storage', event => {
  if (event.key === 'ielts.v1') location.reload();
});
