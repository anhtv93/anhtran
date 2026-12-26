/* Máy chủ nhận form khi chạy thử ở máy (npm run dev). Gửi thư bằng SMTP khai báo trong .env. */
import { Buffer } from 'node:buffer';
import fs from 'node:fs';
import http from 'node:http';
import process from 'node:process';
import nodemailer from 'nodemailer';
import { CONTACT_TO, MAX_JSON_BYTES, readAppointment } from './appointment.js';

if (fs.existsSync('.env')) process.loadEnvFile('.env');
const { env } = process, PORT = Number(env.PORT || 8787);

const readJson = (req) => new Promise((resolve, reject) => {
  const chunks = []; let size = 0;
  req.on('data', (chunk) => { size += chunk.length; if (size > MAX_JSON_BYTES) { reject(new Error('PAYLOAD_TOO_LARGE')); req.destroy(); } else chunks.push(chunk); });
  req.on('end', () => { try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')); } catch { reject(new Error('INVALID_JSON')); } });
  req.on('error', reject);
});

const server = http.createServer(async (req, res) => {
  const reply = (status, payload) => { res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(payload)); };
  if (req.url !== '/api/appointment' || req.method !== 'POST') return reply(404, { error: 'NOT_FOUND' });
  try {
    const { status, error, trap, mail } = readAppointment(await readJson(req));
    if (trap) return reply(200, { ok: true });
    if (error) return reply(status, { error });
    if (!env.SMTP_USER || !env.SMTP_PASS) return reply(503, { error: 'SMTP_AUTH_MISSING' });
    if (!env.SMTP_SERVICE && !env.SMTP_HOST) return reply(503, { error: 'SMTP_HOST_MISSING' });
    const auth = { user: env.SMTP_USER, pass: env.SMTP_PASS };
    const transport = nodemailer.createTransport(env.SMTP_SERVICE ? { service: env.SMTP_SERVICE, auth } : { host: env.SMTP_HOST, port: Number(env.SMTP_PORT || 587), secure: env.SMTP_SECURE === 'true', auth });
    await transport.sendMail({ ...mail, from: env.SMTP_FROM || env.SMTP_USER, to: env.CONTACT_TO || CONTACT_TO, attachments: mail.attachments.map((a) => ({ filename: a.name, content: a.content, contentType: a.type })) });
    return reply(200, { ok: true });
  } catch (failure) {
    console.error('[appointment-api]', failure);
    return reply(500, { error: 'SEND_FAILED' });
  }
});

server.listen(PORT, 'localhost', () => console.log(`[appointment-api] running at http://localhost:${PORT}`)); // chỉ máy này gọi được, không mở ra mạng nội bộ
