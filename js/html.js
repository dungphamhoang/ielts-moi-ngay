// Hàm nhỏ để viết HTML, dùng chung cho các màn.

// Đổi ký tự đặc biệt của HTML, để chữ trong dữ liệu không bị hiểu nhầm thành thẻ HTML
export function esc(text) {
  return String(text).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}

// Link mở ở tab mới. Không có địa chỉ thì chỉ hiện chữ.
export function linkHtml(url, text, className = '') {
  return url ? `<a class="${className}" href="${esc(url)}" target="_blank" rel="noopener">${esc(text)}</a>` : esc(text);
}

// Nút mở bài trên PREP hoặc ZIM
export function openButtonHtml(url, className) {
  return linkHtml(url, url.includes('zim.vn') ? 'Mở ZIM' : 'Mở PREP', className);
}

// Nối các đoạn chữ bằng dấu chấm giữa, bỏ qua đoạn trống
export function joinText(...texts) {
  return texts.filter(Boolean).join(' · ');
}
