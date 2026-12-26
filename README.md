# Portfolio (React + Vite)

- `src/content.js`: toàn bộ chữ, link, ảnh. Sửa nội dung ở đây.
- `src/styles.css`: giao diện. `src/useScrollStory.js`: hiệu ứng theo cuộn. `src/Scene.jsx`: hạt 3D (chỉnh nhanh ở `COUNT`, `LOOK`, `TEMPO`); `src/particles/`: lõi hạt GPU, các hình, đường bay giữa hai mục (`trek.js`).
- Thêm ảnh: chép vào `public/assets` hoặc `public/Logos`, chạy `npm run images`, rồi xoá ảnh gốc.
- Ảnh gốc chất lượng cao nằm trong `.image-backup` (chỉ ở máy, không đưa lên GitHub).

## Bảo mật

- `public/_headers` (Netlify), `vercel.json` (Vercel): chính sách chặn mã lạ. Thêm công cụ mới vào Tag Manager thì phải thêm tên miền của nó vào đây.
- `public/robots.txt`, `netlify/edge-functions/no-ai.js`: từ chối robot AI, vẫn cho Google và Bing.
- `src/guard.js`: chặn chuột phải, phím mở công cụ lập trình, sao chép. Chỉ bật ở bản phát hành.
- `server/appointment.js`: kiểm tra form, bẫy robot, giới hạn số lần gửi. Dùng chung cho cả ba nơi nhận form.

## SEO

- `index.html`: tên trang, mô tả, ảnh khi chia sẻ link.
- `scripts/prerender.mjs`: chạy cuối `npm run build`, dựng sẵn chữ trong trang vào HTML cho Google đọc, tạo dữ liệu có cấu trúc và `sitemap.xml` từ `src/content.js`.
- `public/favicon.ico`, `favicon-192.png`, `apple-touch-icon.png`: thu nhỏ từ `public/logo.png`.

## Local

1. Create `.env` with `SMTP_HOST` (or `SMTP_SERVICE`), `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `CONTACT_TO`. For Gmail, `SMTP_PASS` must be a Google App Password.
2. `npm run dev` starts the site and the local mail server.

## Appointment form on Netlify and Vercel

The appointment form sends mail through Resend. `api/appointment.js` is the Vercel function; `netlify/functions/appointment.js` is the Netlify version. The `/api/appointment` redirect in `netlify.toml` routes requests to the Netlify function when the site is served by Netlify.

Add these environment variables in the hosting provider serving the domain:

- `RESEND_API_KEY`: API key created in Resend.
- `RESEND_FROM`: sender in the form `Portfolio <appointments@your-verified-domain.com>`. Verify the sender domain in Resend first.
- `CONTACT_TO`: destination email (defaults to `4nhtran@gmail.com`).

Enable the variables for **Production** (and Preview if desired), then redeploy. For `anhtranviet.com`, configure them in Netlify because that domain is currently served by Netlify. The API validates the role, required fields, Vietnam-local appointment time, phone number, and optional PDF/DOC/DOCX attachment (maximum 3 MB) before sending. Keep the Resend API key only in hosting environment variables; do not put it in frontend code or commit it.

For local Vite development, `npm run dev` still proxies `/api/appointment` to the existing SMTP backend on port 8787. Vercel environment variables do not automatically configure that local SMTP backend.
