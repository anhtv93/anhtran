/* Rào nhẹ cho bản phát hành: chặn chuột phải, phím mở công cụ lập trình, lưu trang và kéo ảnh.
   Đây chỉ là rào cản với người xem thông thường. Trình duyệt nào cũng phải tải nội dung về máy mới hiện được,
   nên không trang web nào giấu được hoàn toàn. Đừng bao giờ để thông tin mật trong src/. */
const typing = (e) => Boolean(e.target.closest?.('input, textarea, select'));

export default function guard() {
  document.documentElement.classList.add('pf-guarded');
  document.addEventListener('contextmenu', (e) => { if (!typing(e)) e.preventDefault(); });
  document.addEventListener('dragstart', (e) => { if (!typing(e)) e.preventDefault(); });
  document.addEventListener('copy', (e) => { if (!typing(e)) e.preventDefault(); });
  window.addEventListener('keydown', (e) => {
    const main = e.ctrlKey || e.metaKey, { code } = e;
    const tools = code === 'F12' || (main && (e.shiftKey || e.altKey) && ['KeyI', 'KeyJ', 'KeyC', 'KeyK', 'KeyE'].includes(code)); // công cụ lập trình
    const source = main && ['KeyU', 'KeyS'].includes(code) && !e.shiftKey; // xem mã nguồn, lưu trang
    if (tools || source) { e.preventDefault(); e.stopPropagation(); }
  }, true);
}
