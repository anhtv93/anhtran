/* Con đường hạt ở phần Quy trình: chỗ nào có số, chỗ nào tách lối, và máy quay đang ở đâu khi cuộn tới đâu.
   Quãng đường tính bằng "bước" (s). Bề ngang tính theo bảng ba thẻ: bảng luôn rộng 6 đơn vị. */
export const LENGTH = 78, FORK = 62, NUMBERS = [13, 31, 49];
const VIEW = 8.5; // dừng cách ba cánh cổng bấy nhiêu bước
export const END = LENGTH - VIEW;
export const step = (a, b, v) => { const k = Math.min(1, Math.max(0, (v - a) / (b - a))); return k * k * (3 - 2 * k); };
export const bend = (s) => Math.sin(s * 0.16) * 1.5 * step(0, 8, s) * (1 - step(54, 62, s));

/* cuộn được bao nhiêu phần của mục → đang ở bước nào; hai mốc sát nhau = đứng lại cho người xem đọc */
const STOPS = [[0, -4], [0.1, -1.5], [0.2, 5], [0.3, 6.4], [0.41, 22.4], [0.51, 24.2], [0.62, 40.6], [0.73, 42.3], [0.88, END], [1, END]];
export const stepAt = (p) => { for (let i = 1; i < STOPS.length; i += 1) if (p <= STOPS[i][0]) { const [a, from] = STOPS[i - 1], [b, to] = STOPS[i]; return from + (to - from) * step(a, b, p); } return END; };
/* chữ nào đang hiện: 0 = tiêu đề, 1–3 = ba bước, 4 = bước 3 dời lên trên nhường chỗ cho ba thẻ, -1 = đang đi */
export const beatAt = (p) => (p < 0.12 ? 0 : p < 0.15 ? -1 : p < 0.32 ? 1 : p < 0.37 ? -1 : p < 0.53 ? 2 : p < 0.58 ? -1 : p < 0.76 ? 3 : 4);
export const legs = (p) => [(p - 0.12) / 0.2, (p - 0.32) / 0.21, (p - 0.53) / 0.35].map((v) => Math.min(1, Math.max(0, v)));

/* cells: ba thẻ thật trên trang; dist: khoảng cách máy quay tới bảng. Từ đó ra tỉ lệ của cả con đường. */
export const plan = (cells, dist) => {
  const stacked = Math.abs(cells[0].x - cells[1].x) < 0.1, half = Math.max(...cells.map((c) => Math.abs(c.y) + c.h / 2));
  return { cells, stacked, wide: stacked ? 1.75 : 0.62, deep: dist / VIEW, eye: half + (stacked ? 0.35 : 0.12), dist };
};

/* Ma trận đưa con đường về trước máy quay đứng yên (máy quay đặt ở z = dist, nhìn vào gốc). lift: nâng đường chân trời. */
export const ride = (out, s, { wide, deep, eye, dist }, lift, time) => {
  const near = 1 - step(45, END - 1, s), x = bend(s) * wide * near, y = eye + (1.35 * wide + Math.sin(time * 0.9) * 0.035 * wide - eye) * near;
  const yaw = Math.atan2(bend(s + 7) * wide * near - x, 7 * deep), pitch = lift * near, roll = (bend(s + 2) - bend(s)) * 0.07 * near;
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll);
  /* hàng của phép xoay: quay ngang, rồi ngửa, rồi nghiêng */
  const a = [cy, 0, sy], b = [sy * sp, cp, -cy * sp], c = [-sy * cp, sp, cy * cp];
  const r = [0, 1, 2].map((i) => a[i] * cr - b[i] * sr), u = [0, 1, 2].map((i) => a[i] * sr + b[i] * cr), eyeAt = [x, y, -s * deep];
  const move = (row) => -(row[0] * eyeAt[0] + row[1] * eyeAt[1] + row[2] * eyeAt[2]);
  out.set([r[0], u[0], c[0], 0, r[1], u[1], c[1], 0, r[2], u[2], c[2], 0, move(r), move(u), move(c) + dist, 1]);
};
