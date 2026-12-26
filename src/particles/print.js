/* Đổi chữ và ảnh thật trên trang thành dữ liệu cho hạt, để hạt ghép vào khớp đúng từng nét. */

/* Vùng tô vàng của một .pf-key: có thể xuống dòng, và nền có thể chỉ phủ một phần chiều cao chữ */
const keyBoxes = (key) => {
  const style = getComputedStyle(key), fill = parseFloat(style.backgroundSize.split(' ')[1]) / 100 || 1, at = fill < 1 ? parseFloat(style.backgroundPosition.split(' ')[1]) / 100 : 0;
  return [...key.getClientRects()].map((r) => { const top = r.top + r.height * (1 - fill) * at; return [r.left, top, r.right, top + r.height * fill]; });
};

/* Từng chữ cái ở đúng chỗ trình duyệt đang đặt nó; colored: dùng màu thật của chữ */
const drawLetters = (ctx, el, box, pad = 0, colored = false) => {
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), range = document.createRange();
  while (walker.nextNode()) {
    const node = walker.currentNode;
    if (node.parentElement.closest('[data-skip]')) continue;
    const style = getComputedStyle(node.parentElement);
    ctx.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    if (colored) ctx.fillStyle = style.color;
    const { fontBoundingBoxAscent: up, fontBoundingBoxDescent: low } = ctx.measureText('A');
    for (let i = 0; i < node.length; i += 1) if (node.data[i].trim()) {
      range.setStart(node, i); range.setEnd(node, i + 1);
      const r = range.getBoundingClientRect();
      ctx.fillText(node.data[i], r.left - box.left, r.top - box.top + pad + (r.height - up - low) / 2 + up);
    }
  }
};

/* Vẽ lại từng chữ cái đúng chỗ trình duyệt đang đặt nó. .pf-key là chữ được tô vàng, data-skip là chữ nhỏ không ghép bằng hạt. */
export const readText = (el) => {
  const box = el.getBoundingClientRect(), scale = Math.min(2, 1400 / box.width), pad = box.height * 0.12;
  const w = Math.round(box.width * scale), h = Math.round((box.height + pad * 2) * scale);
  const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true }); ctx.scale(scale, scale);
  drawLetters(ctx, el, box, pad);
  const { data: px } = ctx.getImageData(0, 0, w, h);
  const keys = [el, ...el.querySelectorAll('.pf-key')].filter((key) => key.matches('.pf-key')).flatMap(keyBoxes)
    .map(([x0, y0, x1, y1]) => [x0 - box.left, y0 - box.top + pad, x1 - box.left, y1 - box.top + pad].map((v) => v * scale));
  return { px, w, h, keys, unit: 6 / w };
};

/* Ảnh dự án, cắt đúng khung như object-fit: cover */
export const readPhoto = async (src, aspect) => {
  const image = new Image(); image.src = src;
  await image.decode();
  const w = 800, h = Math.round(w / aspect), { naturalWidth: iw, naturalHeight: ih } = image, k = Math.max(w / iw, h / ih);
  const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
  canvas.getContext('2d').drawImage(image, (w - iw * k) / 2, (h - ih * k) / 2, iw * k, ih * k);
  return canvas;
};

/* Bảng logo khách hàng: vẽ lại lưới và từng logo đúng chỗ trên trang, vừa làm hình cho hạt vừa làm màu */
export const readLogos = async (el) => {
  const box = el.getBoundingClientRect(), scale = Math.min(1.4, 1200 / box.width, Math.sqrt(1.1e6 / (box.width * box.height)));
  const w = Math.round(box.width * scale), h = Math.round(box.height * scale), canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.scale(scale, scale); ctx.strokeStyle = '#d2d2d4'; ctx.lineWidth = 1.6;
  const cells = [...el.querySelectorAll('a')].map((a) => { const r = a.getBoundingClientRect(), img = a.querySelector('img'), m = img?.getBoundingClientRect(); return { x: r.left - box.left, y: r.top - box.top, w: r.width, h: r.height, src: img?.getAttribute('src'), m: m && [img.offsetLeft, img.offsetTop, img.offsetWidth, img.offsetHeight] }; });
  await Promise.allSettled(cells.map(async (c) => {
    ctx.strokeRect(c.x, c.y, c.w, c.h);
    if (!c.src) return;
    const image = new Image(); image.src = c.src; await image.decode();
    const [x, y, bw, bh] = c.m, k = Math.min(bw / image.naturalWidth, bh / image.naturalHeight), iw = image.naturalWidth * k, ih = image.naturalHeight * k;
    ctx.save(); ctx.filter = 'grayscale(1)'; ctx.drawImage(image, c.x + x + (bw - iw) / 2, c.y + y + (bh - ih) / 2, iw, ih); ctx.restore();
  }));
  const { data: px } = ctx.getImageData(0, 0, w, h);
  return { canvas, tall: (3 * h) / w, info: { px, w, h, keys: [], unit: 6 / w } };
};

