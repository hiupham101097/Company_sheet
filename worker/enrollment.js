import { createHash, createHmac, randomBytes, randomInt } from 'node:crypto';

export const invitationLifetime = 48 * 60 * 60 * 1000;
export const validEmail = (email) => typeof email === 'string' && email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
export const tokenHash = (token) => createHash('sha256').update(token).digest('hex');
export const randomToken = () => randomBytes(32).toString('hex');

export function localEnrollment(c, email) {
  return c.env.LOCAL_DEMO === 'true'
    && ['127.0.0.1', 'localhost', '[::1]'].includes(new URL(c.req.url).hostname)
    && email.endsWith('@example.test');
}

export function registrationSecret(c, email) {
  if (localEnrollment(c, email)) return 'local-enrollment-test-only';
  const secret = c.env.APP_OTP_SECRET;
  return typeof secret === 'string' && secret.length >= 32 ? secret : null;
}

function digestCode(secret, email, code) {
  return createHmac('sha256', secret).update(email).update('\0').update(code).digest('hex');
}

export async function issueCode(db, secret, email) {
  const now = Date.now();
  const code = String(randomInt(100000, 1000000));
  const digest = digestCode(secret, email, code);
  const windowStart = now - 30 * 60 * 1000;
  const result = await db.prepare(`
    INSERT INTO registration_challenges (email, digest, sent_at, window_started_at, sent_count, expires_at)
    VALUES (?, ?, ?, ?, 1, ?)
    ON CONFLICT(email) DO UPDATE SET digest = excluded.digest, sent_at = excluded.sent_at,
      window_started_at = CASE WHEN registration_challenges.window_started_at <= ? THEN excluded.window_started_at ELSE registration_challenges.window_started_at END,
      sent_count = CASE WHEN registration_challenges.window_started_at <= ? THEN 1 ELSE registration_challenges.sent_count + 1 END,
      expires_at = excluded.expires_at, attempts = 0, claim = NULL
    WHERE registration_challenges.sent_at <= ?
      AND (registration_challenges.window_started_at <= ? OR registration_challenges.sent_count < 3)
  `).bind(email, digest, now, now, now + 5 * 60 * 1000, windowStart, windowStart, now - 60_000, windowStart).run();
  return result.meta.changes === 1 ? { code, digest } : null;
}

export async function verifyCode(db, secret, email, code) {
  const digest = digestCode(secret, email, code);
  return db.prepare(`UPDATE registration_challenges SET attempts = attempts + 1
    WHERE email = ? AND expires_at > ? AND attempts < 5 AND claim IS NULL
    RETURNING digest = ? AS is_correct, digest, attempts`).bind(email, Date.now(), digest).first();
}
