/* Phần dùng chung của ba nơi nhận form: Netlify, Vercel và máy chủ thử ở máy.
   Kiểm tra dữ liệu, chặn robot, rồi soạn nội dung thư. Ai gửi thư thì lo ở từng nơi. */
import { Buffer } from 'node:buffer';
import process from 'node:process';

export const CONTACT_TO = process.env.CONTACT_TO || '4nhtran@gmail.com';
export const MAX_JSON_BYTES = 4_500_000;
const MAX_ATTACHMENT_BYTES = 3 * 1024 * 1024;
const ROLES = { ceo: 'CEO / Founder', hr: 'HR / Recruiter', collab: 'Collaboration' };
const TYPES = { pdf: 'application/pdf', doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' };

const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const oneLine = (value) => String(value || '').replace(/[\r\n\t]+/g, ' ').trim(); // không cho chèn thêm dòng vào tiêu đề thư
const isRealDate = (value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
};

/* chỉ nhận yêu cầu gửi từ chính trang web này */
export const sameSite = (origin, host) => { try { return new URL(origin).host === host; } catch { return false; } };

/* mỗi địa chỉ mạng gửi tối đa 5 lần trong 10 phút (tính trên từng máy chủ đang chạy; Netlify còn một lớp nữa trong netlify.toml) */
const visits = new Map();
export const tooMany = (ip, now = Date.now()) => {
  const recent = (visits.get(ip) || []).filter((t) => now - t < 600_000);
  if (visits.size > 5000) visits.clear();
  visits.set(ip, [...recent, now].slice(-6));
  return recent.length >= 5;
};

/* trả về { status, error }, hoặc { trap: true } nếu là robot, hoặc { mail } */
export const readAppointment = (input) => {
  const body = input && typeof input === 'object' && !Array.isArray(input) ? input : {};
  if (body.ref_code) return { trap: true }; // ô ẩn: người thật không thấy nên không điền
  const role = Object.hasOwn(ROLES, String(body.role)) && ROLES[body.role];
  const date = oneLine(body.date), time = oneLine(body.time), company = oneLine(body.company), contactName = oneLine(body.contactName), phone = oneLine(body.phone);
  const message = String(body.message || '').trim();

  if (!role || !isRealDate(date) || !/^(?:09|1[0-8]):(?:00|30)$/.test(time) || !company || !contactName || !/^\d{10}$/.test(phone) || !message) return { status: 400, error: 'MISSING_OR_INVALID_FIELDS' };
  if (company.length > 180 || contactName.length > 180 || message.length > 4000) return { status: 400, error: 'FIELD_TOO_LONG' };
  if (!(Date.parse(`${date}T${time}:00+07:00`) > Date.now())) return { status: 400, error: 'APPOINTMENT_IN_PAST' };

  const attachments = [];
  if (body.attachment) {
    const name = String(body.attachment.name || 'jd').split(/[\\/]/).pop().replace(/[^a-zA-Z0-9._-]/g, '_').slice(-140);
    const type = Object.hasOwn(TYPES, name.split('.').pop().toLowerCase()) && TYPES[name.split('.').pop().toLowerCase()];
    const encoded = String(body.attachment.contentBase64 || ''), content = Buffer.from(encoded, 'base64');
    if (!type || !encoded || content.toString('base64') !== encoded) return { status: 400, error: 'INVALID_ATTACHMENT' };
    if (content.length > MAX_ATTACHMENT_BYTES) return { status: 400, error: 'ATTACHMENT_TOO_LARGE' };
    attachments.push({ name, type, encoded, content });
  }

  const sentAt = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'full', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date());
  const rows = [['Vai trò', role], ['Ngày hẹn (Asia/Ho_Chi_Minh)', `${date} ${time}`], ['Công ty', company], ['Người liên hệ', contactName], ['Số điện thoại', phone], ['Nội dung', message], ['Nhận lúc', sentAt]];
  return {
    mail: {
      subject: `[Portfolio] Appointment request · ${role} · ${contactName}`,
      text: rows.map(([label, value]) => `${label}: ${value}`).join('\n'),
      html: `<div style="font-family:Arial,sans-serif;max-width:760px;margin:0 auto;color:#111827"><h2>Appointment request</h2><table style="width:100%;border-collapse:collapse">${rows.map(([label, value]) => `<tr><th style="padding:9px;border:1px solid #ddd;text-align:left;vertical-align:top">${escapeHtml(label)}</th><td style="padding:9px;border:1px solid #ddd;white-space:pre-wrap">${escapeHtml(value)}</td></tr>`).join('')}</table></div>`,
      attachments,
    },
  };
};

/* Netlify và Vercel gửi thư qua Resend. Trả về [mã, nội dung]. */
export const deliver = async ({ body, origin, host, ip }) => {
  const { RESEND_API_KEY: key, RESEND_FROM: from } = process.env;
  if (!sameSite(origin, host)) return [403, { error: 'FORBIDDEN' }];
  if (!key || !from) return [503, { error: 'EMAIL_SERVICE_NOT_CONFIGURED' }];
  const { status, error, trap, mail } = readAppointment(body);
  if (trap) return [200, { ok: true }]; // robot tưởng đã gửi được
  if (error) return [status, { error }];
  if (tooMany(ip)) return [429, { error: 'TOO_MANY_REQUESTS' }];
  try {
    const { attachments, ...rest } = mail;
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from, to: [CONTACT_TO], ...rest, ...(attachments.length ? { attachments: attachments.map((a) => ({ filename: a.name, content: a.encoded, content_type: a.type })) } : {}) }),
    });
    if (response.ok) return [200, { ok: true }];
    console.error('Resend appointment email failed:', response.status, await response.text());
    return [502, { error: 'EMAIL_DELIVERY_FAILED' }];
  } catch (failure) {
    console.error('Appointment function failed:', failure);
    return [500, { error: 'INTERNAL_ERROR' }];
  }
};