/* Biểu tượng nét (lucide) trong ô */
const drawIcons = (ctx, el, box) => el.querySelectorAll('svg').forEach((svg) => {
  const r = svg.getBoundingClientRect(), style = getComputedStyle(svg);
  ctx.save(); ctx.translate(r.left - box.left, r.top - box.top); ctx.scale(r.width / 24, r.height / 24);
  ctx.strokeStyle = style.color; ctx.lineWidth = parseFloat(style.strokeWidth) || 2; ctx.lineCap = ctx.lineJoin = 'round';
  svg.querySelectorAll('path').forEach((path) => ctx.stroke(new Path2D(path.getAttribute('d'))));
  ctx.restore();
});

/* Dấu cộng ở câu hỏi: vòng đen, nét trắng, giống hệt nút lúc được chọn (glass.css) */
export const readPlus = () => {
  const size = 264, canvas = document.createElement('canvas'); canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d', { willReadFrequently: true }), fill = ctx.createLinearGradient(0, 0, 0, size);
  fill.addColorStop(0, '#050506'); fill.addColorStop(1, '#3d3d44');
  ctx.fillStyle = fill; ctx.beginPath(); ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 12; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(90, 132); ctx.lineTo(174, 132); ctx.moveTo(132, 90); ctx.lineTo(132, 174); ctx.stroke();
  return { canvas, info: { px: ctx.getImageData(0, 0, size, size).data, w: size, h: size, keys: [], unit: 6 / size } };
};

/* Các ô có nền (số liệu, hình thức làm việc, nút "Chạm để xem"): vẽ lại từng ô bo góc cùng màu chuyển, chữ và biểu tượng bên trong */
export const readBoard = (el) => {
  const box = el.getBoundingClientRect(), scale = Math.min(box.width * box.height < 40000 ? 3 : 1.4, 1200 / box.width, Math.sqrt(1.1e6 / (box.width * box.height)));
  const w = Math.round(box.width * scale), h = Math.round(box.height * scale), canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.scale(scale, scale);
  [...el.children].forEach((cell) => {
    const r = cell.getBoundingClientRect(), x = r.left - box.left, y = r.top - box.top, style = getComputedStyle(cell);
    const paint = style.backgroundImage, stops = paint.match(/rgba?\([^)]+\)/g) || ['#fff'], right = paint.startsWith('radial'); // màu toả từ góc trên phải, hoặc chéo từ góc trên trái
    const fill = ctx.createLinearGradient(right ? x + r.width : x, y, right ? x : x + r.width, y + r.height);
    stops.forEach((color, i) => fill.addColorStop(stops.length > 1 ? i / (stops.length - 1) : 0, color));
    ctx.fillStyle = fill; ctx.beginPath(); ctx.roundRect(x, y, r.width, r.height, parseFloat(style.borderTopLeftRadius) || 0); ctx.fill();
  });
  drawLetters(ctx, el, box, 0, true); drawIcons(ctx, el, box);
  const { data: px } = ctx.getImageData(0, 0, w, h);
  return { canvas, tall: (3 * h) / w, info: { px, w, h, keys: [], unit: 6 / w } };
};

/* Số khổng lồ bên đường, lấy từ chính phông chữ của trang */
export const readNumber = (digit, family) => {
  const w = 300, h = 360, canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true }); ctx.font = `600 420px ${family}`; ctx.textAlign = 'center'; ctx.fillText(digit, w / 2, 335);
  const { data } = ctx.getImageData(0, 0, w, h), on = (x, y) => data[(y * w + x) * 4 + 3] > 128, fill = [], edge = [];
  for (let y = 4; y < h - 4; y += 1) for (let x = 4; x < w - 4; x += 1) if (on(x, y)) (on(x - 4, y) && on(x + 4, y) && on(x, y - 4) && on(x, y + 4) ? fill : edge).push([(x - w / 2) / 100, (335 - y) / 100]);
  return { fill, edge };
};
