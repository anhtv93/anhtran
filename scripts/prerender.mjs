/* Chạy sau `vite build`: dựng sẵn toàn bộ chữ của trang vào dist/index.html để Google và bản xem trước đọc được ngay,
   thêm dữ liệu có cấu trúc (JSON-LD) và sitemap.xml. Nội dung lấy thẳng từ src/content.js nên không phải sửa hai nơi. */
import { readFile, writeFile } from 'node:fs/promises';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

const SITE = 'https://anhtranviet.com/';
const FILE = new URL('../dist/index.html', import.meta.url);

const vite = await createServer({ appType: 'custom', logLevel: 'error', server: { middlewareMode: true, hmr: false, ws: false, watch: null } });
try {
  const { default: App } = await vite.ssrLoadModule('/src/App.jsx');
  const { PROFILE_MARKERS, SERVICES } = await vite.ssrLoadModule('/src/content.js');
  const body = renderToStaticMarkup(createElement(App));

  const html = await readFile(FILE, 'utf8');
  const [, title] = html.match(/<title>(.*?)<\/title>/);
  const [, description] = html.match(/name="description" content="(.*?)"/);
  const today = new Date().toISOString().slice(0, 10);
  const school = PROFILE_MARKERS.filter((m) => m.type === 'Học vấn').map((m) => ({ '@type': 'CollegeOrUniversity', name: m.title }));
  const data = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'WebSite', '@id': `${SITE}#website`, url: SITE, name: 'Anh Trần Việt', alternateName: title, inLanguage: 'vi' },
      { '@type': 'ProfilePage', '@id': `${SITE}#page`, url: SITE, name: title, description, inLanguage: 'vi', dateModified: today, isPartOf: { '@id': `${SITE}#website` }, mainEntity: { '@id': `${SITE}#me` } },
      {
        '@type': 'Person', '@id': `${SITE}#me`, name: 'Anh Trần Việt', alternateName: 'Trần Việt Anh', url: SITE, image: `${SITE}og.jpg`,
        jobTitle: 'Quản lý Marketing', description, alumniOf: school,
        award: PROFILE_MARKERS.filter((m) => m.type === 'Giải thưởng').map((m) => `${m.title} (${m.year})`),
        knowsAbout: ['Marketing cho SME', ...SERVICES.map((s) => s.title)],
      },
    ],
  };
  const json = JSON.stringify(data).replace(/</g, '\\u003c');

  const slot = '<div id="root"></div>';
  if (!html.includes(slot)) throw new Error('Không thấy <div id="root"></div> trong dist/index.html');
  await writeFile(FILE, html
    .replace('</head>', () => `  <script type="application/ld+json">${json}</script>\n  </head>`)
    .replace(slot, () => `<div id="root" data-static>${body}</div>`));
  await writeFile(new URL('sitemap.xml', FILE), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${SITE}</loc><lastmod>${today}</lastmod></url>\n</urlset>\n`);
  console.log(`✓ prerendered ${Math.round(body.length / 1024)} kB, sitemap.xml`);
} finally {
  await vite.close();
}
