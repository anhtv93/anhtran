import { useEffect, useRef, useState } from 'react';
import { EXPERIENCES } from './content';
import { bandState, calm, clamp, geometry, onMeasure } from './geometry';
import { LEVELS, createEngine, flat } from './particles/engine';
import { loadMask } from './particles/shapes';
import { readBoard, readLogos, readNumber, readPhoto, readPlus, readText } from './particles/print';
import { END, plan, ride, stepAt } from './particles/road';
import { chart, rebase, routeOf } from './particles/trek';

/* Chỉnh nhanh: số hạt, độ sáng trên nền đen, độ đậm màu trên nền giấy, quầng sáng, độ mờ ống kính. */
const COUNT = { wide: 1024 * 448, small: 512 * 320 };
const LOOK = { gain: 0.31, ink: 1.5, bloom: 0.2, blur: 1.5, size: 0.0125 };
/* Nhịp biến hình: đứng yên → cuộn nhanh nhất. MORPH_LENGTH là độ dài một lần biến hình ở nhịp 1. */
const TEMPO = { rest: 1, slow: 2.4, fast: 5 };
const MORPH_LENGTH = 2.2;
const LENS = 3.1; // tiêu cự: số lớn = góc hẹp, ít méo
const ROAD_LENS = { wide: 2.5, tall: 1.75 }; // con đường dùng góc rộng hơn cho có chiều sâu

/* Hình 3D, gọi bằng tên trong data-shape. r, h: nửa bề ngang và nửa bề cao; mode: chuyển động riêng (hàm live trong engine).
   data-shape="text" và "photo" là hình in: hạt ghép thành chữ/ảnh thật mang data-print trong mục đó.
   "logos" và "cards" cũng vậy: bảng logo khách hàng, và nhãn số thứ tự + năm trên từng thẻ kinh nghiệm.
   Cả trang chỉ có một khối hạt: sinh ra từ logo trên menu, đi qua từng mục, kết thúc ở logo phần liên hệ. */
const SHAPES = [
  { name: 'logo', mode: 16, r: 3, h: 3, yaw: -0.3, pitch: 0.06 },
  { name: 'target', mode: 2, r: 3, h: 3, yaw: -0.55, pitch: 0.12 },
  { name: 'funnel', mode: 3, r: 3.1, h: 3.7, yaw: 0, pitch: 0.34 },
  { name: 'lattice', mode: 5, r: 2.7, h: 2.8, yaw: 0.3, pitch: 0.2 },
  { name: 'shells', mode: 9, r: 3, h: 3, yaw: 0, pitch: 0.3 },
  { name: 'magnifier', mode: 15, r: 2.9, h: 2.9, yaw: -0.35, pitch: 0.05 },
  { name: 'parts', mode: 17, r: 3.1, h: 2.7, yaw: 0, pitch: 0, still: true },
  { name: 'road', mode: 18, yaw: 0, pitch: 0, road: true },
  { name: 'photo', mode: 20, yaw: 0.42, pitch: 0.05, print: true, salt: 1 }, // hai lớp ảnh dự án thay phiên nhau
  { name: 'photo', mode: 20, yaw: -0.42, pitch: 0.05, print: true, salt: 2 },
  { name: 'text', id: 'logos', mode: 20, yaw: 0, pitch: 0, print: true, pic: 2 },
  { name: 'text', id: 'stats', mode: 20, yaw: 0, pitch: 0, print: true, pic: 3 }, // bốn ô số liệu (data-board)
  { name: 'text', id: 'ways', mode: 21, road: true, yaw: 0, pitch: 0, print: true, pic: 4 }, // ba ô hình thức làm việc
  { name: 'text', id: 'more', mode: 22, yaw: 0, pitch: 0, print: true, pic: 5 }, // nút "Chạm để xem"
  { name: 'text', id: 'plus', mode: 23, yaw: 0, pitch: 0, print: true, pic: 6, salt: 5 }, // dấu cộng: hai lớp thay phiên khi bấm câu khác
  { name: 'text', id: 'plus', mode: 23, yaw: 0, pitch: 0, print: true, pic: 6, salt: 6 },
  ...['name', 'plan', 'word0', 'word1', 'word2', 'word3', 'services', 'experience', 'years', 'connect', ...EXPERIENCES.map((_, i) => `job${i}`)].map((id) => ({ name: 'text', id, mode: 20, yaw: 0, pitch: 0, print: true })), // mỗi data-text một lớp
];
const find = (name) => SHAPES.findIndex((s) => s.name === name), textLayer = (el) => SHAPES.findIndex((s) => s.id && s.id === (el?.dataset.text || el?.dataset.board));
const PARTS = find('parts'), ROAD = find('road'), WAYS = SHAPES.findIndex((s) => s.id === 'ways'), PHOTO = find('photo'), LOGOS = PHOTO + 2, PLUS = SHAPES.findIndex((s) => s.id === 'plus'), JOB = SHAPES.findIndex((s) => s.id === 'job0');
const SCOUTS = { more: 520, plus: 150 }; // số hạt cứ ra vào quanh nút để gọi người xem bấm
const GATE = 30; // chế độ của hình logo khi còn nằm trong menu
/* Chữ và ảnh ghép chậm hơn hình 3D một chút để kịp nhìn; ghép xong (PRINT_DONE) thì chữ, ảnh thật hiện ra thay cho hạt. */
const SPAN = 1.15, PRINT_SPAN = 1.6, PRINT_DONE = 3.05, PRINT_TEMPO = 1.7;
const WORD = { span: 0.9, done: 2.35, tempo: 4.2 }; // đổi cụm từ: gọn trong khoảng 0,6 giây
const BRISK = { span: 1, done: 2.4, tempo: 2.7, burst: 0.42 }; // nhãn thẻ, các năm, nút bấm: nằm giữa nội dung nên hạt đi nhanh và gọn
const TREK = { span: 1.75, done: 3.5, tempo: 1.9 }; // chuyến đi dài giữa hai mục (đường đi nằm ở particles/trek.js)
const SAME = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
const CHIPS = 420; // số mảnh vuông có thể bật ra khi rê hoặc chạm vào chữ

