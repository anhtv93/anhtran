import { useEffect } from 'react';
import { calm, clamp, geometry, measure, onMeasure, pageTop } from './geometry';
import { beatAt, legs } from './particles/road';
import { NAV_BY_SECTION, SECTION_PATH_BY_ID } from './routes';

const HERO_SHAPES = ['text', 'logo', 'parts']; // tên → logo → bốn phần logo
const two = (n) => String(n).padStart(2, '0');

/* Mọi thay đổi theo thanh cuộn nằm ở đây. Trang luôn cuộn tự nhiên, không bị can thiệp.
   Mỗi khung hình: đọc vị trí trước, ghi sau, và chỉ ghi vào phần tử đang ở trên màn hình. */
export default function useScrollStory(deps) {
  useEffect(() => {
    const el = document.querySelector('.pf');
    const $ = (s) => el.querySelector(s);
    const $$ = (s) => [...el.querySelectorAll(s)];
    const touch = window.matchMedia('(hover: none)').matches;

    const bar = $('.pf-bar'), header = $('.pf-header'), nav = $('.pf-nav');
    const numbers = $$('[data-section-no]'), say = $('.pf-say'), words = $$('.pf-say span');
    const cards = $$('.pf-stack-card'), stack = $('.pf-stack'), shades = $$('.pf-stack-card__shade');
    const insights = $('.pf-insights'), insightBody = $('.pf-insights__body'), grid = $('.pf-insights__grid'), slots = $$('.pf-insight-slot');
    const hero = $('.pf-hero-journey'), screens = $$('[data-hero-screen]'), parts = $$('[data-hero-part]'), partCount = $('[data-hero-part-count]');
    const pin = $('.pf-project-pin'), cases = $$('[data-project-index]'), counter = $('.pf-project-pin__counter');

    const road = $('#start'), legBars = $$('.pf-road__legs i');

    let frame = 0, urlTimer = 0;
    let scrolled = false; // giữ nguyên deep link (vd /contact) cho đến khi trang thật sự cuộn
    let activePath = '/', activeEl = null, litWords = -1, part = -1;
    let easeFrame = 0, easeTime = 0;
    const eased = new Map(); // giá trị đang trễ nhẹ theo tay cuộn
    let place = {}, drifts = [], focusables = [];

    const box = (node) => { const top = node ? pageTop(node) : 0; return { top, height: node ? node.offsetHeight : 1 }; };
    const remeasure = () => {
      cards.forEach((card) => card.style.setProperty('--h', `${card.offsetHeight}px`)); // thẻ mở rộng cao hơn màn hình thì ghim theo mép dưới
      place = { say: box(say), sentence: box(say.parentElement.querySelector('.pf-rotor')), hero: box(hero), pin: box(pin), stack: box(stack), road: box(road), insights: box(insights), grid: box(grid), cards: cards.map((card) => card.offsetHeight), slots: slots.map((slot) => ({ x: slot.offsetLeft, y: slot.offsetTop })) };
      drifts = $$('[data-slide]').map((node) => ({ node, ...box(node), x: +node.dataset.slide || 0 }));
      /* màn cảm ứng không có hover: phần tử đi qua giữa màn hình sẽ tự sáng lên như khi rê chuột */
      focusables = touch ? $$('[data-focus]').map((node) => ({ node, ...box(node), on: node.classList.contains('is-near') })) : [];
      request();
    };

    const syncUrl = () => {
      if (window.location.pathname === activePath) return;
      try { window.history.replaceState(window.history.state, '', activePath + window.location.search); } catch { /* sandboxed preview */ }
    };

    const setActive = (section) => {
      if (section === activeEl) return;
      activeEl = section;
      const { sectionNumber = '00' } = section.dataset;
      const menuPath = SECTION_PATH_BY_ID[NAV_BY_SECTION[sectionNumber]];
      let current = null;
      nav.querySelectorAll('a').forEach((link) => {
        if (link.getAttribute('href') === menuPath) { link.setAttribute('aria-current', 'location'); current = link; } else link.removeAttribute('aria-current');
      });
      const pill = nav.querySelector('.pf-nav__pill');
      const shown = current && !current.classList.contains('pf-nav__cta');
      pill.style.opacity = shown ? 1 : 0;
      if (shown) { pill.style.width = `${current.offsetWidth}px`; pill.style.translate = `${current.offsetLeft}px 0`; }
      activePath = SECTION_PATH_BY_ID[section.id] || menuPath || '/';
      numbers.forEach((node) => { node.textContent = sectionNumber; });
    };

    const updateHero = (y, vh) => {
      const offset = Math.max(0, y - place.hero.top);
      if (offset > place.hero.height && part !== -1) return;
      const start = vh * 1.6, index = offset < vh * 0.6 ? 0 : offset < start ? 1 : 2;
      // bốn ý hiện hết trước khi màn hình rời đi, để người xem kịp đọc
      const revealed = index === 2 ? Math.min(3, Math.floor(clamp((offset - start) / vh) * 4)) : -1;
      if (hero.dataset.activeScreen !== String(index)) {
        hero.dataset.activeScreen = String(index);
        hero.dataset.shape = HERO_SHAPES[index];
        screens.forEach((screen, i) => { screen.classList.toggle('is-active', i === index); screen.setAttribute('aria-hidden', String(i !== index)); screen.inert = i !== index; });
      }
      if (revealed === part) return;
      part = revealed;
      parts.forEach((node, i) => { const on = i <= revealed; node.classList.toggle('is-revealed', on); node.setAttribute('aria-hidden', String(!on)); });
      partCount.textContent = `${two(Math.max(0, revealed) + 1)} / 04`;
    };

    const updateCases = (y, vh) => {
      const count = cases.length;
      const progress = clamp((y - place.pin.top) / Math.max(1, place.pin.height - vh));
      const index = Math.min(count - 1, Math.floor(progress * count));
      if (pin.dataset.active === String(index)) return;
      pin.dataset.active = String(index);
      cases.forEach((card, i) => {
        card.classList.toggle('is-active', i === index);
        card.classList.toggle('is-before', i < index);
        card.setAttribute('aria-hidden', String(i !== index));
        card.inert = i !== index;
      });
      counter.textContent = `${two(index + 1)} / ${two(count)}`;
    };

    /* Quy trình: chữ của từng bước hiện khi tới số của bước đó */
    const updateRoad = (y, vh) => {
      const { top, height } = place.road;
      if (road.dataset.beat && (y + vh < top || y > top + height)) return;
      const p = clamp((y - top) / Math.max(1, height - vh)), beat = top - y > vh * 0.3 || top + height - y < vh * 0.62 ? 'off' : String(beatAt(p)); // khối đen chưa mở hết thì chưa hiện chữ
      if (road.dataset.beat !== beat) road.dataset.beat = beat;
      legs(p).forEach((v, i) => { legBars[i].style.transform = `scaleX(${v.toFixed(3)})`; });
    };

    /* Giá trị đuổi theo đích thay vì nhảy tới: lăn chuột từng nấc vẫn thấy trôi liền mạch */
    const glide = (time) => {
      const k = 1 - Math.exp(-Math.min(0.05, (time - easeTime) / 1000 || 0.016) * 11);
      let moving = false;
      easeTime = time;
      eased.forEach((e) => {
        if (e.now.every((v, i) => v === e.to[i])) return;
        const last = e.now.every((v, i) => Math.abs(e.to[i] - v) < 0.0008);
        e.now = last ? e.to : e.now.map((v, i) => v + (e.to[i] - v) * k);
        moving = moving || !last;
        e.paint(e.now);
      });
      easeFrame = moving ? requestAnimationFrame(glide) : 0;
    };
    const ease = (key, to, paint) => {
      const e = eased.get(key);
      if (!e) { eased.set(key, { now: to, to, paint }); paint(to); return; }
      e.to = to; e.paint = paint;
      if (!easeFrame && to.some((v, i) => v !== e.now[i])) { easeTime = performance.now(); easeFrame = requestAnimationFrame(glide); }
    };
    const smooth = (v) => { const k = clamp(v); return k * k * (3 - 2 * k); };

    /* Thẻ kinh nghiệm: thẻ bị đè lùi về sau và tối dần, thẻ mới ngửa nhẹ rồi dựng thẳng lên */
    const updateStack = (y, vh, still) => {
      if (y + vh < place.stack.top || y > place.stack.top + place.stack.height) return;
      const tops = cards.map((card) => card.getBoundingClientRect().top); // gốc biến hình ở mép trên nên số đo không lệch
      let depth = 0;
      for (let i = cards.length - 1; i >= 0; i -= 1) {
        const card = cards[i], shade = shades[i];
        if (tops[i] < vh * 0.78) card.classList.add('is-in');
        if (i < cards.length - 1) depth += clamp(1 - (tops[i + 1] - tops[i] - 14) / place.cards[i]);
        if (still) continue;
        ease(card, [depth, smooth((vh - tops[i]) / (vh * 0.5))], ([d, e]) => {
          card.style.transform = d < 0.001 && e > 0.999 ? '' : `perspective(1600px) scale(${((1 - Math.min(d, 4) * 0.032) * (0.94 + e * 0.06)).toFixed(4)}) rotateX(${((1 - e) * -9).toFixed(2)}deg)`;
          shade.style.opacity = Math.min(1, d * 0.8).toFixed(3);
        });
      }
    };

    /* Ba ô insight: chụm lại như xấp bài, tách ra khi cuộn tới, thu về khi sang phần dự án */
    const updateInsights = (y, vh, still) => {
      const { insights: area, grid: g, slots: at } = place, bottom = area.top + area.height;
      if (still || y + vh < area.top || y > bottom) return;
      const column = at[1].x === at[0].x; // điện thoại: ba ô xếp dọc
      const open = smooth((y + vh * (column ? 0.92 : 0.96) - g.top) / (vh * (column ? 0.55 : 0.5)));
      const close = smooth((y + vh * 0.78 - bottom) / (vh * 0.6));
      ease(grid, [open, close], ([o, c]) => {
        slots.forEach((slot, i) => {
          const side = i - 1, a = 1 - o, fold = Math.max(a, c), home = column ? (a > c ? 0 : 2) : 1;
          const dx = (at[home].x - at[i].x) * fold * 0.8, dy = (at[home].y - at[i].y) * fold * 0.88 + (column ? 0 : Math.abs(side) * fold * 26);
          slot.style.transform = fold < 0.001 ? '' : `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px) rotate(${(side * fold * (column ? 3 : 7)).toFixed(2)}deg) scale(${(1 - a * 0.08).toFixed(4)})`;
        });
        insightBody.style.transform = c < 0.001 ? '' : `scale(${(1 - c * 0.12).toFixed(4)})`;
        insightBody.style.opacity = (1 - c * 0.72).toFixed(3);
      });
    };

    function update() {
      frame = 0;
      const y = window.scrollY, { vh, max, blocks } = geometry;
      const still = calm();
      bar.style.transform = `scaleX(${clamp(y / max).toFixed(4)})`;

      /* chữ sáng dần từ lúc câu ló lên, sáng hết khi cả câu (kể cả vế đổi chữ) sắp vào giữa màn hình, dù câu dài hay ngắn */
      const half = (place.sentence.top + place.sentence.height - place.say.top) / 2;
      const lit = still ? words.length : Math.ceil(clamp((y + vh * 0.9 - place.say.top) / (half + vh * 0.28)) * words.length);
      if (lit !== litWords) { litWords = lit; words.forEach((w, i) => w.classList.toggle('on', i < lit)); }

      if (!still) drifts.forEach(({ node, top, height, x: dx }) => {
        if (top > y + vh * 1.3 || top + height < y - vh * 0.3) return;
        const k = (top + height / 2 - y) / vh - 0.5; // 0 khi ở giữa màn hình
        node.style.translate = `${(k * dx * 100).toFixed(2)}vw 0`;
      });

      focusables.forEach((f) => {
        const middle = y + vh * 0.5, on = f.top < middle && f.top + f.height > middle;
        if (on !== f.on) { f.on = on; f.node.classList.toggle('is-near', on); }
      });

      const darkAt = (line) => blocks.some((b) => b.dark && b.top <= line && b.bottom > line);
      header.classList.toggle('is-dark', darkAt(y + 40));

      const marker = y + vh * 0.48;
      const active = blocks.find((b) => b.el.dataset.sectionTitle && b.top <= marker && b.bottom > marker);
      if (active) setActive(active.el);
      if (scrolled) { clearTimeout(urlTimer); urlTimer = window.setTimeout(syncUrl, 150); }

      updateHero(y, vh);
      updateCases(y, vh);
      updateRoad(y, vh);
      updateStack(y, vh, still);
      updateInsights(y, vh, still);
    }

    function request() { if (!frame) frame = requestAnimationFrame(update); }
    const onScroll = () => { scrolled = true; request(); };

    const reveal = new IntersectionObserver((entries) => entries.forEach((x) => {
      if (x.isIntersecting) { x.target.classList.add('in'); reveal.unobserve(x.target); }
    }), { threshold: 0.12 });
    $$('.pf-rv:not(.in)').forEach((node) => reveal.observe(node));

    delete pin.dataset.active; // danh sách thẻ vừa đổi: đánh dấu lại từ đầu
    measure();
    const stop = onMeasure(remeasure);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => { cancelAnimationFrame(frame); cancelAnimationFrame(easeFrame); clearTimeout(urlTimer); reveal.disconnect(); stop(); window.removeEventListener('scroll', onScroll); };
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps
}
