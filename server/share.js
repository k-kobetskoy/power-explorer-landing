// The store of shared queries. The app and the page /q/ depend on these answers: see README.md.
// It sees only encrypted bytes. Do not log request bodies, addresses or account values.
import { extensionId } from '../src/components/Download/releaseFiles.ts';

const LIFETIME_SECONDS = 86_400;
const MAX_BYTES = 102_400;
const MIN_BYTES = 12 + 16; // AES-GCM IV and tag
const MAX_BODY = Math.ceil(MAX_BYTES / 3) * 4 + 1024;
const ID_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
const ID_PATTERN = /^[A-Za-z0-9]{8}$/;

const defaultOrigins = ['https://www.powerexplorer.net', `chrome-extension://${extensionId}`, 'pe-app://bundle'];

export async function handleShare(request, env) {
  const url = new URL(request.url);
  const origin = request.headers.get('Origin');
  const listed = origin !== null && allowedOrigins(env).includes(origin);
  const headers = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', Vary: 'Origin' };
  if (listed) headers['Access-Control-Allow-Origin'] = origin;
  const reply = (status, body) => Response.json(body, { status, headers });

  const id = url.pathname.match(/^\/api\/share\/([^/]+)$/)?.[1];
  const creating = /^\/api\/share\/?$/.test(url.pathname);
  if (!id && !creating) return reply(404, { error: 'not-found' });

  if (request.method === 'OPTIONS') {
    if (listed) {
      headers['Access-Control-Allow-Methods'] = 'GET, POST';
      headers['Access-Control-Allow-Headers'] = 'Content-Type';
      headers['Access-Control-Max-Age'] = '86400';
    }
    return new Response(null, { status: 204, headers });
  }

  try {
    if (id && request.method === 'GET') return await read(id, env, reply);
    // A form on another site can send a POST without a preflight, so CORS alone would not stop it
    if (creating && request.method === 'POST') {
      const foreign = origin !== null && !listed && origin !== url.origin;
      return foreign ? reply(403, { error: 'origin' }) : await create(request, env, reply);
    }
    return reply(405, { error: 'method' });
  } catch (error) {
    console.error('share: store error', error?.message);
    return reply(503, { error: 'unavailable' });
  }
}

async function read(id, env, reply) {
  if (!ID_PATTERN.test(id)) return reply(400, { error: 'bad-id' });
  if (!env.SHARE_KV) return reply(503, { error: 'unavailable' });

  const { value, metadata } = await env.SHARE_KV.getWithMetadata(id, 'arrayBuffer');
  if (!value || !(Date.parse(metadata?.expiresAt) > Date.now())) return reply(404, { error: 'not-found' });
  return reply(200, { data: toBase64Url(new Uint8Array(value)), expiresAt: metadata.expiresAt });
}

async function create(request, env, reply) {
  if (!env.SHARE_KV || !env.SHARE_DB) return reply(503, { error: 'unavailable' });

  const text = await readText(request, MAX_BODY);
  if (text === null) return reply(413, { error: 'too-large' });
  const { data, account } = parseBody(text) ?? {};
  const bytes = fromBase64Url(data);
  if (!bytes || (account !== undefined && !/^[0-9a-f]{64}$/.test(account))) return reply(400, { error: 'bad-body' });
  if (bytes.length > MAX_BYTES) return reply(413, { error: 'too-large' });
  if (bytes.length < MIN_BYTES) return reply(400, { error: 'bad-body' });

  const now = new Date();
  const ip = request.headers.get('CF-Connecting-IP') ?? '';
  if (!(await countLink(env, now.toISOString().slice(0, 10), ip, account))) {
    const retryAt = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1));
    return reply(429, { retryAt: retryAt.toISOString() });
  }

  const id = randomId();
  const expiresAt = new Date(now.getTime() + LIFETIME_SECONDS * 1000).toISOString();
  await env.SHARE_KV.put(id, bytes, { expirationTtl: LIFETIME_SECONDS, metadata: { expiresAt } });
  return reply(201, { id, expiresAt });
}

