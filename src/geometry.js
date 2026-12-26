/* Vị trí của từng khối trên trang, đo một lần rồi dùng chung cho cuộn, nền đen và hạt 3D.
   Nhờ vậy khi cuộn không phải hỏi lại trình duyệt vị trí của hàng chục phần tử mỗi khung hình. */
const listeners = new Set();
let observer = null;
let queued = 0;

export const geometry = { blocks: [], vh: 1, vw: 1, max: 1 };

const reduced = typeof window === 'undefined' ? { matches: false } : window.matchMedia('(prefers-reduced-motion: reduce)'); // lúc build không có trình duyệt
export const calm = () => reduced.matches;
export const clamp = (v) => Math.min(1, Math.max(0, v));

/* offsetTop bỏ qua transform nên số đo không bị hiệu ứng làm lệch */
export const pageTop = (el) => {
  let top = 0;
  for (let node = el; node; node = node.offsetParent) top += node.offsetTop;
  return top;
};

/* Khối đen mở rộng khi cuộn tới và thu lại khi rời đi: 0 = còn thu, 1 = hết màn hình. Dùng chung cho nền và hạt. */
export const bandState = ({ top, bottom }, y) => {
  const { vh, vw, max } = geometry, still = calm();
  const open = still ? 1 : clamp((y + vh - top) / (vh * 0.65));
  const stay = still || bottom >= max + vh - 4 ? 1 : clamp((bottom - y) / (vh * 0.65));
  return { open, stay, side: (1 - Math.min(open, stay)) * Math.min(vw * 0.08, 120) };
};

export const measure = () => {
  queued = 0;
  geometry.vh = window.innerHeight;
  geometry.vw = document.documentElement.clientWidth;
  geometry.max = Math.max(1, document.documentElement.scrollHeight - geometry.vh);
  geometry.blocks = [...document.querySelectorAll('.pf [data-shape], .pf [data-dark], .pf [data-section-title]')].map((el) => {
    const top = pageTop(el);
    return { el, top, bottom: top + el.offsetHeight, dark: el.hasAttribute('data-dark'), shape: el.hasAttribute('data-shape') };
  });
  listeners.forEach((fn) => fn());
};

const request = () => { if (!queued) queued = requestAnimationFrame(measure); };

export const onMeasure = (fn) => {
  listeners.add(fn);
  if (!observer) {
    observer = new ResizeObserver(request);
    observer.observe(document.querySelector('.pf'));
    window.addEventListener('resize', request);
    measure();
  } else fn();
  return () => {
    listeners.delete(fn);
    if (listeners.size) return;
    observer.disconnect();
    observer = null;
    cancelAnimationFrame(queued);
    queued = 0;
    window.removeEventListener('resize', request);
  };
};
