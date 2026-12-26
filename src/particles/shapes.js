/* Mỗi hình là một danh sách đích đến cho CÙNG một đàn hạt.
   Mỗi hạt: x, y, z, độ sáng (0–4), sắc (0 = trắng kem, 1 = vàng). Bán kính hình khoảng 3 đơn vị. */
import { FORK, LENGTH, NUMBERS, bend, step } from './road.js';

const TAU = Math.PI * 2;
let seed = 1;
const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-9)) * Math.cos(TAU * rnd());
const onSphere = (r) => { const y = rnd() * 2 - 1, a = rnd() * TAU, q = Math.sqrt(1 - y * y) * r; return [Math.cos(a) * q, y * r, Math.sin(a) * q]; };
const mix = (a, b, k) => a + (b - a) * k;

/* chọn phần theo trọng số, để nét lớn nhận nhiều hạt hơn nét nhỏ */
const compose = (parts) => {
  const total = parts.reduce((s, [w]) => s + w, 0);
  return () => { let at = rnd() * total; for (const [w, fn] of parts) { at -= w; if (at <= 0) return fn(); } return parts[0][1](); };
};
const line = (a, b, thick, bright, tint) => () => { const k = rnd(); return [...[0, 1, 2].map((j) => mix(a[j], b[j], k) + gauss() * thick), bright, tint]; };
const torus = (cx, cy, cz, r, thick, bright, tint) => () => { const a = rnd() * TAU, t = gauss() * thick; return [cx + Math.cos(a) * (r + t), cy + Math.sin(a) * (r + t), cz + gauss() * thick, bright, tint]; };

export const loadMask = (src) => new Promise((resolve, reject) => {
  const image = new Image();
  image.onerror = reject;
  image.onload = () => {
    const size = 320, c = document.createElement('canvas'); c.width = c.height = size;
    const ctx = c.getContext('2d', { willReadFrequently: true }); ctx.drawImage(image, 0, 0, size, size);
    const px = ctx.getImageData(0, 0, size, size).data, on = (x, y) => x >= 0 && y >= 0 && x < size && y < size && px[(y * size + x) * 4 + 3] > 60;
    const fill = [], edge = [];
    for (let y = 0; y < size; y += 1) for (let x = 0; x < size; x += 1) if (on(x, y)) {
      const p = [(x / size) * 2 - 1, 1 - (y / size) * 2];
      fill.push(p); if (!on(x - 2, y) || !on(x + 2, y) || !on(x, y - 2) || !on(x, y + 2)) edge.push(p);
    }
    resolve({ fill, edge });
  };
  image.src = src;
});

const logo = ({ mask }) => () => {
  const rim = rnd() < 0.42, set = rim ? mask.edge : mask.fill, [x, y] = set[Math.floor(rnd() * set.length)];
  const z = (rnd() * 2 - 1) * 0.42;
  return [(x + rnd() * 0.006) * 3, (y + rnd() * 0.006) * 3, z, rim ? 1.5 : 0.55, rim ? 1 : rnd() < 0.35 ? 1 : 0];
};

const magnifier = () => compose([
  [6, torus(-0.7, 0.7, 0, 1.9, 0.075, 1.3, 1)], [1.3, torus(-0.7, 0.7, 0, 1.55, 0.02, 0.8, 0)],
  [1.4, () => { const r = Math.sqrt(rnd()) * 1.5, a = rnd() * TAU; return [-0.7 + Math.cos(a) * r, 0.7 + Math.sin(a) * r, Math.sqrt(2.6 - r * r) * 0.35 * (rnd() < 0.5 ? -1 : 1), 0.4, 0]; }],
  [3, line([0.75, -0.75, 0], [2.6, -2.6, 0], 0.13, 1, 1)]
]);

const target = () => () => {
  if (rnd() < 0.07) { const p = onSphere(0.24); return [p[0], p[1], p[2] + 0.4, 2, 1]; }
  const ring = Math.floor(rnd() ** 0.7 * 5), r = 0.62 + ring * 0.56, a = rnd() * TAU, wide = (rnd() - 0.5) * 0.24;
  return [Math.cos(a) * (r + wide), Math.sin(a) * (r + wide), -ring * 0.55 + gauss() * 0.025, ring % 2 ? 0.7 : 1.05, ring % 2 ? 0 : 1];
};

