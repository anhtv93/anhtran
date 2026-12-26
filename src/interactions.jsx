/* eslint-disable react-refresh/only-export-components */
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { bandState, calm, geometry, onMeasure } from './geometry';

const readSeen = () => { try { return sessionStorage.getItem('pf-intro') === '1'; } catch { return false; } };

/* Màn đếm 0–100, mỗi phiên một lần, không bao giờ giữ người xem quá ~2,5 giây. */
export function Loader({ onDone }) {
  const [skip] = useState(() => calm() || readSeen());
  const [value, setValue] = useState(0);
  const [done, setDone] = useState(skip);
  const [gone, setGone] = useState(skip);

  useEffect(() => { if (done) { document.documentElement.classList.remove('pf-intro'); onDone(); } }, [done, onDone]);

  useEffect(() => {
    if (skip) return undefined;
    let ready = Boolean(window.__pfSceneReady), frame = 0, timer = 0, current = 0;
    const onReady = () => { ready = true; };
    window.addEventListener('pf:scene-ready', onReady);
    const start = performance.now();
    const tick = () => {
      const elapsed = performance.now() - start;
      const full = (ready && elapsed > 700) || elapsed > 2200;
      current += ((full ? 100 : 90) - current) * (full ? 0.18 : 0.04);
      if (current > 99.4) {
        setValue(100);
        setDone(true);
        try { sessionStorage.setItem('pf-intro', '1'); } catch { /* private mode */ }
        timer = window.setTimeout(() => setGone(true), 900);
        return;
      }
      setValue(Math.round(current));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(frame); clearTimeout(timer); window.removeEventListener('pf:scene-ready', onReady); };
  }, [skip]);

  if (gone) return null;
  return (
    <div className={`pf-loader${done ? ' is-done' : ''}`} aria-hidden="true">
      <span>Anh Trần Việt</span>
      <b>{String(value).padStart(3, '0')}</b>
      <i style={{ transform: `scaleX(${value / 100})` }} />
    </div>
  );
}

/* Chồng thẻ dự án: nút bấm, vuốt ngang, trackpad và phím mũi tên đều chuyển một thẻ.
   Trên điện thoại thẻ đi theo ngón tay. Cuộn dọc giữ nguyên của trình duyệt. */
export function useCaseDeck(key) {
  const goTo = useCallback((index) => {
    const pin = document.querySelector('.pf-project-pin');
    const count = Number(pin.dataset.count) || 1;
    const range = Math.max(1, pin.offsetHeight - window.innerHeight);
    const next = Math.min(count - 1, Math.max(0, index));
    const top = pin.getBoundingClientRect().top + window.scrollY + (range * (next + 0.5)) / count;
    window.scrollTo({ top, behavior: calm() ? 'instant' : 'smooth' });
  }, []);

  const step = useCallback((direction) => {
    goTo(Number(document.querySelector('.pf-project-pin').dataset.active || 0) + direction);
  }, [goTo]);

  useEffect(() => {
    const stage = document.querySelector('.pf-project-pin__stage');
    let startX = 0, startY = 0, tracking = false, card = null, sum = 0, locked = false, quiet = 0;
    const drop = () => {
      if (card) { card.classList.remove('is-dragging'); card.style.translate = ''; card.style.rotate = ''; }
      card = null;
      tracking = false;
    };
    const down = (e) => {
      tracking = e.touches.length === 1 && !e.target.closest('.pf-filter');
      if (tracking) { startX = e.touches[0].clientX; startY = e.touches[0].clientY; }
    };
    const drag = (e) => {
      if (!tracking) return;
      const dx = e.touches[0].clientX - startX, dy = e.touches[0].clientY - startY;
      if (!card) {
        if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { tracking = false; return; }
        if (Math.abs(dx) < 10 || calm()) return;
        card = stage.querySelector('.pf-project-card.is-active');
        card?.classList.add('is-dragging');
      }
      if (card) { card.style.translate = `${dx * 0.8}px 0`; card.style.rotate = `${dx * 0.02}deg`; }
    };
    const up = (e) => {
      if (!tracking) return;
      const dx = e.changedTouches[0].clientX - startX, dy = e.changedTouches[0].clientY - startY;
      drop();
      if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4) step(dx < 0 ? 1 : -1);
    };
    const wheel = (e) => {
      if (e.ctrlKey || Math.abs(e.deltaX) <= Math.abs(e.deltaY) * 1.2 || e.target.closest('.pf-filter')) return;
      e.preventDefault(); // chặn cử chỉ "quay lại trang trước" khi đang lướt thẻ
      clearTimeout(quiet);
      quiet = window.setTimeout(() => { locked = false; sum = 0; }, 180); // chờ hết quán tính trackpad
      if (locked) return;
      sum += e.deltaX;
      if (Math.abs(sum) > 50) { locked = true; step(Math.sign(sum)); }
    };
    const keys = (e) => {
      if (e.altKey || e.metaKey || e.ctrlKey || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      const r = stage.getBoundingClientRect();
      if (r.top < window.innerHeight * 0.3 && r.bottom > window.innerHeight * 0.7) step(e.key === 'ArrowRight' ? 1 : -1);
    };
    const passive = { passive: true };
    stage.addEventListener('touchstart', down, passive);
    stage.addEventListener('touchmove', drag, passive);
    stage.addEventListener('touchend', up, passive);
    stage.addEventListener('touchcancel', drop, passive);
    stage.addEventListener('wheel', wheel, { passive: false });
    window.addEventListener('keydown', keys);
    return () => {
      clearTimeout(quiet);
      stage.removeEventListener('touchstart', down);
      stage.removeEventListener('touchmove', drag);
      stage.removeEventListener('touchend', up);
      stage.removeEventListener('touchcancel', drop);
      stage.removeEventListener('wheel', wheel);
      window.removeEventListener('keydown', keys);
    };
  }, [key, step]);

  return { goTo, step };
}

