import { useEffect, useMemo, useRef } from 'react';
import { calm } from './geometry';

const GLYPHS = 'ABCDEFGHIKLMNOPRSTUVXY0123456789#%&*+=/<>';
const pick = () => GLYPHS[Math.floor(Math.random() * GLYPHS.length)];

/* Chữ xáo trộn rồi ổn định dần từ trái sang phải. Chữ thật giữ nguyên bề rộng nên bố cục không nhảy. */
export default function Scramble({ text }) {
  const ref = useRef(null);
  const lines = useMemo(() => text.normalize('NFC').split('\n').map((line) => line.split(' ')), [text]);

  useEffect(() => {
    if (calm()) return undefined;
    const node = ref.current;
    const chars = [...node.querySelectorAll('[data-c]')];
    let timer = 0, shown = false, settled = chars.length;
    const settle = () => { clearInterval(timer); chars.forEach((c) => c.classList.remove('is-noise')); settled = chars.length; };
    const play = () => {
      const start = performance.now(), step = Math.min(24, 620 / Math.max(1, chars.length));
      chars.forEach((c) => { c.dataset.g = pick(); c.classList.add('is-noise'); });
      settled = 0;
      clearInterval(timer);
      timer = window.setInterval(() => {
        const until = Math.min(chars.length, Math.floor((performance.now() - start - 120) / step));
        for (; settled < until; settled += 1) chars[settled].classList.remove('is-noise');
        for (let i = settled; i < chars.length; i += 1) chars[i].dataset.g = pick();
        if (settled >= chars.length) clearInterval(timer);
      }, 55);
    };
    const watcher = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && !shown) play();
      if (!entry.isIntersecting) settle();
      shown = entry.isIntersecting;
    }, { threshold: 0.3 });
    watcher.observe(node);
    return () => { watcher.disconnect(); settle(); };
  }, [lines]);

  return (
    <span ref={ref} className="pf-scramble">
      <span className="pf-sr">{text.replace(/\n/g, ' ')}</span>
      <span aria-hidden="true">
        {lines.map((words, l) => (
          <span className="pf-scramble__line" key={l}>
            {words.map((word, w) => (
              <span key={w}><span className="pf-scramble__word">{[...word].map((c, i) => <span data-c key={i}>{c}</span>)}</span>{w < words.length - 1 ? ' ' : ''}</span>
            ))}
          </span>
        ))}
      </span>
    </span>
  );
}
