import { Buffer } from 'node:buffer';
import { MAX_JSON_BYTES, deliver } from '../../server/appointment.js';

const headers = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' };
const json = ([statusCode, payload], extra) => ({ statusCode, headers: { ...headers, ...extra }, body: JSON.stringify(payload) });

export const handler = async (event) => {
  if (event.httpMethod !== 'POST') return json([405, { error: 'METHOD_NOT_ALLOWED' }], { Allow: 'POST' });
  const raw = Buffer.from(event.body || '', event.isBase64Encoded ? 'base64' : 'utf8');
  if (raw.length > MAX_JSON_BYTES) return json([413, { error: 'PAYLOAD_TOO_LARGE' }]);
  let body;
  try { body = JSON.parse(raw.toString('utf8') || '{}'); } catch { return json([400, { error: 'INVALID_JSON' }]); }
  const { origin, host, 'x-nf-client-connection-ip': ip = 'unknown' } = event.headers;
  return json(await deliver({ body, origin, host, ip }));
};
