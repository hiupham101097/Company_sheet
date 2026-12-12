import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { pbkdf2 } from '@noble/hashes/pbkdf2.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';

const derivePassword = promisify(scrypt);
const passwordPrefix = 'scrypt-32768-8-3:';
const scryptOptions = { N: 32_768, r: 8, p: 3, maxmem: 48 * 1024 * 1024 };
const sessionAge = 12 * 60 * 60;
const cookieName = 'omni_session';
const digest = (value) => createHash('sha256').update(value).digest();

export async function hashPassword(password) {
  const salt = randomBytes(16);
  const hash = await derivePassword(password, salt, 32, scryptOptions);
  return `${passwordPrefix}${salt.toString('hex')}:${hash.toString('hex')}`;
}

export function isLegacyPassword(stored) {
  return !stored?.startsWith(passwordPrefix);
}

export async function verifyPassword(password, stored) {
  if (typeof password !== 'string' || password.length > 256 || !stored) return false;
  const match = /^(scrypt-32768-8-3|pbkdf2-sha256):([a-f0-9]{32}):([a-f0-9]{64})$/.exec(stored);
  if (!match) {
    if (stored.startsWith(passwordPrefix) || stored.startsWith('pbkdf2-sha256:')) return false;
    return timingSafeEqual(digest(password), digest(stored));
  }
  const salt = Buffer.from(match[2], 'hex');
  // Workers caps native PBKDF2 at 100,000 iterations. Keep existing hashes valid until login upgrades them.
  const hash = match[1] === 'pbkdf2-sha256'
    ? pbkdf2(sha256, password, salt, { c: 600_000, dkLen: 32 })
    : await derivePassword(password, salt, 32, scryptOptions);
  return timingSafeEqual(hash, Buffer.from(match[3], 'hex'));
}

function sessionHash(c) {
  const token = getCookie(c, cookieName);
  return /^[a-f0-9]{64}$/.test(token || '') ? digest(token).toString('hex') : null;
}

const sessionSchema = `CREATE TABLE IF NOT EXISTS auth_sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  expires_at INTEGER NOT NULL
)`;

export async function createSession(c, userId, maxAge = sessionAge) {
  const db = c.env.DB;
  const token = randomBytes(32).toString('hex');
  const previous = sessionHash(c);
  await db.prepare(sessionSchema).run();
  const now = Math.floor(Date.now() / 1000);
  await db.batch([
    db.prepare('DELETE FROM auth_sessions WHERE expires_at <= ?').bind(now),
    db.prepare('INSERT INTO auth_sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)')
      .bind(digest(token).toString('hex'), userId, now + maxAge),
    ...(previous ? [db.prepare('DELETE FROM auth_sessions WHERE token_hash = ?').bind(previous)] : [])
  ]);
  setCookie(c, cookieName, token, {
    path: '/', httpOnly: true, sameSite: 'Lax', maxAge,
    secure: new URL(c.req.url).protocol === 'https:'
  });
}

export async function readSession(c) {
  const hash = sessionHash(c);
  if (!hash) return null;
  return c.env.DB.prepare(`
    SELECT u.id, u.name, u.email, u.role, u.department, u.phone, u.avatar, u.status, u.company_id,
           t.company_name, t.plan_code, t.license_status
    FROM auth_sessions s JOIN users u ON u.id = s.user_id
    LEFT JOIN company_tenants t ON t.id = u.company_id
    WHERE s.token_hash = ? AND s.expires_at > ? AND upper(u.status) = 'ACTIVE'
  `).bind(hash, Math.floor(Date.now() / 1000)).first();
}

export async function endSession(c) {
  const hash = sessionHash(c);
  if (hash) await c.env.DB.prepare('DELETE FROM auth_sessions WHERE token_hash = ?').bind(hash).run();
  deleteCookie(c, cookieName, { path: '/', secure: new URL(c.req.url).protocol === 'https:' });
}

export function revokeOtherSessions(c, userId) {
  return c.env.DB.prepare('DELETE FROM auth_sessions WHERE user_id = ? AND token_hash <> ?')
    .bind(userId, sessionHash(c));
}
