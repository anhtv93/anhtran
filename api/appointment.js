import { deliver } from '../server/appointment.js';

export const config = { api: { bodyParser: { sizeLimit: '4.5mb' } } };

export default async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).send({ error: 'METHOD_NOT_ALLOWED' }); }
  const ip = String(req.headers['x-forwarded-for'] || 'unknown').split(',')[0].trim();
  const [status, payload] = await deliver({ body: req.body, origin: req.headers.origin, host: req.headers.host, ip });
  return res.status(status).send(payload);
}
