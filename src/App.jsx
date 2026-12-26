import { Fragment, useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowDown, ArrowDownRight, ArrowLeft, ArrowRight, ArrowUp, ArrowUpRight, Magnet, MapPin, MousePointer2, Plus } from 'lucide-react';
import AppointmentForm from './AppointmentForm';
import Scene from './Scene';
import Scramble from './Scramble';
import useScrollStory from './useScrollStory';
import { Backdrop, Letters, Loader, Rotor, tilt, useCaseDeck, useLetterPlay, useLogoTour } from './interactions';
import { calm } from './geometry';
import { NAV, SECTION_PATH_BY_ID, getSectionIdFromPath } from './routes';
import { CONTACT_ROUTES, EXPERIENCES, FAQS, INSIGHTS, MOVES, PARTNERS, PARTNER_CATEGORIES, PHASES, PROFILE_MARKERS, PROJECTS, SERVICES, STATEMENT, STATEMENT_WORDS, STATS, STEPS, WAYS } from './content';

const INSIGHT_ICONS = [MapPin, MousePointer2, Magnet]; // định vị, chuyển đổi, giữ khách
const SERVICE_SHAPES = ['target', 'funnel', 'lattice', 'shells'];
const two = (n) => String(n).padStart(2, '0');
const CATEGORIES = ['All', ...new Set(PROJECTS.map((p) => p.category))];
const TICKER_ROWS = [PARTNERS.slice(0, 18), PARTNERS.slice(18)];

const Media = ({ src, alt, sizes, print }) => {
  const [failed, setFailed] = useState(false);
  return (
    <div className="pf-media" data-print={print ? '' : undefined}>
      {!failed && <img src={src} srcSet={`${src.replace('.webp', '-800.webp')} 800w, ${src} 1400w`} sizes={sizes} alt={alt} loading="lazy" decoding="async" onError={() => setFailed(true)} />}
    </div>
  );
};

const PartnerLogo = ({ partner, i }) => {
  const [failed, setFailed] = useState(false);
  return (
    <a href={partner.link} target="_blank" rel="noopener noreferrer" data-focus style={{ '--i': i % 12 }} aria-label={`Mở câu chuyện hợp tác với ${partner.name}`} title={`${partner.name} · ${partner.category}`}>
      {failed ? <span className="pf-logo-name">{partner.name}</span> : <img src={partner.logo} alt={`Logo ${partner.name}`} loading="lazy" decoding="async" onError={() => setFailed(true)} />}
      <span className="pf-logo-open" aria-hidden="true">Xem câu chuyện <ArrowUpRight size={13} /></span>
    </a>
  );
};

/* Trang mở chương: hạt ghép thành câu lớn dàn hết bề ngang.
   lines: các dòng trên máy tính, mỗi dòng gồm các cụm sẽ tách thành dòng riêng trên điện thoại. fit: bề rộng dòng dài nhất tính bằng em [máy tính, điện thoại]. */
const Chapter = ({ id, number, eyebrow, lines, fit, description, dark = false, stagger = false, after }) => (
  <section id={id} className={`pf-plan${stagger ? ' pf-plan--stagger' : ''}`} data-shape="text" data-dark={dark ? '1' : undefined} data-section-number={number} data-section-title={eyebrow} aria-labelledby={`${id}-title`}>
    <div className="pf-plan__stage">
      <p className="pf-kicker pf-rv">{number} / {eyebrow}</p>
      <div className={after ? 'pf-rv' : 'pf-plan__print'} {...(after ? {} : { 'data-print': 'stay', 'data-text': id === 'work' ? 'plan' : id })}>
        <h2 id={`${id}-title`} style={{ '--em': fit[0], '--em-m': fit[1], '--rows': lines.length, '--rows-m': lines.flat().length }}>
          {lines.map((line, i) => <Fragment key={i}><span>{line.map((bit, k) => <Fragment key={k}><span>{typeof bit === 'string' ? <Letters text={bit} /> : bit}</span>{' '}</Fragment>)}</span>{' '}</Fragment>)}
        </h2>
      </div>
      {description && <p className="pf-plan__text pf-rv">{description}</p>}
      {after}
    </div>
  </section>
);
const Key = ({ children }) => <b className="pf-key"><Letters text={children} /></b>;

const Filter = ({ label, options, value, onChange }) => (
  <div className="pf-filter" role="group" aria-label={label}>
    {options.map(([id, text]) => <button type="button" key={id} className="pf-pill" aria-pressed={id === value} onClick={() => onChange(id)}>{text}</button>)}
  </div>
);