/* Các khối đen nằm sau lớp hạt. Mỗi khối trồi lên như một tấm bo góc, mở rộng hết màn hình khi cuộn tới,
   rồi thu lại khi rời đi. */
export function Backdrop() {
  const ref = useRef(null);
  useEffect(() => {
    const layer = ref.current;
    let frame = 0, panels = [];
    const paint = () => {
      frame = 0;
      const y = window.scrollY, { vh } = geometry;
      panels.forEach((p) => {
        if (p.top > y + vh || p.bottom < y) return;
        const { open, stay, side } = bandState(p, y), r1 = (1 - open) * 56, r2 = (1 - stay) * 56;
        p.band.style.clipPath = `inset(0 ${side.toFixed(1)}px round ${r1.toFixed(0)}px ${r1.toFixed(0)}px ${r2.toFixed(0)}px ${r2.toFixed(0)}px)`;
      });
    };
    const layout = () => {
      const joined = [];
      geometry.blocks.filter((b) => b.dark).forEach(({ top, bottom }) => {
        const last = joined[joined.length - 1];
        if (last && top - last.bottom < 4) last.bottom = Math.max(last.bottom, bottom); // khối liền nhau thành một
        else joined.push({ top, bottom });
      });
      layer.replaceChildren(...joined.map((p) => {
        p.band = document.createElement('i');
        p.band.style.top = `${p.top}px`;
        p.band.style.height = `${p.bottom - p.top + 1}px`;
        return p.band;
      }));
      panels = joined;
      paint();
    };
    const request = () => { if (!frame) frame = requestAnimationFrame(paint); };
    const stop = onMeasure(layout);
    window.addEventListener('scroll', request, { passive: true });
    return () => { cancelAnimationFrame(frame); stop(); window.removeEventListener('scroll', request); };
  }, []);
  return <div ref={ref} className="pf-backdrop" aria-hidden="true" />;
}

/* Vế cuối của câu đổi mỗi 1,5 giây: hạt của cụm từ cũ tung lên rồi ghép thành cụm từ mới (Scene.jsx).
   Các cụm xếp chồng nhau nên kích thước không bao giờ nhảy. */