/* công thức bán kính phễu phải khớp với hàm funnelR trong engine.js */
const funnelR = (u) => 0.16 + u ** 2.1 * 2.9;
const funnel = () => () => {
  const u = rnd() ** 0.75, strand = Math.floor(rnd() * 7), a = (strand / 7) * TAU + u * 5.2 + gauss() * (rnd() < 0.55 ? 0.09 : 0.5), r = funnelR(u) * (1 + gauss() * 0.02);
  return [Math.cos(a) * r, u * 6 - 3, Math.sin(a) * r, mix(1.7, 0.6, u), rnd() < mix(0.95, 0.35, u) ? 1 : 0];
};

const lattice = () => {
  const nodes = []; for (let x = -1; x < 2; x += 1) for (let y = -1; y < 2; y += 1) for (let z = -1; z < 2; z += 1) nodes.push([x * 1.65, y * 1.65, z * 1.65]);
  const edges = []; nodes.forEach((a, i) => nodes.forEach((b, j) => { if (j > i && Math.abs(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) - 1.65) < 0.01) edges.push([a, b]); }));
  return () => {
    if (rnd() < 0.55) { const n = Math.floor(rnd() * nodes.length), c = nodes[n], p = onSphere(n === 13 ? 0.62 : 0.27); return [p[0] + c[0], p[1] + c[1], p[2] + c[2], n === 13 ? 1.5 : 0.95, n % 2 ? 1 : 0]; }
    const [a, b] = edges[Math.floor(rnd() * edges.length)]; return line(a, b, 0.016, 0.6, 0)();
  };
};

/* bốn mảnh logo tách rời, đúng vị trí của bốn ô chữ */
const PART_AT = [[-0.76, 0.58], [0.76, 0.58], [-0.76, -0.58], [0.76, -0.58]];
const parts = ({ masks, cells = [] }) => {
  /* khung bao của từng mảnh, để đặt đúng giữa ô và cả bốn cùng một tỉ lệ */
  const frames = masks.map(({ fill }) => {
    let x0 = 1, x1 = -1, y0 = 1, y1 = -1;
    fill.forEach(([x, y]) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); });
    return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0 };
  });
  const own = cells.length === 4, scale = own ? Math.min(...cells.map((c, i) => Math.min(c.w / frames[i].w, c.h / frames[i].h))) * 0.84 : 0.93;
  const spot = PART_AT.map(([x, y], i) => (own ? [cells[i].x - frames[i].x * scale, cells[i].y - frames[i].y * scale] : [x * 3, y * 3]));
  return () => {
      const i = Math.floor(rnd() * 4), rim = rnd() < 0.42, set = rim ? masks[i].edge : masks[i].fill, [x, y] = set[Math.floor(rnd() * set.length)];
    return [x * scale + spot[i][0], y * scale + spot[i][1], (rnd() * 2 - 1) * 0.2, rim ? 1.2 : 0.5, rim ? 1 : rnd() < 0.35 ? 1 : 0];
  };
};

/* ba lớp cầu lồng nhau: một thông điệp, nhiều kênh */
const shells = () => () => {
  const k = rnd(), i = k < 0.16 ? 0 : k < 0.45 ? 1 : 2, r = [0.85, 1.9, 2.95][i];
  let p = onSphere(r);
  if (rnd() < 0.6) { const lat = Math.round((p[1] / r) * 7) / 7, q = Math.sqrt(Math.max(0, 1 - lat * lat)), a = rnd() * TAU; p = [Math.cos(a) * q * r, lat * r + gauss() * 0.012, Math.sin(a) * q * r]; }
  return [...p, [1.5, 0.8, 0.5][i], i === 1 ? 0 : 1];
};

/* điểm trong một khung bo góc, hoặc chỉ trên viền */
const panel = (w, h, r, rim) => {
  if (!rim) for (;;) { const x = (rnd() - 0.5) * w, y = (rnd() - 0.5) * h; if (Math.hypot(Math.max(0, Math.abs(x) - w / 2 + r), Math.max(0, Math.abs(y) - h / 2 + r)) < r) return [x, y]; }
  const a = w - 2 * r, b = h - 2 * r, at = rnd() * (2 * (a + b) + TAU * r), side = rnd() < 0.5 ? -1 : 1;
  if (at < 2 * a) return [at / 2 - a / 2, (side * h) / 2];
  if (at < 2 * (a + b)) return [(side * w) / 2, (at - 2 * a) / 2 - b / 2];
  const t = rnd() * TAU, x = Math.cos(t), y = Math.sin(t);
  return [(Math.sign(x) * a) / 2 + x * r, (Math.sign(y) * b) / 2 + y * r];
};
/* con đường: hai mép sáng, mặt đường, số 1, 2, 3 đứng bên đường, rồi tách thành ba lối dẫn tới ba cánh cổng.
   bare: chỉ còn mặt đường, dùng khi ba cánh cổng đã thành ba thẻ */
