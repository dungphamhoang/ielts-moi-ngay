// Dùng chung cho các file test. Chạy được bằng Node lẫn trong trình duyệt.

let total = 0;
let failed = 0;

// So kết quả thật với kết quả mong đợi
export function check(name, actual, expected) {
  total++;
  const got = JSON.stringify(actual);
  const wanted = JSON.stringify(expected);
  if (got === wanted) return;
  failed++;
  console.error(`SAI: ${name}. Ra ${got}, đáng lẽ là ${wanted}.`);
}

// Gọi ở cuối mỗi file test
export function report(name) {
  const text = failed > 0 ? `${name}: sai ${failed} trong ${total} phép kiểm.` : `${name}: đúng cả ${total} phép kiểm.`;
  const hasFailed = failed > 0;
  total = 0;
  failed = 0;
  if (hasFailed) throw new Error(text);
  console.log(text);
}

// Đọc 3 file trong thư mục data. Node đọc từ ổ đĩa, trình duyệt đọc qua mạng.
export async function readData() {
  const data = {};
  for (const name of ['courses', 'plan', 'resources']) {
    const url = new URL(`../data/${name}.json`, import.meta.url);
    if (url.protocol === 'file:') {
      const { readFile } = await import('node:fs/promises');
      data[name] = JSON.parse(await readFile(url, 'utf8'));
    } else {
      data[name] = await (await fetch(url)).json();
    }
  }
  return data;
}