export function Rotor({ words }) {
  const ref = useRef(null);
  const [index, setIndex] = useState(0);
  useEffect(() => {
    if (calm()) return undefined;
    let timer = 0;
    const watch = new IntersectionObserver(([entry]) => {
      clearInterval(timer);
      if (entry.isIntersecting) timer = window.setInterval(() => setIndex((v) => (v + 1) % words.length), 1500);
    }, { threshold: 0.6 });
    watch.observe(ref.current);
    return () => { watch.disconnect(); clearInterval(timer); };
  }, [words]);
  /* class is-live đặt bằng tay: React viết lại className sẽ xoá mất is-formed của phần hạt */
  useLayoutEffect(() => { [...ref.current.querySelectorAll('[data-text]')].forEach((node, i) => node.classList.toggle('is-live', i === index)); }, [index]);
  return (
    <p ref={ref} className="pf-rotor">
      <span className="pf-sr">{words.join(' ')}</span>
      {words.map((word, i) => <span aria-hidden="true" key={word}><b className="pf-key" data-print data-text={`word${i}`}>{word}</b></span>)}
    </p>
  );
}

/* Tự rê lần lượt qua từng logo, mỗi giây một logo, để người xem biết logo bấm được.
   Chỉ chạy khi bảng logo đang trên màn hình; người xem tự rê chuột hoặc bấm là tắt hẳn. */
export function useLogoTour(key) {
  const over = useRef(false);
  useEffect(() => {
    const area = document.querySelector('.pf-clients'), grid = area.querySelector('.pf-logos'), logos = [...grid.children];
    if (over.current || calm()) return undefined;
    let timer = 0, at = -1, mouse = null;
    const light = (next) => { logos[at]?.classList.remove('is-toured'); at = next; logos[at]?.classList.add('is-toured'); };
    const next = () => {
      if (grid.dataset.print && !grid.classList.contains('is-formed') && !document.querySelector('.pf-no-webgl')) return; // hạt chưa ghép xong bảng
      const seen = logos.map((logo) => { const r = logo.getBoundingClientRect(); return r.top > 60 && r.bottom < window.innerHeight + 8; });
      const after = seen.findIndex((ok, i) => ok && i > at);
      light(after < 0 ? seen.indexOf(true) : after); // hết bảng thì quay lại logo đầu
    };
    const watch = new IntersectionObserver(([entry]) => {
      clearInterval(timer);
      grid.classList.toggle('is-touring', entry.isIntersecting);
      if (entry.isIntersecting) timer = window.setInterval(next, 1000); else light(-1);
    }, { rootMargin: '-25% 0px' });
    const stop = () => { watch.disconnect(); clearInterval(timer); light(-1); grid.classList.remove('is-touring'); window.removeEventListener('pointermove', move); area.removeEventListener('click', quit); grid.removeEventListener('focusin', quit); };
    const quit = () => { over.current = true; stop(); };
    /* cuộn trang làm logo trôi qua dưới con trỏ đứng yên: chưa phải là chủ động rê chuột */
    function move(e) {
      if (e.pointerType === 'touch') return;
      const moved = mouse && Math.hypot(e.screenX - mouse[0], e.screenY - mouse[1]) > 1;
      mouse = [e.screenX, e.screenY];
      if (moved && grid.contains(e.target)) quit();
    }
    watch.observe(grid);
    window.addEventListener('pointermove', move, { passive: true });
    area.addEventListener('click', quit);
    grid.addEventListener('focusin', quit);
    return stop;
  }, [key]);
}

/* Chữ tách từng ký tự để có thể nảy riêng; trình đọc màn hình vẫn đọc nguyên câu.
   once: chữ chỉ có một bản trong HTML để Google không đọc lặp; khi đó thẻ tiêu đề phải có aria-label. */
export const Letters = ({ text, once }) => (
  <>
    {!once && <span className="pf-sr" data-skip>{text}</span>}
    <span aria-hidden="true">{[...text.normalize('NFC')].map((c, i) => (c === ' ' ? ' ' : <span className="pf-ch" key={i}>{c}</span>))}</span>
  </>
);

/* Rê chuột hoặc chạm vào tiêu đề: chữ gần con trỏ nảy lên thành khối nổi, thân khối màu vàng.
   Những mảnh vuông bắn ra quanh con trỏ là hạt thật, do Scene.jsx lo. */