const isBrisk = (layer) => layer >= JOB || ['years', 'more', 'plus'].includes(SHAPES[layer]?.id);
const isWord = (layer) => Boolean(SHAPES[layer]?.id?.startsWith('word'));

const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

export default function Scene() {
  const ref = useRef(null);
  const [epoch, setEpoch] = useState(0); // tăng khi trình duyệt khôi phục WebGL đã mất

  useEffect(() => {
    const canvas = ref.current;
    const root = canvas.closest('.pf');
    const announce = () => { window.__pfSceneReady = true; window.dispatchEvent(new Event('pf:scene-ready')); };
    const lost = (e) => e.preventDefault();
    const restored = () => setEpoch((v) => v + 1);
    canvas.addEventListener('webglcontextlost', lost);
    canvas.addEventListener('webglcontextrestored', restored);
    const unbind = () => { canvas.removeEventListener('webglcontextlost', lost); canvas.removeEventListener('webglcontextrestored', restored); };

    const small = Math.min(window.screen.width, window.screen.height) < 700;
    const count = small ? COUNT.small : COUNT.wide;
    let engine = null;
    try { engine = createEngine(canvas, { count, wide: small ? 512 : 1024, layers: SHAPES.length, maxDpr: small ? 1.75 : 1.5 }); } catch (e) { console.error(e); }
    root.classList.toggle('pf-no-webgl', !engine);
    if (!engine) { announce(); return unbind; }

    let speed = 0, rush = TEMPO.slow;
    let disposed = false, frame = 0, sections = [], bandsOnPage = [], w = 1, h = 1;
    let active = null, lastScroll = window.scrollY, line = 0.56, held = null, heldX = 0, heldY = 0;
    let shapeA = -1, shapeB = -1, since = 0, clock = 0, last = 0, glowing = 0, settled = 0;
    const pace = { slow: 0, seen: 0, sum: 0, level: 0, first: 0, warm: 0, fixed: false }; // đo máy mạnh hay yếu
    try { pace.level = Math.min(LEVELS.length - 1, Number(sessionStorage.getItem('pf-level')) || (navigator.deviceMemory <= 4 ? 1 : 0)); } catch { /* private mode */ }
    const dots = SHAPES.map(() => 0), tones = SHAPES.map(() => 0);
    let ghost = 0, burst = 0, printed = true, words = false, brisk = false, span = SPAN, waiting = 0, shown = null, gated = false, way = 1;
    let plusAt = null, plusSlot = 0; // dấu cộng đang giữ hạt
    const resting = new Set(), brand = root.querySelector('.pf-brand img');
    const ready = new Set(), pointer = { x: 0, y: 0, sx: 0, sy: 0, heat: 0 };
    const wave = { at: [0, 0, 0], age: 9, punch: 0 }; let tapped = false, formed = false;
    const cam = { lean: 0, x: 0, y: 0, dist: 14, yaw: 0, pitch: 0, sway: 1, a: 0, lens: LENS };
    const start = root.querySelector('#start'), ways = root.querySelector('.pf-ways');
    const trip = { at: 0, plan: null, key: '', flat: false, now: new Float32Array(16), was: new Float32Array(16) }; // chuyến đi trên con đường
    let route = null, leap = false, source = null, sourceEl = null, sourceAt = null; // khối hạt đang đi từ đâu
    const drawn = { x: 0, y: 0, dist: 14, px: 1, lens: LENS, view: new Float32Array(16) }; // khung nhìn của khung hình trước
    const trek = { on: 0, sweep: [0, 0, 0, 0], pace: [0, 0], bring: new Float32Array(SAME), move: new Float32Array(SAME), zoom: 1, ball: 0, reach: 1, rail: new Float32Array(12), stage: [0, 0, 0, 0], unit: 1, thin: 1 };
    const view = new Float32Array(16), bands = new Float32Array(12);

    if (engine.soft) pace.level = LEVELS.length - 1;
    if (pace.level) engine.setLevel(pace.level);

    /* ---------- hình hạt ---------- */
    const worker = new Worker(new URL('./particles/worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data: { layer, data, dot } }) => {
      if (disposed) return;
      engine.setShape(layer, data);
      dots[layer] = dot;
      ready.add(layer);
      if (ready.size === 1) announce();
    };
    const request = (layer, info = {}) => worker.postMessage({ layer, name: SHAPES[layer].name, count, info });
    /* Bốn mảnh logo: điện thoại có ô riêng (.pf-part__slot) ngay trên từng mô tả, đổi vị trí các ô đó ra toạ độ hạt. */
    const partsAnchor = root.querySelector('.pf-parts .pf-anchor'), slots = [...root.querySelectorAll('.pf-part__slot')];
    let pieceMasks = null, partsKey = '';
    const requestParts = () => {
      if (!pieceMasks) return;
      const { r, h: tall } = SHAPES[PARTS], box = partsAnchor.getBoundingClientRect(), unit = Math.min(box.width / (2 * r), box.height / (2 * tall)) / 1.04;
      const cells = slots.map((slot) => slot.getBoundingClientRect()).filter((c) => c.height).map((c) => ({
        x: (c.left + c.width / 2 - box.left - box.width / 2) / unit, y: (box.top + box.height / 2 - c.top - c.height / 2) / unit, w: c.width / unit, h: c.height / unit,
      }));
      const key = cells.map((c) => Object.values(c).map((v) => v.toFixed(2)).join()).join('|') || 'wide';
      if (key === partsKey) return;
      partsKey = key;
      request(PARTS, { masks: pieceMasks, cells });
    };
    /* Con đường: ba cánh cổng ở cuối đường trùng khít với ba thẻ thật */
    const roadLens = () => (geometry.vw < geometry.vh ? ROAD_LENS.tall : ROAD_LENS.wide);
    const requestRoad = () => {
      if (!fonts) return;
      const box = ways.getBoundingClientRect(), unit = box.width / 6;
      if (!box.width) return;
      const cells = [...ways.children].map((el) => { const r = el.getBoundingClientRect(); return { x: (r.left + r.width / 2 - box.left) / unit - 3, y: (box.top + box.height / 2 - r.top - r.height / 2) / unit, w: r.width / unit, h: r.height / unit }; });
      const dist = (3 * roadLens() * h) / box.width, key = [dist, ...cells.flatMap(Object.values)].map((v) => v.toFixed(2)).join();
      if (key === trip.key) return;
      trip.key = key; trip.plan = plan(cells, dist);
      const family = getComputedStyle(root).fontFamily;
      trip.info = { ...trip.plan, numbers: ['1', '2', '3'].map((n) => readNumber(n, family)) };
      request(ROAD, trip.info); printKeys[WAYS] = '';
    };
    /* Chữ: chụp lại đúng nét đang có trên trang. Ảnh: chỉ cần tỉ lệ khung. Đổi cỡ màn hình thì làm lại. */
    const printKeys = {}, queue = []; let queueTimer = 0;
    let fonts = false, pictureSlot = 0, pictureKey = '', logosRun = 0;
    const aspects = {}, talls = SHAPES.map(() => 1);
    const photos = new Map(); // null = đang tải
    /* mỗi nhịp chỉ đọc một dòng chữ, để trang không khựng */
    const readNext = () => {
      const el = queue.shift();
      if (!el) return;
      if (el.isConnected && el.dataset.board) {
        const layer = textLayer(el), { canvas: sheet, tall, info } = readBoard(el);
        engine.setPicture(SHAPES[layer].pic, sheet); talls[layer] = tall; request(layer, layer === WAYS ? { ...info, road: trip.info } : { ...info, scouts: SCOUTS[SHAPES[layer].id] });
      } else if (el.isConnected) request(textLayer(el), readText(el));
      queueTimer = window.setTimeout(readNext, 40);
    };
    const requestPrints = () => {
      if (!fonts) return;
      root.querySelectorAll('[data-text], [data-board]').forEach((el) => {
        const layer = textLayer(el), box = el.getBoundingClientRect(), key = [box.width, box.height].map(Math.round).join() + el.textContent;
        if (!box.width || printKeys[layer] === key) return;
        printKeys[layer] = key;
        tones[layer] = 'swap' in el.dataset ? 2 : el.closest('[data-dark]') || parseInt(getComputedStyle(el).color.slice(4), 10) > 128 ? 1 : 0; // 2: thẻ vàng, ô đen chữ vàng
        if (!queue.includes(el)) queue.push(el);
      });
      clearTimeout(queueTimer); readNext();
      [['.pf-project-card .pf-media', PHOTO]].forEach(([selector, base]) => {
        const node = root.querySelector(selector);
        if (!node?.offsetHeight) return;
        const aspect = node.offsetWidth / node.offsetHeight, key = aspect.toFixed(2);
        if (printKeys[base] === key) return;
        if (base === PHOTO) root.style.setProperty('--ar', key);
        printKeys[base] = key; aspects[base] = aspect; pictureKey = '';
        [base, base + 1].forEach((layer) => { talls[layer] = 3 / aspect; request(layer, { aspect, salt: SHAPES[layer].salt }); });
      });
      const logos = root.querySelector('.pf-logos'), size = logos && [logos.offsetWidth, logos.offsetHeight, logos.childElementCount].join();
      if (!logos || printKeys.logos === size) return;
      printKeys.logos = size;
      const run = logosRun += 1;
      window.setTimeout(() => readLogos(logos).then(({ canvas: sheet, tall, info }) => {
        if (disposed || run !== logosRun) return;
        engine.setPicture(2, sheet); talls[LOGOS] = tall; request(LOGOS, info);
      }), 400);
    };
    /* Ảnh đang xem dùng lớp hạt nào: hai lớp thay phiên để ảnh cũ chảy sang ảnh mới. Ảnh chưa tải xong thì giữ ảnh cũ. */
    const pickPicture = (base, src, near) => {
      const aspect = aspects[base], name = (file) => `${file}@${aspect}`, key = name(src);
      if (!aspect) return -1;
      [src, ...near].forEach((file) => {
        if (!file || photos.has(name(file))) return;
        photos.set(name(file), null);
        readPhoto(file, aspect).then((image) => photos.set(name(file), image), () => {});
      });
      if (key !== pictureKey) {
        const image = photos.get(key), next = 1 - pictureSlot;
        if (!image || !ready.has(base + next)) return -1;
        engine.setPicture(next, image);
        pictureSlot = next; pictureKey = key;
      }
      return base + pictureSlot;
    };
    /* Trong mục này hạt đang là gì: { target: phần tử thật, layer: lớp hạt } */
    const lookUp = (section, kind, vh) => {
      if (kind === 'photo') {
        const card = section.querySelector('.pf-project-card.is-active'), src = card?.dataset.photo, target = card?.querySelector('[data-print]');
        if (!card) return { layer: -1 };
        if (!src) return { target, layer: textLayer(target) }; // thẻ "xem toàn bộ": hạt ghép thành nút bấm
        return { target, layer: pickPicture(PHOTO, src, [card.nextElementSibling, card.nextElementSibling?.nextElementSibling, card.previousElementSibling].map((c) => c?.dataset.photo)) };
      }
      if (kind === 'cards') {
        const cards = [...section.querySelectorAll('.pf-stack-card')];
        let i = cards.length - 1;
        while (i > 0 && cards[i].getBoundingClientRect().top > vh * 0.55) i -= 1;
        const target = cards[i].querySelector('[data-text]');
        return { target, layer: textLayer(target) }; // hạt chạy từ nhãn thẻ này sang nhãn thẻ kế
      }
      if (kind === 'road') { // tới cuối đường thì ba cánh cổng đặc lại thành ba thẻ
        if (!trip.plan) return { layer: -1 };
        return trip.flat || trip.at > END - (shapeB === WAYS ? 5 : 1.6) ? { target: ways, layer: WAYS } : { layer: ROAD };
      }
      if (kind === 'faq') { // dấu cộng đầu tiên, rồi tới dấu cộng của câu vừa bấm
        const item = section.querySelector('details[open]'), next = item ? item.querySelector('summary svg') : plusAt?.isConnected ? plusAt : section.querySelector('summary svg');
        if (next !== plusAt) { if (plusAt) plusSlot = 1 - plusSlot; plusAt = next; }
        return { target: plusAt, layer: PLUS + plusSlot };
      }
      if (kind === 'logos') return { target: section.querySelector('.pf-logos'), layer: LOGOS };
      if (kind === 'text') { const target = section.querySelector('.is-live[data-print], [data-print]:not(.pf-rotor *)'); return { target, layer: textLayer(target) }; }
      return { layer: find(kind) };
    };
    document.fonts.ready.then(() => { if (disposed) return; fonts = true; requestParts(); requestRoad(); requestPrints(); });
    Promise.allSettled([loadMask('/assets/logo-mark.webp'), Promise.all([1, 2, 3, 4].map((i) => loadMask(`/assets/logo-part-${i}.webp`)))]).then(([mark, pieces]) => {
      if (disposed) return;
      if (mark.value) request(0, { mask: mark.value });
      if (pieces.value) { pieceMasks = pieces.value; requestParts(); }
      for (let i = 1; i < PARTS; i += 1) request(i);
      const plus = readPlus(); engine.setPicture(SHAPES[PLUS].pic, plus.canvas);
      [PLUS, PLUS + 1].forEach((layer) => { talls[layer] = 3; request(layer, { ...plus.info, scouts: SCOUTS.plus, salt: SHAPES[layer].salt }); });
    });

    const collect = () => {
      sections = geometry.blocks.filter((b) => b.shape);
      bandsOnPage = [];
      geometry.blocks.filter((b) => b.dark).forEach(({ top, bottom }) => {
        const before = bandsOnPage[bandsOnPage.length - 1];
        if (before && top - before.bottom < 4) before.bottom = Math.max(before.bottom, bottom); else bandsOnPage.push({ top, bottom });
      });
      trip.flat = calm() || getComputedStyle(start.firstElementChild).position !== 'sticky';
      if (w !== canvas.clientWidth || h !== canvas.clientHeight) { w = canvas.clientWidth || 1; h = canvas.clientHeight || 1; engine.resize(); }
      requestParts();
      requestRoad();
      requestPrints();
    };
    const stopMeasure = onMeasure(collect);

    const draw = (time) => {
      frame = requestAnimationFrame(draw);
      const raw = (time - (last || time)) / 1000, dt = Math.min(1 / 30, Math.max(raw, 1 / 240));
      last = time;
      if (document.hidden || !sections.length || document.documentElement.classList.contains('pf-intro')) return;
      const still = calm(), ease = (rate) => (still ? 1 : 1 - Math.exp(-rate * dt));
      if (!still) clock += dt;

      /* Hình luôn thuộc về mục đang ở giữa màn hình, nhìn trước một chút theo hướng cuộn. */
      const { vh } = geometry, scroll = window.scrollY, aspect = w / h;
      const moved = (scroll - lastScroll) / vh; // số màn hình vừa cuộn qua
      lastScroll = scroll;
      if (Math.abs(moved) < 1.5) speed += (moved / dt - speed) * (1 - Math.exp(-14 * dt)); // bỏ qua cú nhảy tới mục khác
      /* cuộn càng nhanh càng nhìn xa hơn, để hình mới bắt đầu dựng trước khi nội dung tới nơi */
      const ahead = Math.min(0.2, 0.08 + Math.abs(speed) * 0.05);
      if (Math.abs(speed) > 0.02) line = 0.5 + Math.sign(speed) * ahead;
      const at = scroll + vh * line;
      sections.forEach((b) => { if (b.top <= at) active = b.el; }); // đoạn không có hình riêng (câu hỏi thường gặp) thuộc về mục ngay trên nó
      const section = active?.isConnected ? active : sections[0].el;
      /* đang ở đâu trên con đường: đuổi theo tay cuộn, nên lăn từng nấc vẫn thấy trôi liền mạch */
      const block = geometry.blocks.find((b) => b.el === start), far = trip.flat ? END : stepAt(clamp((scroll - block.top) / Math.max(1, block.bottom - block.top - vh)));
      trip.at = [shapeA, shapeB].some((i) => SHAPES[i]?.road) ? trip.at + (far - trip.at) * ease(7) : far;
      const kind = section.dataset.shape, { target, layer: picked } = lookUp(section, kind, vh), printing = Boolean(target) || !SHAPES.some((x) => x.name === kind && !x.print);
      const wanted = picked < 0 ? (shapeB < 0 ? 0 : shapeB) : picked;
      if (picked >= 0 && wanted !== shapeB && ready.has(wanted) && ready.has(0)) {
        gated = shapeB < 0; // lần đầu: khối hạt chui ra từ logo trên menu
        shapeA = gated ? 0 : shapeB; shapeB = wanted; since = gated ? -1.1 : 0;
        const print = gated || SHAPES[shapeA].print || SHAPES[shapeB].print;
        words = isWord(shapeA) && isWord(shapeB);
        brisk = isBrisk(shapeB) || (isBrisk(shapeA) && Boolean(SHAPES[shapeB].print));
        const joined = SHAPES[shapeA].road && SHAPES[shapeB].road; // đường ↔ thẻ: hạt chạy thẳng theo lối, không gom lại
        burst = joined ? 0 : words ? 0.3 : brisk ? BRISK.burst : print ? 0.9 : 0.62;
        way = speed < -0.02 ? -1 : 1; // cuộn lên thì dòng hạt cũng chảy ngược lên
        span = words ? WORD.span : brisk ? BRISK.span : print ? PRINT_SPAN : SPAN; printed = Boolean(print);
        ghost = 0;
        route = still ? null : routeOf(gated ? 'gate' : SHAPES[shapeA].id || SHAPES[shapeA].name, SHAPES[shapeB].id || SHAPES[shapeB].name);
        leap = Boolean(route);
        if (route) { words = brisk = false; burst = 0; span = TREK.span; printed = true; }
      }
      /* Biến hình tiến theo cả thời gian lẫn quãng đường cuộn: cuộn nhanh thì xong nhanh, dừng tay thì vẫn chạy nốt. */
      const done = route ? TREK.done : words ? WORD.done : brisk ? BRISK.done : PRINT_DONE, length = printed ? done : MORPH_LENGTH, morphing = since < length + (printed ? 0 : 1.5);
      const tempo = morphing ? Math.min(TEMPO.fast, (route ? TREK.tempo : words ? WORD.tempo : brisk ? BRISK.tempo : printed ? PRINT_TEMPO : TEMPO.slow) + Math.abs(speed) * (route ? 0.5 : 1.6)) : TEMPO.rest;
      rush = tempo > rush ? tempo : rush + (tempo - rush) * (1 - Math.exp(-(morphing ? 0.8 : 4) * dt));
      since += dt * rush + Math.min(0.3, Math.abs(moved)) * (route ? 0.5 : 2); // chuyến đi dài thì để mắt kịp nhìn theo
      if (still) since = 99;
      if (shapeB < 0) return;
      /* hình vừa dựng xong thì một vòng sáng nhẹ lan từ tâm */
      wave.age += dt;
      if (since < length) formed = false;
      else if (!formed) { formed = true; if (!SHAPES[shapeB].print && SHAPES[shapeB].r) Object.assign(wave, { at: [0, 0, 0], age: 0, punch: 0.4 }); }
      const look = SHAPES[wanted];

      /* .pf-anchor là ô trống trong bố cục: hình nằm gọn trong đó và cuộn cùng nó */
      const lens = look.road ? roadLens() : LENS, wasX = cam.x, wasY = cam.y;
      const goal = { x: cam.x, y: cam.y, dist: cam.dist, a: 0 };
      const wasX2 = heldX, wasY2 = heldY;
      const anchor = look.road ? ways : printing ? target : (section.querySelector('.pf-hero-screen.is-active') || section).querySelector('.pf-anchor');
      if (anchor) {
        const r = anchor.getBoundingClientRect();
        if (r.width && r.height) {
          goal.x = ((r.left + r.width / 2) / w) * 2 - 1;
          goal.y = 1 - ((r.top + r.height / 2) / h) * 2;
          const across = lens / aspect, wide = target === plusAt && anchor === plusAt ? anchor.clientWidth : r.width; // dấu cộng xoay thành dấu nhân thì khung đo phình ra, nên lấy bề ngang gốc
          goal.dist = look.print || look.road ? (3 * across) / (wide / w) : Math.max((look.r * across) / (r.width / w), (look.h * lens) / (r.height / h)) * 1.04;
          goal.a = look.print ? 1 : look.road ? clamp(((scroll + vh - block.top) / vh) * 1.8 - 0.2) : clamp(((Math.min(r.bottom, vh) - Math.max(r.top, 0)) / r.height) * 1.6 - 0.3);
          /* đi cùng ô chứa trong chính khung hình đó, nên cuộn nhanh hạt cũng không bị bỏ lại */
          if (anchor === held) { cam.x += goal.x - heldX; cam.y += goal.y - heldY; }
          heldX = goal.x; heldY = goal.y;
        }
      }
      if (leap) { // khởi hành: ghi lại khung nhìn cũ, rồi nhảy thẳng tới khung nhìn mới
        sourceEl = held; sourceAt = [wasX2, wasY2];
        source = { ...drawn, view: new Float32Array(drawn.view) };
        Object.assign(cam, { x: goal.x, y: goal.y, dist: goal.dist, lens, yaw: look.yaw, pitch: look.pitch, sway: look.print || look.road ? 0 : 1 });
      }
      held = anchor;
      if (since < length) goal.a = route ? 1 : Math.max(goal.a, 0.75); // đang bay thì vẫn thấy, không vụt tắt
      /* vừa rời chữ hay ảnh thì máy quay đứng yên một nhịp, để nó bung ra tại chỗ chứ không co lại */
      const hold = !gated && !route && SHAPES[shapeA].print && (!look.print || shapeA >= JOB) && !still ? clamp((since - (brisk ? 0.35 : 0.5)) / (brisk ? 0.5 : 0.7)) : 1;
      const hurry = Math.min(3, rush);
      ['x', 'y', 'dist'].forEach((k) => { cam[k] += (goal[k] - cam[k]) * ease(4.5 * hurry * hold); });
      cam.lens += (lens - cam.lens) * ease(4.5 * hurry * hold); if (Math.abs(lens - cam.lens) < 0.002) cam.lens = lens;
      const px = cam.lens / aspect;
      cam.a += (goal.a - cam.a) * ease(7 * hurry);
      const settle = look.print && since > 1.25; // ảnh nghiêng lúc đang ghép, phẳng lại khi gần xong
      cam.yaw += ((settle ? 0 : look.yaw) - cam.yaw) * ease((settle ? 5 : 2.6) * hurry);
      cam.pitch += ((settle ? 0 : look.pitch) - cam.pitch) * ease((settle ? 5 : 2.6) * hurry);
      cam.lean += (Math.max(-3, Math.min(3, speed)) * 0.07 - cam.lean) * ease(6); // hình ngả theo đà cuộn
      cam.sway += ((look.print || look.road ? 0 : look.still ? 0.12 : 1) - cam.sway) * ease((look.print || look.road ? 5 : 2.6) * hurry);

      /* Hạt đã vào đúng chỗ: hiện chữ/ảnh thật, sắc nét, rồi hạt mờ đi. Rời đi thì ngược lại.
         Nếu hạt không tới được (ảnh lỗi, máy quá chậm) thì sau 2,5 giây vẫn hiện nội dung. */
      const print = target;
      if (shown && shown !== print) {
        if (shown.dataset.print === 'stay') resting.add(shown); else shown.classList.remove('is-formed');
        shown = null;
      }
      resting.forEach((el) => { if (el === print) { resting.delete(el); return; } const r = el.getBoundingClientRect(); if (!el.isConnected || r.bottom < 0 || r.top > vh) { el.classList.remove('is-formed'); resting.delete(el); } });
      if (section !== start && scroll > block.bottom - vh * 1.02 && scroll < block.bottom && !resting.has(ways)) { ways.classList.add('is-formed'); resting.add(ways); } // lướt nhanh qua thì ba thẻ vẫn hiện
      if (section === start && !target) { ways.classList.remove('is-formed'); resting.delete(ways); } // cuộn ngược về đường: thẻ lại tan thành cổng
      waiting = print && !shown ? waiting + dt : 0;
      const arrived = picked === shapeB && since >= done && Math.abs((cam.dist / goal.dist) * (lens / cam.lens) - 1) < 0.004 && Math.abs(cam.x - goal.x) + Math.abs(cam.y - goal.y) < 0.004 && Math.abs(cam.yaw) < 0.012;
      if (print && !shown && (arrived || waiting > 4)) { shown = print; shown.classList.add('is-formed'); }
      if (shown && since > done) ghost = Math.min(1, ghost + dt * 2.2);
      else if (picked < 0 && printing) ghost = 0;
      /* chữ tiêu đề đã ghép xong: mảnh vuông bật ra nằm trên chữ thật */
      const play = shown && shown.dataset.text && !isWord(wanted) && wanted < JOB && !still, lively = play && (pointer.heat > 0.03 || (wave.punch === 1 && wave.age < 2.5));
      const card = shapeB >= JOB;
      /* lúc chui ra thì bay trên thanh menu; giữa các thẻ kinh nghiệm thì chạy trên mặt thẻ */
      canvas.style.zIndex = gated && since < (route ? 3 : 2) && scroll < vh * 3 ? 55 : lively || (card && ghost < 1) || (route && (shapeA >= JOB || SHAPES[shapeA].id === 'stats') && since < 2.4) ? 3 : '';
      if (gated && since > 0 && !brand.dataset.sent) { brand.dataset.sent = '1'; }

      pointer.sx += (pointer.x - pointer.sx) * ease(2.5);
      pointer.sy += (pointer.y - pointer.sy) * ease(2.5);
      pointer.heat *= Math.exp(-dt * 1.6);

      /* ---------- máy quay ---------- */
      const sway = still ? 0 : cam.sway;
      const yaw = cam.yaw + (Math.sin(clock * 0.23) * 0.14 + pointer.sx * 0.16) * sway;
      const pitch = cam.pitch + (Math.sin(clock * 0.17) * 0.04 - pointer.sy * 0.08 + cam.lean) * sway;
      const Z = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)], X = [Math.cos(yaw), 0, -Math.sin(yaw)], Y = cross(Z, X);
      view.set([X[0], Y[0], Z[0], 0, X[1], Y[1], Z[1], 0, X[2], Y[2], Z[2], 0, 0, 0, -cam.dist, 1]);
      const hx = ((pointer.x - cam.x) * cam.dist) / px, hy = ((pointer.y - cam.y) * cam.dist) / cam.lens;
      const unit = (2 * cam.dist) / (px * w), door = brand.getBoundingClientRect(); // 1 điểm ảnh = bao nhiêu đơn vị
      const gx = (door.left + door.width / 2 - ((cam.x + 1) / 2) * w) * unit, gy = (((1 - cam.y) / 2) * h - door.top - door.height / 2) * unit;
      const gate = [...[0, 1, 2].map((k) => X[k] * gx + Y[k] * gy), (door.width / 6) * unit];
      const hit = [0, 1, 2].map((k) => X[k] * hx + Y[k] * hy);

      /* ---------- chuyến đi: hai đầu đường cong luôn bám theo chỗ thật của hình đi và hình đến khi trang cuộn ---------- */
      const lensNow = { x: cam.x, y: cam.y, dist: cam.dist, px, lens: cam.lens, view };
      trek.move.set(SAME);
      if (route && since < done + 1) {
        const from = source, r = sourceEl?.isConnected && sourceEl.getBoundingClientRect();
        if (r && r.width) { const nx = ((r.left + r.width / 2) / w) * 2 - 1, ny = 1 - ((r.top + r.height / 2) / h) * 2; from.x += nx - sourceAt[0]; from.y += ny - sourceAt[1]; sourceAt = [nx, ny]; } else from.y += moved * 2;
        const boxOf = (c, layer) => {
          const half = SHAPES[layer].print ? talls[layer] : SHAPES[layer].h || 3, x = ((c.x + 1) / 2) * w, y = ((1 - c.y) / 2) * h, rw = (3 * c.px * w) / c.dist / 2, rh = (half * c.lens * h) / c.dist / 2;
          return { x, y, w: rw * 2, left: x - rw, right: x + rw, h: rh * 2, top: y - rh, bottom: y + rh, half, tall: half > 3, deep: trip.plan?.deep || 1 };
        };
        const a = gated ? { x: door.left + door.width / 2, y: door.top + door.height / 2 } : boxOf(from, shapeA), way2 = chart(route, a, boxOf(lensNow, shapeB), w, h);
        if (gated) { trek.bring.set(SAME); trek.unit = 1; } else trek.unit = rebase(trek.bring, from, lensNow);
        if (leap && !gated) trek.move.set(trek.bring);
        way2.rail.forEach(([x, y], i) => { const ux = (x - ((cam.x + 1) / 2) * w) * unit, uy = (((1 - cam.y) / 2) * h - y) * unit; for (let k = 0; k < 3; k += 1) trek.rail[i * 3 + k] = X[k] * ux + Y[k] * uy; });
        Object.assign(trek, { on: route.back ? 2 : 1, sweep: way2.sweep, pace: [way2.lag, way2.ring], ball: way2.ball, reach: way2.reach, zoom: Math.max(1, (unit * w) / 12), stage: [...way2.stage, way2.thick * Math.sqrt(w * h) * unit], thin: 0.3 });
      } else Object.assign(trek, { on: 0, zoom: 1, unit: 1 });
      if (!trek.on) trek.bring.set(SAME);

      if (tapped) { tapped = false; Object.assign(wave, { at: hit, age: 0, punch: 1 }); }

      trip.was.set(trip.now);
      const eye = trek.on && SHAPES[shapeA].road ? source : cam; // rời con đường: đường vẫn nằm yên theo khung nhìn cũ của nó
      if (trip.plan) ride(trip.now, trip.at, trip.plan, ((trip.plan.stacked ? 0.12 : -0.06) - eye.y) / eye.lens, still ? 0 : clock);

      /* các khối đen đang ở trên màn hình, tính bằng điểm ảnh của canvas từ dưới lên */
      const ratio = canvas.height / h;
      let used = 0;
      for (let i = 0; i < 4; i += 1) bands.set([1, 0, 0], i * 3);
      bandsOnPage.forEach((band) => {
        const { top, bottom } = band;
        if (section === start && look.road && (bottom < block.top + 4 || top > block.bottom - 4)) return; // con đường không lạc sang khối đen của mục khác
        if (used < 4 && bottom > scroll && top < scroll + h) { bands.set([(h - bottom + scroll) * ratio, (h - top + scroll) * ratio, bandState(band, scroll).side * ratio], used * 3); used += 1; }
      });

      /* chữ, ảnh thật đã thay chỗ hạt thì không còn gì để vẽ: cho máy nghỉ; nút bấm thì chỉ vẽ vài trăm hạt đưa tin */
      if (!flat(SHAPES[shapeB].mode) || (shapeA !== shapeB && since < length + 0.5 && !(gated && route) && !flat(SHAPES[shapeA].mode))) glowing = 0; else glowing += dt;
      const scouts = still ? 0 : SCOUTS[look.id] || 0;
      settled = shown && ghost >= 1 && !lively && !leap && glowing > 1 && wave.age > 2.6 && since > length + 1 ? settled + 1 : 0;
      const idle = settled > 30;
      if (!idle || scouts) engine.frame({
        bare: idle, glow: glowing < 1,
        A: shapeA, B: shapeB, mA: gated ? GATE : SHAPES[shapeA].mode, mB: SHAPES[shapeB].mode, time: clock, dt, tt: still ? 99 : since, span, burst, gate, flow: shapeA >= PLUS && shapeA <= PLUS + 1 && shapeB >= PLUS && shapeB <= PLUS + 1 ? [9 * way, 2.2] : look.print || SHAPES[shapeA].print ? [2.4 * way, words ? 0.3 : 0.62] : [3.4 * way, 0.8],
        ghost, scouts, pop: lively ? CHIPS : 0, tall: [talls[shapeA], talls[shapeB]], pics: [shapeA, shapeB].map((i) => (SHAPES[i].pic ? SHAPES[i].pic : SHAPES[i].name === 'photo' ? (i - PHOTO) % 2 : -1)), tones: [tones[shapeA], tones[shapeB]], dots: [dots[shapeA], dots[shapeB]], rush, calm: still || (gated && since < 0),
        hit: [...hit, still || isWord(wanted) || wanted === WAYS ? 0 : pointer.heat * (look.road ? 0.35 : 1)], wave: [...wave.at, wave.age], punch: still || isWord(wanted) ? 0 : wave.punch, view, proj: [px, cam.lens, cam.x, cam.y], ride: trip.now, rideWas: trip.was, deep: trip.plan?.deep || 1,
        focus: cam.dist, blur: LOOK.blur * (look.road ? 0.3 : 1), gain: (LOOK.gain * COUNT.wide) / count, fog: look.road && trip.plan ? 0.055 / trip.plan.deep : 0.09, size: LOOK.size * (trek.on ? trek.unit + (1 - trek.unit) * clamp(since / 1.6) : 1),
        trek, only: !trek.on && (SHAPES[shapeA].road || SHAPES[shapeB].road), // quanh con đường, hạt chỉ ở trong khối đen
        trail: still ? 0 : ((look.road ? 0.1 : 0.55) / hurry) ** (dt * 60), shift: leap ? [0, 0] : [(cam.x - wasX) / 2, (cam.y - wasY) / 2], // vệt mờ trôi cùng trang, không để lại bóng lặp
        bloom: LOOK.bloom, fade: cam.a, ink: LOOK.ink, bands,
      });

      Object.assign(drawn, { x: cam.x, y: cam.y, dist: cam.dist, px, lens: cam.lens }); drawn.view.set(view); leap = false;
      /* Máy chậm thì hạ dần từng nấc. Hạ ba nấc mà không nhanh hơn (vd điện thoại bật tiết kiệm pin, luôn khoá 30 hình/giây) thì trả lại như cũ. */
      if (raw < 0.5 && !idle && !pace.fixed) {
        pace.seen += 1; pace.sum += raw; if (raw > 0.021) pace.slow += 1;
        if (pace.seen === 60 || pace.sum > 1.5) {
          const mean = pace.sum / pace.seen, bad = pace.slow > pace.seen / 2;
          pace.warm = bad ? pace.warm + 1 : 0;
          if (bad && pace.warm > 1) { // bỏ qua một nhịp chậm lẻ loi lúc trang đang tải
            pace.tried = (pace.tried || 0) + 1;
            if (pace.tried === 1) { pace.first = mean; pace.base = pace.level; }
            if (pace.tried > 3 && mean > pace.first * 0.93) { pace.level = pace.base; pace.fixed = true; } else if (pace.level < LEVELS.length - 1) pace.level = Math.min(LEVELS.length - 1, pace.level + (mean > 0.045 ? 2 : 1)); else pace.fixed = true;
            engine.setLevel(pace.level);
            try { sessionStorage.setItem('pf-level', String(pace.level)); } catch { /* private mode */ }
          }
          pace.seen = pace.slow = pace.sum = 0;
        }
      }
    };

    /* Chuột và ngón tay dùng chung: nghiêng hình và rẽ hạt quanh con trỏ. */
    const point = (x, y) => { pointer.x = (x / w) * 2 - 1; pointer.y = 1 - (y / h) * 2; pointer.heat = 1; };
    const move = (e) => { if (e.pointerType !== 'touch') point(e.clientX, e.clientY); };
    const touch = (e) => point(e.touches[0].clientX, e.touches[0].clientY);
    const tap = (e) => { point(e.clientX, e.clientY); tapped = true; };
    const passive = { passive: true };
    window.addEventListener('click', tap, passive);
    window.addEventListener('pointermove', move, passive);
    window.addEventListener('touchstart', touch, passive);
    window.addEventListener('touchmove', touch, passive);
    if (import.meta.env.DEV) window.pfScene = { get info() { return { ghost, burst, pictureKey, formed: shown?.className, shapeA, shapeB, since, rush, speed, ready: ready.size, resolution: engine.resolution, idle: settled > 30, glow: glowing < 1, level: pace.level, cam: { ...cam }, trip: { at: trip.at, flat: trip.flat, plan: trip.plan } }; } };
    frame = requestAnimationFrame(draw);

    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      clearTimeout(queueTimer);
      worker.terminate();
      stopMeasure();
      unbind();
      engine.dispose();
      window.removeEventListener('click', tap);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('touchstart', touch);
      window.removeEventListener('touchmove', touch);
    };
  }, [epoch]);

  return <canvas ref={ref} className="pf-scene" aria-hidden="true" />;
}