const road = ({ cells, stacked, wide, deep, eye, numbers }, n, bare = false) => () => {
  const k = bare ? 0.28 + rnd() * 0.42 : rnd(), s = rnd() * (LENGTH + 5) - 5, lane = Math.floor(rnd() * 3);
  const middle = bend(s) * wide + (s > FORK && !stacked ? cells[lane].x * step(FORK, LENGTH - 3, s) : 0), j = () => gauss() * 0.011 * wide;
  if (k < 0.28) {
    const i = Math.floor(rnd() * 3), rim = rnd() < 0.55, set = numbers[i][rim ? 'edge' : 'fill'], [x, y] = set[Math.floor(rnd() * set.length)], size = stacked ? 0.66 : 1.15;
    return [(bend(NUMBERS[i]) + (i === 1 ? -1 : 1) * (stacked ? 1.25 : 2.9) + x * size) * wide + j(), (0.12 + y * size) * wide + j(), (-NUMBERS[i] + (rnd() - 0.5) * 0.5) * deep, rim ? 1.5 : 0.85, rim ? 1 : 0];
  }
  if (k < 0.5) return [middle + (rnd() < 0.5 ? -0.92 : 0.92) * wide + j(), j(), -s * deep, 1.25, 1];
  if (k < 0.64) return [middle + (rnd() - 0.5) * 1.8 * wide, -0.02 * wide, -s * deep, 0.42, 0];
  if (k < 0.7) { const x = (rnd() < 0.5 ? -1 : 1) * (1.4 + rnd() ** 1.6 * 13); return [middle + x * wide, (-0.05 + 0.2 * Math.sin(x * 1.3 + s * 0.7) * Math.min(1, Math.abs(x) * 0.12)) * wide, -s * deep, 0.32, 0]; }
  if (k < 0.985) { const i = Math.floor(rnd() * 3), c = cells[i], rim = rnd() < 0.55, [x, y] = panel(c.w, c.h, 0.13, rim); return [c.x + x + j(), c.y + eye + y + j(), -LENGTH * deep + j(), rim ? 1.1 : 0.42, i ? 0 : 1]; }
  return [(rnd() - 0.5) * 26 * wide, rnd() * 7 * wide, -rnd() * 82 * deep, 0.5, rnd() < 0.3 ? 1 : 0];
};

/* ---------- Hình "in": hạt xếp kín thành chữ hoặc ảnh thật ----------
   Khung chữ/ảnh luôn rộng 6 đơn vị. Độ sáng 3.9 là dấu hiệu hạt in. */