export default function App() {
  const [entered, setEntered] = useState(false);
  const [menu, setMenu] = useState(false);
  const [openExperience, setOpenExperience] = useState('');
  const [category, setCategory] = useState('All');
  const [showAll, setShowAll] = useState(false);
  const [partnerCategory, setPartnerCategory] = useState('All');
  const [routeId, setRouteId] = useState('hr');

  const route = CONTACT_ROUTES.find((r) => r.id === routeId);
  const projects = useMemo(() => (category === 'All' ? PROJECTS : PROJECTS.filter((p) => p.category === category)), [category]);
  const visible = showAll ? projects : projects.slice(0, 5);
  const hasMore = visible.length < projects.length;
  const frames = visible.length + (hasMore ? 1 : 0);
  const partners = partnerCategory === 'All' ? PARTNERS : PARTNERS.filter((p) => p.category === partnerCategory);

  useScrollStory([category, partnerCategory, showAll, openExperience]);
  const deck = useCaseDeck(`${category}-${showAll}`);
  useLetterPlay();
  useLogoTour(partnerCategory);
  const enter = useCallback(() => setEntered(true), []);

  const scrollTo = useCallback((id) => {
    const path = SECTION_PATH_BY_ID[id];
    if (window.location.pathname !== path) { try { window.history.pushState({}, '', path); } catch { /* sandboxed preview */ } }
    setMenu(false);
    document.documentElement.classList.remove('pf-locked');
    document.getElementById(id)?.scrollIntoView({ behavior: calm() ? 'auto' : 'smooth' });
  }, []);
  const nav = (id) => ({ href: SECTION_PATH_BY_ID[id], onClick: (e) => { e.preventDefault(); scrollTo(id); } });

  const chooseCategory = (next) => {
    setCategory(next);
    setShowAll(false);
    requestAnimationFrame(() => {
      const pin = document.querySelector('.pf-project-pin');
      window.scrollTo({ top: pin.getBoundingClientRect().top + window.scrollY, behavior: 'instant' });
    });
  };
  const openAllCases = () => {
    setShowAll(true);
    requestAnimationFrame(() => requestAnimationFrame(() => deck.goTo(5)));
  };

  useEffect(() => {
    document.documentElement.classList.toggle('pf-locked', menu);
    return () => document.documentElement.classList.remove('pf-locked');
  }, [menu]);

  useEffect(() => {
    const jump = () => document.getElementById(getSectionIdFromPath(window.location.pathname))?.scrollIntoView();
    const timer = getSectionIdFromPath(window.location.pathname) !== 'home' ? window.setTimeout(jump, 80) : 0;
    const esc = (e) => { if (e.key === 'Escape') setMenu(false); };
    const wide = window.matchMedia('(min-width: 800px)');
    const close = () => setMenu(false);
    window.addEventListener('popstate', jump);
    window.addEventListener('keydown', esc);
    wide.addEventListener('change', close);
    return () => { clearTimeout(timer); window.removeEventListener('popstate', jump); window.removeEventListener('keydown', esc); wide.removeEventListener('change', close); };
  }, []);

  return (
    <div className="pf pf-glass" data-entered={entered || undefined}>
      <Loader onDone={enter} />
      <Backdrop />
      <Scene />
      <div className="pf-bar" aria-hidden="true" />

      <header className="pf-header" data-open={menu || undefined}>
        <a className="pf-brand" aria-label="Anh Trần Việt — trang chủ" {...nav('home')}><img src="/assets/logo-mark.webp" width="32" height="32" alt="" /><span>Anh Trần Việt</span></a>
        <nav className="pf-nav" id="pf-nav" aria-label="Điều hướng chính">
          <i className="pf-nav__pill" aria-hidden="true" />
          {NAV.map(([id, label], i) => <a key={id} className={id === 'connect' ? 'pf-nav__cta' : undefined} style={{ '--i': i }} {...nav(id)}><small aria-hidden="true">{two(i + 1)}</small>{label}{id === 'connect' && <ArrowUpRight size={15} />}</a>)}
        </nav>
        <button type="button" className="pf-menu" aria-expanded={menu} aria-controls="pf-nav" onClick={() => setMenu(!menu)}><b data-section-no aria-hidden="true">00</b>{menu ? 'Đóng' : 'Menu'}</button>
      </header>

      <main>
        <section id="home" className="pf-hero-journey" data-shape="text" data-section-number="00" data-section-title="Trang chính">
          <div className="pf-hero-stage">
            <div className="pf-hero-screen pf-hero-screen--name is-active" data-hero-screen="0" aria-hidden="false">
              <h1 aria-label="Anh Trần Việt" data-print data-text="name"><span><Letters once text="ANH" /></span> <span><Letters once text="TRẦN" /></span> <span><Letters once text="VIỆT" /></span></h1>
              <p className="pf-hero-summary">Tôi giúp doanh nghiệp nhỏ và startup tăng trưởng bằng marketing: <b>làm gì, làm thế nào, làm bao nhiêu.</b></p>
              <div className="pf-hint" aria-hidden="true"><span>CUỘN ĐỂ XEM</span><b><ArrowDown size={16} /></b></div>
            </div>

            <div className="pf-hero-screen pf-hero-screen--logo" data-hero-screen="1" aria-hidden="true" inert>
              <img className="pf-hero-fallback" src="/assets/logo-mark.webp" alt="" />
              <i className="pf-anchor" aria-hidden="true" />
              <h2 className="pf-hero-line"><span><b>Làm marketing</b></span> <span><b>cho <em className="pf-mark">SME</em></b></span></h2>
              <div className="pf-hint" aria-hidden="true"><span>CUỘN ĐỂ TIẾP TỤC</span><b><ArrowDown size={16} /></b></div>
            </div>

            <div className="pf-hero-screen pf-hero-screen--parts" data-hero-screen="2" aria-hidden="true" inert>
              <div className="pf-parts-heading"><p className="pf-kicker">Ý NGHĨA LOGO</p><b data-hero-part-count>01 / 04</b></div>
              <div className="pf-parts">
                <i className="pf-anchor" aria-hidden="true" />
                <div className="pf-part" data-hero-part="0"><em className="pf-part__slot" aria-hidden="true" /><span>01 / “A” — ANH TRẦN VIỆT</span><b>Identity</b><i>Khách hàng dễ dàng nhận ra bạn</i></div>
                <div className="pf-part" data-hero-part="1"><em className="pf-part__slot" aria-hidden="true" /><span>02 / LA BÀN ĐỊNH HƯỚNG</span><b>Strategy</b><i>Xác định rõ công việc và kết quả</i></div>
                <div className="pf-part" data-hero-part="2"><em className="pf-part__slot" aria-hidden="true" /><span>03 / VECTOR TĂNG TRƯỞNG</span><b>Growth</b><i>Thêm khách, thêm đơn hàng, thêm doanh thu, thêm lợi nhuận</i></div>
                <div className="pf-part" data-hero-part="3"><em className="pf-part__slot" aria-hidden="true" /><span>04 / #FFFF00 - Màu vàng sáng tạo</span><b>Creative</b><i>Hấp dẫn để thu hút khách hàng đến và quay lại</i></div>
              </div>
              <div className="pf-hint" aria-hidden="true"><span>CUỘN ĐỂ TIẾP TỤC</span><b><ArrowDown size={16} /></b></div>
            </div>
          </div>
        </section>

        <Chapter id="work" number="01" eyebrow="CÔNG VIỆC" fit={[8.7, 5.05]} lines={[['Tôi làm', <><Key>marketing</Key><Letters text="," /></>], ['tôi không', <><Letters text="làm" /> <Key>màu</Key><Letters text="!" /></>]]} description="Tôi giúp Founder định hình thương hiệu, nghiên cứu thị trường, đánh giá nội lực, từ đó lập kế hoạch marketing và vận hành đội ngũ. Đảm bảo marketing phải đi đúng theo mục tiêu kinh doanh, có thể đo lường, tối ưu và mở rộng." />
        <section className="pf-statement" style={{ '--len': STATEMENT.length }} data-shape="text" data-section-number="01" data-section-title="Công việc">
          <p className="pf-say">{STATEMENT.split(' ').map((word, i) => <Fragment key={i}><span>{word}</span>{' '}</Fragment>)}</p>
          <Rotor words={STATEMENT_WORDS} />
          <div className="pf-tickers" aria-label="Thương hiệu đã đồng hành" role="group">
            {TICKER_ROWS.map((row, r) => (
              <div key={r} data-slide={r ? '-0.22' : '0.22'}>
                <div className="pf-ticker">{[0, 1].map((copy) => row.map((p) => <span key={`${copy}-${p.name}`} aria-hidden={copy === 1 || undefined}>{p.name}</span>))}</div>
              </div>
            ))}
          </div>
        </section>

        <section id="insights" className="pf-insights" data-shape="magnifier" data-dark="1" data-section-number="01" data-section-title="Công việc" aria-labelledby="insights-title">
          <div className="pf-wrap pf-insights__body">
            <div className="pf-insights__top">
              <div className="pf-rv">
                <p className="pf-kicker">TỪ KẾ HOẠCH ĐẾN THỰC THI</p>
                <h2 id="insights-title">Tôi có thể giúp bạn, nếu bạn đang:</h2>
              </div>
              <i className="pf-anchor" aria-hidden="true" />
            </div>
            <div className="pf-insights__grid">
              {INSIGHTS.map((item, i) => {
                const Icon = INSIGHT_ICONS[i];
                return (
                <div className="pf-insight-slot" key={item.index}>
                  <article className="pf-insight-card" data-focus>
                    <div className="pf-insight-card__top"><b>{item.index}</b><Icon className="pf-insight-card__icon" aria-hidden="true" /></div>
                    <p className="pf-insight-card__label">{item.label}</p>
                    <h3>{item.title}</h3>
                    <p>{item.body}</p>
                  </article>
                </div>
                );
              })}
            </div>
          </div>
        </section>

        <section id="works" className="pf-work" data-shape="photo" data-section-number="02" data-section-title="Dự án" aria-label="Dự án đã thực hiện">
          <div key={`${category}-${showAll}`} className="pf-project-pin" data-count={frames} style={{ height: `${100 + frames * 85}svh` }}>
            <div className="pf-project-pin__stage">
              <div className="pf-work__bar">
                <p className="pf-kicker">02 / DỰ ÁN</p>
                <Filter label="Lọc dự án" options={CATEGORIES.map((c) => [c, c])} value={category} onChange={chooseCategory} />
              </div>
              <div className="pf-project-pin__stack" aria-label="Tất cả case">
                {visible.map((p, i) => (
                  <article className="pf-project-card" key={p.image} data-project-index={i} data-photo={p.image.replace('.webp', '-800.webp')}>
                    <div className="pf-project-card__copy">
                      <div className="pf-project-card__top"><span>{p.category}</span></div>
                      <h3 data-long={p.title.length > 48 || undefined}>{p.title}</h3>
                      <p>{p.description}</p>
                      <div className="pf-project-card__footer"><span>PROJECT / {two(PROJECTS.indexOf(p) + 1)}</span><a className="pf-pill" href={p.link} target="_blank" rel="noopener noreferrer">Khám phá dự án <ArrowDownRight size={18} /></a></div>
                    </div>
                    <Media print src={p.image} alt={`Ảnh dự án: ${p.title}`} sizes="(max-width: 799px) 90vw, 56vw" />
                  </article>
                ))}
                {hasMore && (
                  <article className="pf-project-card pf-project-card--more" data-project-index={visible.length}>
                    <button type="button" aria-label={`Xem toàn bộ ${projects.length} case study`} onClick={openAllCases}>
                      <span>Xem toàn bộ</span><b><span><span><Key>{String(projects.length)}</Key> <Letters text="case" /></span> <span><Letters text="study" /></span></span> <span><Letters text="khác" /></span></b><span className="pf-more__cta" aria-hidden="true" data-print data-board="more"><i className="pf-more__go">Chạm để xem <ArrowDownRight size={24} /></i></span>
                    </button>
                  </article>
                )}
              </div>
              <div className="pf-project-pin__chrome">
                <b className="pf-project-pin__counter">01 / {two(frames)}</b>
                <button type="button" className="pf-pill pf-round" aria-label="Case trước" onClick={() => deck.step(-1)}><ArrowLeft size={18} /></button>
                <button type="button" className="pf-pill pf-round" aria-label="Case tiếp theo" onClick={() => deck.step(1)}><ArrowRight size={18} /></button>
              </div>
            </div>
          </div>
        </section>

        <Chapter id="services" number="03" eyebrow="DỊCH VỤ" dark stagger fit={[7.3, 7.3]} lines={[['Bốn giai đoạn,'], ['Một mục tiêu:'], [<Key key="k">Bán được hàng.</Key>]]} description="Đối với tôi, các hoạt động marketing tại SME phải cùng giải quyết được chung một bài toán kinh doanh." />
        {SERVICES.map((sv, i) => (
          <section className={`pf-service${i % 2 ? ' pf-service--flip' : ''}`} key={sv.title} data-shape={SERVICE_SHAPES[i]} data-dark="1" data-section-number="03" data-section-title="Dịch vụ">
            <i className="pf-anchor" aria-hidden="true" />
            <div className="pf-service__copy pf-rv">
              <p className="pf-service__count"><b className="pf-key">0{i + 1} / 0{SERVICES.length}</b> <span>{PHASES[i]}</span></p>
              <h2><Scramble text={sv.title} /></h2>
              <p>{sv.desc}</p>
              <ul>{sv.meta.split(' • ').map((m, k) => <li key={m} data-focus style={{ '--i': k }}>{m}</li>)}</ul>
              <p className="pf-service__move"><ArrowRight size={22} aria-hidden="true" /> {MOVES[i]}</p>
            </div>
          </section>
        ))}

        <Chapter id="partners" number="04" eyebrow="KHÁCH HÀNG" fit={[17.5, 7]} lines={[['Khách hàng,'], ['Đối tác', 'từng hợp tác']]} description="Những thương hiệu tôi đã và đang đồng hành ở vai trò trực tiếp triển khai hoặc tư vấn."
          after={(
            <dl className="pf-stats" data-print="stay" data-board="stats" aria-label="Số liệu tổng quan">
              {STATS.map(({ value, label }) => { const [big, ...rest] = value.split(' '); return <div className="pf-stat" key={label}><dt>{label}</dt><dd>{big}{rest.length > 0 && <small> {rest.join(' ')}</small>}</dd></div>; })}
            </dl>
          )} />
        <section className="pf-clients" data-shape="logos" data-section-number="04" data-section-title="Khách hàng">
          <div className="pf-wrap">
            <div className="pf-clients__heading pf-rv"><p className="pf-kicker">KHÁCH HÀNG &amp; ĐỐI TÁC / {two(PARTNERS.length)} THƯƠNG HIỆU</p><p>Chọn logo bất kỳ để xem câu chuyện</p></div>
            <Filter label="Lọc đối tác theo ngành" options={PARTNER_CATEGORIES.map((c) => [c, c])} value={partnerCategory} onChange={setPartnerCategory} />
            <div className="pf-logos" data-print={partnerCategory === 'All' ? 'stay' : undefined} key={partnerCategory} style={{ '--n': partners.length }}>{partners.map((p, i) => <PartnerLogo key={p.name} partner={p} i={i} />)}</div>
          </div>
        </section>

        <Chapter id="experience" number="05" eyebrow="KINH NGHIỆM" stagger fit={[5.7, 5.7]} lines={[['Kinh nghiệm'], ['làm việc.']]} description="Tôi bắt đầu từ vị trí nhân viên bán hàng, viết nội dung, chạy quảng cáo... đến vị trí quản lý một doanh nghiệp. Tôi hiểu một nhân viên marketing cần làm gì và một SME đang cần gì ở marketing." />
        <section className="pf-experience" data-shape="cards" data-section-number="05" data-section-title="Kinh nghiệm">
          <div className="pf-wrap">
            <div className="pf-stack">
              {EXPERIENCES.map((x, i) => {
                const open = openExperience === x.company;
                return (
                  <article className={`pf-stack-card pf-stack-card--${i % 3}`} data-open={open || undefined} key={x.company} style={{ '--i': i }} {...tilt}>
                    <div className="pf-stack-card__copy">
                      <p className="pf-stack-card__count" data-print="stay" data-text={`job${i}`} data-swap={i % 3 === 2 ? '' : undefined}><b className="pf-key">0{i + 1} / 0{EXPERIENCES.length}</b> <span>{x.period.replace(' - ', '–')}</span></p>
                      <h3>{x.company}</h3>
                      <p className="pf-stack-card__role">{x.role}</p>
                      <p className="pf-stack-card__desc">{x.desc}</p>
                      {open && <ul>{x.details.map((detail) => <li key={detail}>{detail}</li>)}</ul>}
                      <div className="pf-stack-card__actions">
                        <button type="button" className="pf-pill" aria-expanded={open} onClick={() => setOpenExperience(open ? '' : x.company)}>{open ? 'Thu gọn −' : 'Chi tiết +'}</button>
                        <a className="pf-pill pf-round" href={x.link} target="_blank" rel="noopener noreferrer" aria-label={`Xem thêm về ${x.company}`}><ArrowUpRight size={20} /></a>
                      </div>
                    </div>
                    {!open && <div className="pf-stack-card__visual"><Media src={x.image} alt={`${x.role} tại ${x.company}`} sizes="(max-width: 799px) 90vw, 52vw" /></div>}
                    <i className="pf-stack-card__shade" aria-hidden="true" />
                  </article>
                );
              })}
            </div>
            <div className="pf-credentials pf-rv" data-shape="text">
              <p className="pf-kicker">BẰNG CẤP / CHỨNG CHỈ / HOẠT ĐỘNG</p>
              <div style={{ '--n': PROFILE_MARKERS.length }} data-print="stay" data-text="years">{PROFILE_MARKERS.map(({ year, type, title, detail }, i) => <article key={title} data-focus style={{ '--i': i }}><b>{year}</b><span data-skip>{type}</span><h3 data-skip>{title}</h3><p data-skip>{detail}</p></article>)}</div>
            </div>
          </div>
        </section>

        {/* Con đường hạt: cuộn là đi, qua số 1, 2, 3, rồi tách ba lối tới ba hình thức (particles/road.js) */}
        <section id="start" className="pf-road" data-shape="road" data-dark="1" data-section-number="06" data-section-title="QUY TRÌNH" aria-labelledby="start-title">
          <div className="pf-road__stage">
            <p className="pf-kicker">06 / QUY TRÌNH</p>
            <h2 id="start-title" className="pf-road__title"><span>Bắt đầu</span> <span>thế nào?</span></h2>
            {STEPS.map(({ title, body }, i) => <div className={`pf-road__step pf-road__step--${i + 1}`} key={title}><h3><b className="pf-road__no">{i + 1}. </b>{title}</h3><p>{body}</p></div>)}
            <div className="pf-ways" data-print="stay" data-board="ways">
              {WAYS.map(({ name, role, price, unit, extra, place, fit }) => (
                <article className="pf-way" key={name}>
                  <div className="pf-way__top"><h3>{name}</h3><p>{role}</p></div>
                  <p className="pf-way__fit">{fit}</p>
                  <p className="pf-way__price"><b>{price}</b> <span>{unit}</span></p>
                  <ul><li>{extra}</li><li>{place}</li></ul>
                </article>
              ))}
            </div>
            <ol className="pf-road__legs" aria-hidden="true">{STEPS.map(({ title }, i) => <li key={title}><i /><span>{i + 1}. {title}</span></li>)}</ol>
          </div>
        </section>
        <section className="pf-questions" data-shape="faq" data-section-number="06" data-section-title="Quy trình" aria-label="Câu hỏi thường gặp">
          <div className="pf-wrap">
            <div className="pf-faq">
              <h2 className="pf-rv">Câu hỏi thường gặp</h2>
              <div className="pf-rv">
                {FAQS.map(({ q, a, to, more }) => <details key={q} name="faq"><summary>{q}<Plus size={24} aria-hidden="true" /></summary><p>{a}{to && <> <a {...nav(to)}>{more}</a></>}</p></details>)}
              </div>
            </div>
          </div>
        </section>

        <Chapter id="connect" number="07" eyebrow="LIÊN HỆ" dark stagger fit={[6.05, 6.05]} lines={[['Nếu bạn đọc'], ['đến đây, hãy'], [<><Key>liên hệ tôi</Key><Letters text="!" /></>]]} />
        <section className="pf-contact" data-shape="logo" data-dark="1" data-section-number="07" data-section-title="Liên hệ">
          <div className="pf-wrap">
            <div className="pf-contact__intro pf-rv"><p className="pf-kicker">Liên hệ</p><h2>Để lại thông tin, tôi sẽ phản hồi sớm.</h2><i className="pf-anchor" aria-hidden="true" /></div>
            <div>
              <Filter label="Chọn nhu cầu liên hệ" options={CONTACT_ROUTES.map(({ id, label }) => [id, label])} value={routeId} onChange={setRouteId} />
              <div className="pf-route" key={routeId}><p className="pf-kicker">{route.eyebrow}</p><h3>{route.title}</h3><p>{route.bullets.map((b) => b.replace(/\.$/, '')).join(' · ')}</p></div>
              <AppointmentForm activeContactRouteId={routeId} />
            </div>
          </div>
        </section>
      </main>

      <footer className="pf-footer" data-dark="1">
        <div className="pf-wrap"><span>© 2027 ANHTRANVIET.COM</span><button type="button" className="pf-pill" onClick={() => scrollTo('home')}>Về đầu trang <ArrowUp size={16} /></button></div>
      </footer>
    </div>
  );
}
