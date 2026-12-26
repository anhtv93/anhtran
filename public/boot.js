/* Chạy trước khi trang hiện ra. Để thành file riêng (không viết thẳng trong HTML) thì mới cấm được mã lạ chèn vào trang.
   1. Lần đầu vào trang thì nền tối sẵn cho màn đếm, tránh chớp trắng. React gỡ class này khi đếm xong. */
try { if (sessionStorage.getItem('pf-intro') !== '1') document.documentElement.classList.add('pf-intro'); } catch { /* private mode */ }
/* 2. Google Tag Manager */
window.dataLayer = window.dataLayer || [];
window.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
(function () { var s = document.createElement('script'); s.async = true; s.src = 'https://www.googletagmanager.com/gtm.js?id=GTM-M4S8X2VG'; document.head.appendChild(s); })();