const SOLID = 3.9;
const shuffled = (n) => { const a = new Uint32Array(n); for (let i = 0; i < n; i += 1) a[i] = i; for (let i = n - 1; i > 0; i -= 1) { const j = Math.floor(rnd() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; };

/* px: ảnh chụp dòng chữ (RGBA); keys: các ô tô vàng; unit: 1 điểm ảnh = bao nhiêu đơn vị.
   Sắc: 0 = màu chữ, 0.5 = chữ nằm trên ô vàng (luôn đen), 1 = ô vàng */
const text = (info, all) => {
  let scouts = info.scouts || 0; const tall = (3 * info.h) / info.w, flank = 6 - 2 * tall;
  const n = info.road ? all * 0.8 : all, ground = info.road && road(info.road, all, true);
  const { px, w, h, unit, keys } = info, spots = [], tints = [];
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
    const at = y * w + x, solid = px[at * 4 + 3] > 120, key = keys.some((k) => x >= k[0] && x < k[2] && y >= k[1] && y < k[3]);
    if (solid || key) { spots.push(at); tints.push(solid ? (key ? 0.5 : 0) : 1); }
  }
  const order = shuffled(spots.length);
  info.dot = Math.sqrt(spots.length / n) * unit;
  let i = 0;
  return () => {
    if (ground && rnd() < 0.2) return ground();
    if (scouts > 0) { // hạt đưa tin: x, y nằm trên mép nút bo tròn, z là hướng đi ra
      scouts -= 1;
      if (rnd() * (flank + Math.PI * tall) < flank) { const up = rnd() < 0.5 ? 1 : -1; return [(rnd() - 0.5) * flank, up * tall, (up * Math.PI) / 2, 3.5, 0]; }
      const a = (rnd() - 0.5) * TAU; return [Math.sign(Math.cos(a)) * (flank / 2) + Math.cos(a) * tall, Math.sin(a) * tall, a, 3.5, 0];
    }
    if (!spots.length) return [0, 0, 0, 0, 0];
    const pick = order[i % order.length], at = spots[pick]; i += 1;
    return [((at % w) + rnd() - w / 2) * unit, (h / 2 - Math.floor(at / w) - rnd()) * unit, 0, SOLID, tints[pick]];
  };
};

/* lưới kín một khung ảnh; màu lấy từ ảnh ngay trên GPU. salt: hai lớp xáo khác nhau để đổi ảnh thì hạt phải bay */
const photo = (info, n) => {
  for (let k = 0; k < info.salt * 7; k += 1) rnd();
  const tall = 3 / info.aspect, cols = Math.max(1, Math.floor(Math.sqrt(n * info.aspect))), rows = Math.max(1, Math.floor(n / cols));
  const spots = [], round = 0.216, corner = (v, half) => Math.max(0, Math.abs(v) - half + round); // bốn góc bo như ảnh thật
  for (let r = 0; r < rows; r += 1) for (let c = 0; c < cols; c += 1) { const x = ((c + 0.5) / cols) * 6 - 3, y = tall - ((r + 0.5) / rows) * 2 * tall; if (Math.hypot(corner(x, 3), corner(y, tall)) <= round) spots.push([x, y]); }
  const order = shuffled(spots.length);
  info.dot = 6 / cols;
  let i = 0;
  return () => {
    const [x, y] = spots[order[i % order.length]]; i += 1;
    return [x, y, 0, SOLID, 0];
  };
};

const MAKERS = { logo, target, funnel, lattice, shells, magnifier, parts, road, text, photo };

/* Hạt đang ở cánh cổng nào thì thành điểm in ngay tại đó: cổng đặc dần lại thành thẻ chứ không tan ra rồi ghép */
const settle = (out, n, info) => {
  const from = build('road', n, info), { eye, deep } = info, GRID = 160, bins = new Map();
  const bin = (x, y) => Math.floor((x + 3) * (GRID / 6)) * 1000 + Math.floor((y + 9) * (GRID / 6));
  for (let i = 0; i < n; i += 1) if (out[i * 4 + 3] >= 48) { const key = bin(out[i * 4], out[i * 4 + 1]); if (bins.has(key)) bins.get(key).push(i); else bins.set(key, [i]); }
  const gate = (i) => Math.abs(from[i * 4 + 2] + LENGTH * deep) < 0.1 * deep && from[i * 4 + 1] > 0.05 && Math.abs(from[i * 4]) <= 3.05;
  for (let i = 0; i < n; i += 1) if (gate(i)) {
    const list = bins.get(bin(from[i * 4], from[i * 4 + 1] - eye));
    let j = list?.pop();
    while (j !== undefined && j < i && gate(j)) j = list.pop(); // chỗ đó đã có chủ
    if (j === undefined || j === i) continue;
    for (let c = 0; c < 4; c += 1) { const t = out[i * 4 + c]; out[i * 4 + c] = out[j * 4 + c]; out[j * 4 + c] = t; }
  }
};

/* w gói hai số: phần nguyên là độ sáng × 16, phần lẻ là sắc */
export const build = (name, n, info) => {
  seed = 77 + name.length * 131 + (info.salt || 0) * 977;
  const next = MAKERS[name](info, n), out = new Float32Array(n * 4);
  for (let i = 0; i < n; i += 1) { const p = next(); out[i * 4] = p[0]; out[i * 4 + 1] = p[1]; out[i * 4 + 2] = p[2]; out[i * 4 + 3] = Math.floor(Math.min(3.9, p[3]) * 16) + p[4] * 0.9; }
  if (info.road) settle(out, n, info.road);
  return out;
};
