/* Chuyến đi của khối hạt giữa hai mục xa nhau. Máy quay chuyển ngay sang mục mới, còn hạt được đổi hệ toạ độ
   để vẫn nằm đúng chỗ cũ trên màn hình; từ đó cả khối chảy theo một đường cong rồi rót dần vào hình mới. */

/* a, b: khung của hình đi và hình đến trên màn hình; W, H: màn hình. rail: bốn điểm của đường cong (điểm ảnh).
   sweep: hạt nào tới trước, tính theo chỗ của nó trong hình đến (0 = đầu tiên, 1 = cuối cùng); ring: tính từ tâm ra.
   reach: tới phần nào của đường cong thì chạm mép đầu của hình đến; từ đó đường cong chạy dọc hình, hạt nào tới chỗ của mình thì rót xuống
   stage: gom xong, đi hết đường cong, bắt đầu rót; thick: độ dày dòng hạt so với màn hình; ball: 1 = khối tròn, 0 = dòng chảy */
const FLOW = { sweep: [1 / 6, 0, 0, 0.5], ring: 0, stage: [0.3, 0.9, 0.58], reach: 1, thick: 0.02, ball: 0, lag: 1.15 };
const inside = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

const ROUTES = {
  /* logo trên menu → men theo lề trái → rót vào tên từ trái sang phải */
  'gate>name': (a, b, W, H) => ({ rail: [[a.x, a.y], [-W * 0.06, b.y - H * 0.08], [b.left, b.y + H * 0.1], [b.right - b.w * 0.05, b.y - H * 0.04]], reach: 0.5, lag: 1.4 }),
  /* kính lúp → vòng qua lề phải → vào ảnh dự án đầu tiên từ bên phải */
  'magnifier>photo': (a, b, W, H) => ({ rail: [[a.x, Math.max(a.y, -H * 0.15)], [W * 1.06, Math.max(a.y, -H * 0.15) + H * 0.2], [b.right, b.y + b.h * 0.1], [b.left + b.w * 0.1, b.y - b.h * 0.1]], reach: 0.6, sweep: [-1 / 6, 0, 0, 0.5] }),
  /* nút "Chạm để xem" → xuống lề phải → vào câu mở đầu phần dịch vụ từ bên phải */
  'more>services': (a, b, W, H) => ({ rail: [[a.x, a.y], [W * 1.06, a.y + (b.y - a.y) * 0.5], [b.right, b.y + H * 0.08], [b.left + b.w * 0.1, b.y - H * 0.04]], reach: 0.5, sweep: [-1 / 6, 0, 0, 0.5] }),
  /* quả cầu → xuống lề trái → rót vào bốn ô số liệu từ trái sang phải */
  'shells>stats': (a, b, W, H) => ({ rail: [[a.x, a.y], [-W * 0.08, a.y + (b.y - a.y) * 0.6], [b.left, b.y + H * 0.08], [b.right - b.w * 0.08, b.y - H * 0.04]], reach: 0.5, thick: 0.026 }),
  /* bảng logo gom xuống giữa → vòng qua trái → chữ "Kinh nghiệm" từ trái sang phải */
  'logos>experience': (a, b, W, H) => ({ rail: [[W * 0.5, inside(a.bottom - H * 0.1, 0, H * 0.5)], [-W * 0.1, inside(a.bottom, H * 0.1, H * 0.6)], [b.left, b.y + H * 0.08], [b.right - b.w * 0.08, b.y - H * 0.04]], reach: 0.5 }),
  /* bốn ô số liệu gom thành một khối tròn → bung ra thành bảng logo */
  'stats>logos': (a, b, W, H) => { const y = inside(b.y, H * 0.3, H * 0.62); return { rail: [[a.x, a.y], [a.x, a.y + (y - a.y) * 0.4], [b.x, y], [b.x, y]], ring: 1 / 4.5, stage: [0.34, 0.5, 0.64], thick: 0.075, ball: 1, lag: 0.4 }; },
  /* nhãn 05/05 → qua trái → lần lượt từng năm, từ trái sang phải */
  'job>years': (a, b, W, H) => ({ rail: b.tall ? [[a.x, a.y], [-W * 0.05, a.y + (b.top - a.y) * 0.6], [b.left + b.w * 0.1, b.top], [b.left + b.w * 0.2, b.bottom]] : [[a.x, a.y], [-W * 0.08, b.y - H * 0.06], [b.left, b.y + H * 0.05], [b.right - b.w * 0.08, b.y]], reach: 0.5, sweep: b.tall ? [0, -1 / (2 * b.half), 0, 0.5] : [1 / 6, 0, 0, 0.5], lag: 1.3 }),
  /* năm cuối → đổ xuống bên phải → vào giữa, trải thành con đường từ gần tới xa */
  'years>road': (a, b, W, H) => ({ rail: [[a.right - a.w * 0.08, a.tall ? a.bottom : a.y], [W * 1.02, a.y + H * 0.06], [W * 0.98, H * 0.84], [W * 0.5, H * 0.88]], sweep: [0, 0, -1 / (62 * b.deep), 0.08], thick: 0.026 }),
  /* dấu cộng → xuống bên phải → vào giữa, chữ mở ra từ giữa */
  'plus>connect': (a, b, W, H) => ({ rail: [[a.x, a.y], [W * 1.02, a.y + (b.y - a.y) * 0.35], [W * 1.02, b.y + H * 0.04], [b.x, b.y]], ring: 1 / 3.2 }),
};
const kin = (id) => (id.startsWith('job') ? 'job' : id);

/* có đường đi cho cặp hình này không; cuộn ngược thì đi lại đúng đường đó */
export const routeOf = (from, to) => {
  const [a, b] = [kin(from), kin(to)];
  if (ROUTES[`${a}>${b}`]) return { name: `${a}>${b}`, back: false };
  return ROUTES[`${b}>${a}`] ? { name: `${b}>${a}`, back: true } : null;
};
export const chart = ({ name, back }, a, b, W, H) => ({ ...FLOW, ...(back ? ROUTES[name](b, a, W, H) : ROUTES[name](a, b, W, H)) });

/* Ma trận đưa một điểm từ khung nhìn cũ sang khung nhìn mới mà vị trí trên màn hình không đổi */
export const rebase = (out, a, b) => {
  const s = b.dist / a.dist, A = a.view, B = b.view, kx = (s * a.px) / b.px, ky = (s * a.lens) / b.lens, bx = (s * (a.x - b.x)) / b.px, by = (s * (a.y - b.y)) / b.lens;
  for (let c = 0; c < 4; c += 1) {
    const ez = A[c * 4 + 2], x = kx * A[c * 4] - bx * ez, y = ky * A[c * 4 + 1] - by * ez, z = s * ez + (c === 3 ? b.dist : 0);
    for (let r = 0; r < 3; r += 1) out[c * 4 + r] = B[r * 4] * x + B[r * 4 + 1] * y + B[r * 4 + 2] * z;
    out[c * 4 + 3] = c === 3 ? 1 : 0;
  }
  return ky; // một đơn vị cũ bằng bao nhiêu đơn vị mới
};