export function useLetterPlay() {
  useEffect(() => {
    if (calm()) return undefined;
    let host = null, letters = [], frame = 0, last = 0, x = 0, y = 0, hot = false;
    const rest = (l) => { l.p = l.v = 0; l.node.style.transform = l.node.style.textShadow = ''; };
    const tick = (time) => {
      const dt = Math.min(0.032, (time - last) / 1000 || 0.016);
      last = time;
      if (!host.isConnected || !host.classList.contains('is-formed')) { letters.forEach(rest); host = null; hot = false; frame = 0; return; }
      const box = host.getBoundingClientRect();
      let moving = false;
      letters.forEach((l) => {
        const dx = (box.left + l.x - x) / l.size, dy = (box.top + l.y - y) / l.size;
        const near = hot ? Math.max(0, 1 - Math.hypot(dx, dy) / 1.35) : 0, goal = near * near * (3 - 2 * near);
        if (!goal && l.p < 0.004 && Math.abs(l.v) < 0.02) { if (l.p || l.v) rest(l); return; }
        moving = true;
        l.v += ((goal - l.p) * 190 - l.v * 15) * dt;
        l.p += l.v * dt;
        const p = Math.max(0, l.p), side = Math.max(-1, Math.min(1, dx * 1.4)), steps = Math.ceil(p * 16), shade = [];
        for (let i = 1; i <= steps; i += 1) { const k = (i / 16) * 0.17, tone = l.key ? 255 - i * 5 : 255 - i * 6; shade.push(`${(side * k).toFixed(4)}em ${(-k).toFixed(4)}em 0 rgb(${tone} ${tone} ${l.key ? tone : 0})`); }
        l.node.style.transform = `translate(${(side * p * -0.03).toFixed(4)}em, ${(p * 0.06).toFixed(4)}em) rotate(${(side * p * 8).toFixed(2)}deg) scale(${(1 + p * 0.07).toFixed(4)})`;
        l.node.style.textShadow = shade.join();
      });
      frame = moving || hot ? requestAnimationFrame(tick) : 0;
    };
    const point = (target, px, py) => {
      const el = target.closest?.('[data-text].is-formed:not(.pf-rotor *)');
      hot = Boolean(el); x = px; y = py;
      if (el && el !== host) {
        letters.forEach(rest);
        host = el;
        const box = el.getBoundingClientRect();
        letters = [...el.querySelectorAll('.pf-ch')].map((node) => { const r = node.getBoundingClientRect(); return { node, x: r.left + r.width / 2 - box.left, y: r.top + r.height / 2 - box.top, size: parseFloat(getComputedStyle(node).fontSize), key: Boolean(node.closest('.pf-key')), p: 0, v: 0 }; });
      }
      if (hot && !frame) { last = performance.now(); frame = requestAnimationFrame(tick); }
    };
    const move = (e) => { if (e.pointerType !== 'touch') point(e.target, e.clientX, e.clientY); };
    const touch = (e) => { const t = e.touches[0]; point(document.elementFromPoint(t.clientX, t.clientY) || e.target, t.clientX, t.clientY); };
    const cool = () => { hot = false; };
    const forget = () => { if (!hot) { letters.forEach(rest); host = null; letters = []; cancelAnimationFrame(frame); frame = 0; } };
    const passive = { passive: true };
    window.addEventListener('pointermove', move, passive);
    window.addEventListener('touchstart', touch, passive);
    window.addEventListener('touchmove', touch, passive);
    window.addEventListener('touchend', cool, passive);
    window.addEventListener('touchcancel', cool, passive);
    document.documentElement.addEventListener('pointerleave', cool);
    window.addEventListener('resize', forget);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('touchstart', touch);
      window.removeEventListener('touchmove', touch);
      window.removeEventListener('touchend', cool);
      window.removeEventListener('touchcancel', cool);
      document.documentElement.removeEventListener('pointerleave', cool);
      window.removeEventListener('resize', forget);
    };
  }, []);
}

/* Ảnh trong thẻ kinh nghiệm nghiêng nhẹ theo con trỏ như vật thể nổi */
export const tilt = {
  onPointerMove: (e) => {
    if (e.pointerType === 'touch' || calm()) return;
    const box = e.currentTarget.getBoundingClientRect(), { style } = e.currentTarget;
    style.setProperty('--ry', `${(((e.clientX - box.left) / box.width - 0.5) * 9).toFixed(2)}deg`);
    style.setProperty('--rx', `${((0.5 - (e.clientY - box.top) / box.height) * 7).toFixed(2)}deg`);
  },
  onPointerLeave: (e) => { e.currentTarget.style.removeProperty('--rx'); e.currentTarget.style.removeProperty('--ry'); },
};
