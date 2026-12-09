// Điểm thi thử: tính overall, đổi số câu đúng ra band, so với đường mục tiêu (SPEC mục 4.4 và 5.5).
// Không đụng tới trang web. Kiểm bằng scripts/test-score.mjs.
//
// Điểm của một lần thi viết dạng { L: 5, R: 5.5, W: 5, S: 4.5, raw: { L: '17/40' } }.
// Phần nào chưa có điểm thì không ghi. raw là số câu đúng, khi Dũng nhập số câu thay cho band.

import { diffDays, shortDate } from './dates.js';

export const SKILLS = ['L', 'R', 'W', 'S'];

// Các kỹ năng đã có điểm
export function scoredSkills(scores) {
  return SKILLS.filter(skill => skill in scores);
}


// ===== TÍNH BAND =====

// Overall: trung bình 4 kỹ năng, làm tròn tới 0.5 theo luật của IELTS
export function overall({ L, R, W, S }) {
  return Math.floor((L + R + W + S) / 2 + 0.5) / 2;
}

// Đổi số câu đúng trên 40 ra band, theo bảng trong plan.json. Chỉ là ước lượng.
export function rawToBand(skill, raw, scoring) {
  const row = scoring.rawToBand[skill].find(([minRaw]) => raw >= minRaw);
  return row ? row[1] : 2; // dưới 4 câu thì không có trong bảng
}

// Điểm chung của một lần thi: đủ 4 kỹ năng thì là overall, thiếu thì là trung bình các phần đã có
export function totalOf(scores) {
  const skills = scoredSkills(scores);
  if (skills.length === 4) return overall(scores);
  return skills.reduce((sum, skill) => sum + scores[skill], 0) / skills.length;
}

// "Overall 5.5", hoặc "Trung bình 5.3 (chưa đủ 4 kỹ năng)"
export function totalText(scores) {
  const total = totalOf(scores).toFixed(1);
  return scoredSkills(scores).length === 4 ? `Overall ${total}` : `Trung bình ${total} (chưa đủ 4 kỹ năng)`;
}


// ===== ĐỌC Ô NHẬP ĐIỂM =====

// Ô điểm viết thế nào là đúng: band như 5, 5.5 hay 5,5. Listening và Reading ghi số câu đúng như 17/40 cũng được.
export function scorePattern(skill, scoring) {
  const band = '[0-8]([.,][05])?|9([.,]0)?';
  const raw = '([1-3]?[0-9]|40)/40';
  return scoring.rawToBand[skill] ? `${band}|${raw}` : band;
}

// Đọc các ô điểm. Ô trống hoặc viết sai thì coi như chưa có điểm.
export function readScores(values, skills, scoring) {
  const scores = { raw: {} };
  for (const skill of skills) {
    const text = values.get(skill).trim();
    const isRight = new RegExp(`^(${scorePattern(skill, scoring)})$`).test(text);
    if (isRight && text.includes('/')) {
      scores.raw[skill] = text;
      scores[skill] = rawToBand(skill, parseInt(text), scoring); // parseInt('17/40') ra 17
    } else if (isRight) {
      scores[skill] = Number(text.replace(',', '.'));
    }
  }
  return scores;
}


// ===== SO VỚI ĐƯỜNG MỤC TIÊU =====

// Mọi lần thi theo thứ tự ngày: trong lịch ở plan.json và Dũng tự thêm. Lần nào chưa có điểm thì scores là null.
export function allMocks(state, plan) {
  const extras = state.extraMocks.map(mock => ({ ...mock, role: 'Ngoài lịch', parts: SKILLS, url: '', how: '', isExtra: true }));
  return [...plan.mocks, ...extras]
    .map(mock => ({ ...mock, scores: state.mocks[mock.id] ?? null }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

// Band mục tiêu của một ngày. Ngày nằm giữa hai mốc thì lấy trên đường thẳng nối hai mốc đó.
export function targetAt(date, line) {
  const next = line.findIndex(point => point.date > date);
  if (next === 0) return line[0].overall;      // chưa tới mốc đầu
  if (next === -1) return line.at(-1).overall; // từ mốc cuối trở đi
  const from = line[next - 1];
  const to = line[next];
  const share = diffDays(from.date, date) / diffDays(from.date, to.date); // đã đi được mấy phần giữa hai mốc
  return from.overall + share * (to.overall - from.overall);
}

// Kết quả một lần thi:
//   target  band mục tiêu của ngày đó     rules  các luật điều chỉnh nên làm theo
//   behind  chậm mấy band, 0 là đúng tiến độ
export function judge(mock, mocks, { plan, courses }) {
  const { date, scores, targetOverall } = mock;
  const total = totalOf(scores);
  const target = round(targetAt(date, plan.targets.line));
  const behind = Math.max(0, round(target - round(total)));

  // Thêm luật trong plan.json → adjustRules có chữ đầu câu là start. extra là câu nói rõ thêm.
  const rules = [];
  const addRule = (start, extra) => {
    const rule = plan.adjustRules.find(({ when }) => when.startsWith(start));
    if (rule) rules.push({ ...rule, extra });
  };
  const names = skills => skills.map(skill => courses.tracks[skill].name).join(', ');

  if (behind >= 0.5) {
    const { best, worst } = bestAndWorst(scores);
    addRule('Thi thử thấp hơn', `Lần này mạnh nhất: ${names(best)}. Yếu nhất: ${names(worst)}.`);
  }
  if (scoredSkills(scores).length === 4 && total < targetOverall) {
    addRule(`Mốc ${shortDate(date, true)}`, ''); // hai mốc 30/5 và 22/8 có luật riêng
  }
  const falling = fallingSkills(mock, mocks);
  if (falling.length > 0) addRule('Một kỹ năng tụt', `Kỹ năng bị tụt: ${names(falling)}.`);

  return { target, behind, rules };
}

// "Đúng tiến độ" hoặc "Chậm 0.5 band". Thi thật thì "Đạt mục tiêu" hoặc "Thiếu 0.5 band".
export function verdict({ id }, behind) {
  const isExam = id === 'EXAM';
  if (behind === 0) return isExam ? 'Đạt mục tiêu' : 'Đúng tiến độ';
  return `${isExam ? 'Thiếu' : 'Chậm'} ${behind.toFixed(1)} band`;
}

// Làm tròn tới 0.1, đúng như số hiện trên màn
function round(band) {
  return Number(band.toFixed(1));
}

// Kỹ năng điểm cao nhất và thấp nhất của một lần thi. Bằng điểm thì lấy cả.
function bestAndWorst(scores) {
  const skills = scoredSkills(scores);
  const bands = skills.map(skill => scores[skill]);
  return {
    best: skills.filter(skill => scores[skill] === Math.max(...bands)),
    worst: skills.filter(skill => scores[skill] === Math.min(...bands)),
  };
}

// Các kỹ năng tụt 2 lần thi liên tiếp, tính tới lần này
function fallingSkills(mock, mocks) {
  return scoredSkills(mock.scores).filter(skill => {
    const bands = mocks
      .filter(({ date, scores }) => date <= mock.date && scores && skill in scores)
      .map(({ scores }) => scores[skill]);
    const [first, second, third] = bands.slice(-3);
    return first > second && second > third;
  });
}