/** Counts one new link against every limit. False, with nothing counted, when one of them is full. */
async function countLink(env, day, ip, account) {
  const db = env.SHARE_DB;
  const results = await db.batch([
    db.prepare('CREATE TABLE IF NOT EXISTS share_salts (day TEXT PRIMARY KEY, salt TEXT NOT NULL)'),
    db.prepare(`CREATE TABLE IF NOT EXISTS share_counts (
      day TEXT NOT NULL, name TEXT NOT NULL, links INTEGER NOT NULL, cap INTEGER NOT NULL,
      PRIMARY KEY (day, name), CHECK (links <= cap))`),
    db.prepare('DELETE FROM share_salts WHERE day < ?1').bind(day),
    db.prepare('DELETE FROM share_counts WHERE day < ?1').bind(day),
    db.prepare('INSERT OR IGNORE INTO share_salts (day, salt) VALUES (?1, ?2)').bind(day, toHex(crypto.getRandomValues(new Uint8Array(16)))),
    db.prepare('SELECT salt FROM share_salts WHERE day = ?1').bind(day),
  ]);
  const { salt } = results.at(-1).results[0];
  const fingerprint = async (value) =>
    toHex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${salt}:${value}`))));

  const address = await fingerprint(subscriberAddress(ip));
  const counters = [
    ['total', limit(env.SHARE_LIMIT_TOTAL, 900)],
    [`ip:${address}`, limit(env.SHARE_LIMIT_IP, 100)],
    account
      ? [`account:${await fingerprint(account)}`, limit(env.SHARE_LIMIT_ACCOUNT, 20)]
      : [`anonymous:${address}`, limit(env.SHARE_LIMIT_IP_ANONYMOUS, 20)],
  ];

  // One statement: when the CHECK fails for one row, SQLite undoes all of them
  try {
    await db
      .prepare(
        `INSERT INTO share_counts (day, name, links, cap) VALUES ${counters.map(() => '(?, ?, 1, ?)').join(', ')}
         ON CONFLICT (day, name) DO UPDATE SET links = links + 1, cap = excluded.cap`,
      )
      .bind(...counters.flatMap(([name, cap]) => [day, name, cap]))
      .run();
  } catch (error) {
    if (/CHECK constraint failed/.test(error?.message)) return false;
    throw error;
  }
  return true;
}

function limit(setting, fallback) {
  return /^\d+$/.test(setting ?? '') ? Number(setting) : fallback;
}

function allowedOrigins(env) {
  return env.SHARE_ORIGINS ? env.SHARE_ORIGINS.split(',').map((origin) => origin.trim()) : defaultOrigins;
}

/** An IPv6 subscriber usually has a whole /64, so those addresses share one counter. */
function subscriberAddress(ip) {
  if (!ip.includes(':') || ip.includes('.')) return ip;
  const [head, tail] = ip.split('::').map((part) => (part ? part.split(':') : []));
  const groups = tail ? [...head, ...Array(8 - head.length - tail.length).fill('0'), ...tail] : head;
  return groups.slice(0, 4).map((group) => parseInt(group, 16).toString(16)).join(':');
}

/** The body as text, or null when it is longer than the limit. */
async function readText(request, maxLength) {
  if (!request.body) return '';
  const decoder = new TextDecoder();
  let text = '';
  let length = 0;
  for await (const chunk of request.body) {
    length += chunk.byteLength;
    if (length > maxLength) return null;
    text += decoder.decode(chunk, { stream: true });
  }
  return text + decoder.decode();
}

function parseBody(text) {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function fromBase64Url(text) {
  if (typeof text !== 'string' || !/^[A-Za-z0-9_-]+$/.test(text) || text.length % 4 === 1) return null;
  const binary = atob(text.replaceAll('-', '+').replaceAll('_', '/'));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function toBase64Url(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

function toHex(bytes) {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function randomId() {
  let id = '';
  while (id.length < 8) {
    for (const byte of crypto.getRandomValues(new Uint8Array(8))) {
      // 248 is the largest multiple of 62 in a byte, so every character is equally likely
      if (byte < 248 && id.length < 8) id += ID_ALPHABET[byte % 62];
    }
  }
  return id;
}
