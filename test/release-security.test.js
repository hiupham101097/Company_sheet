import assert from 'node:assert/strict';
import { pbkdf2Sync } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import worker from '../worker/index.js';
import { hashPassword, isLegacyPassword, verifyPassword } from '../worker/auth.js';

function createFixture(t) {
  const sqlite = new DatabaseSync(':memory:');
  t.after(() => sqlite.close());
  for (const file of ['schema.sql', '0001_multi_tenant.sql', '0002_release_auth.sql']) {
    sqlite.exec(readFileSync(new URL(`../server/config/${file}`, import.meta.url), 'utf8'));
  }
  const DB = {
    prepare(sql) {
      const statement = sqlite.prepare(sql);
      const bind = (...values) => ({
        async first(key) {
          const row = statement.get(...values);
          return (key ? row?.[key] : row) ?? null;
        },
        async all() { return { results: statement.all(...values) }; },
        async run() { return { meta: { changes: statement.run(...values).changes } }; }
      });
      return { ...bind(), bind };
    },
    async batch(statements) {
      sqlite.exec('BEGIN');
      try {
        const responses = [];
        for (const statement of statements) responses.push(await statement.run());
        sqlite.exec('COMMIT');
        return responses;
      } catch (error) {
        sqlite.exec('ROLLBACK');
        throw error;
      }
    }
  };
  async function api(path, { body, cookie, method = body ? 'POST' : 'GET' } = {}) {
    const headers = { 'Content-Type': 'application/json' };
    if (cookie) headers.Cookie = cookie;
    return worker.fetch(new Request(`http://localhost/api${path}`, {
      method, headers, body: body && JSON.stringify(body)
    }), { DB, LOCAL_DEMO: 'true' });
  }
  return { sqlite, api };
}

const password = 'fixture-test-password';

test('password verification supports existing PBKDF2 hashes and new scrypt hashes', async () => {
  const salt = Buffer.alloc(16, 1);
  const oldHash = pbkdf2Sync(password, salt, 600_000, 32, 'sha256');
  const legacy = `pbkdf2-sha256:${salt.toString('hex')}:${oldHash.toString('hex')}`;
  assert.equal(await verifyPassword(password, legacy), true);
  assert.equal(isLegacyPassword(legacy), true);
  const current = await hashPassword(password);
  assert.match(current, /^scrypt-32768-8-3:/);
  assert.equal(await verifyPassword(password, current), true);
  assert.equal(await verifyPassword('incorrect', current), false);
  assert.equal(isLegacyPassword(current), false);
});

async function register(api, email) {
  const sent = await api('/auth/send-registration-otp', { body: { admin_email: email } });
  assert.equal(sent.status, 200);
  const code = (await sent.json()).data.testCode;
  const body = { company_name: 'Fixture Company', admin_name: 'Fixture Admin', admin_email: email, admin_password: password, otp: code };
  const enrolled = await api('/auth/register-company', { body });
  assert.equal(enrolled.status, 201, await enrolled.clone().text());
  const cookie = enrolled.headers.get('set-cookie').split(';')[0];
  return { cookie, body, user: (await enrolled.json()).data.user };
}

test('registration challenges enforce resend delay and a per-code attempt limit', async (t) => {
  const { api, sqlite } = createFixture(t);
  const email = 'otp@example.test';
  const sent = await api('/auth/send-registration-otp', { body: { admin_email: email } });
  const code = (await sent.json()).data.testCode;
  assert.match(code, /^\d{6}$/);
  assert.match(sqlite.prepare('SELECT digest FROM registration_challenges').get().digest, /^[a-f0-9]{64}$/);
  assert.equal((await api('/auth/send-registration-otp', { body: { admin_email: email } })).status, 429);
  const wrongCode = code === '111111' ? '222222' : '111111';
  const body = { company_name: 'Fixture', admin_name: 'Fixture', admin_email: email, admin_password: password };
  for (let attempt = 0; attempt < 5; attempt++) {
    const rejected = await api('/auth/register-company', { body: { ...body, otp: wrongCode } });
    assert.equal(rejected.status, attempt === 4 ? 429 : 400);
  }
  assert.equal((await api('/auth/register-company', { body: { ...body, otp: code } })).status, 429);
  assert.equal(sqlite.prepare('SELECT count(*) AS count FROM users').get().count, 0);
});

test('public demo supports three roles and keeps customer data and writes out of demo sessions', async (t) => {
  const { api, sqlite } = createFixture(t);
  sqlite.exec(readFileSync(new URL('../server/config/public_demo.sql', import.meta.url), 'utf8'));
  const customer = await register(api, 'customer@example.test');
  sqlite.prepare(`INSERT INTO assets (id, code, name, category, company_id)
    VALUES ('private-asset', 'PRIVATE', 'Private asset', 'Other', ?)`).run(customer.user.company_id);
  assert.equal((await api('/auth/public-demo', { body: { role: 'SUPER_ADMIN' } })).status, 400);

  for (const role of ['ADMIN', 'MANAGER', 'STAFF']) {
    const login = await api('/auth/public-demo', { body: { role } });
    assert.equal(login.status, 200, await login.clone().text());
    const cookie = login.headers.get('set-cookie').split(';')[0];
    const user = (await login.json()).data.user;
    assert.equal(user.role, role);
    assert.equal(user.company_id, 'comp_public_demo');
    assert.equal((await api('/auth/session', { cookie })).status, 200);
    assert.equal((await api('/reports/dashboard-summary', { cookie })).status, 200);
    assert.equal((await api('/assets', { cookie, body: { name: 'Write attempt' } })).status, 403);
    assert.equal((await api('/super-admin/overview', { cookie })).status, 403);
    if (role === 'ADMIN') {
      const assets = (await (await api('/assets', { cookie })).json()).data;
      assert.deepEqual(assets.map(({ id }) => id).sort(), ['public_demo_asset_laptop', 'public_demo_asset_monitor']);
    }
    assert.equal((await api('/auth/logout', { cookie, method: 'POST' })).status, 200);
  }
});

test('registration and invitations are single-use, and staff responses omit restricted data', async (t) => {
  const { api, sqlite } = createFixture(t);
  const admin = await register(api, 'admin@example.test');
  assert.notEqual((await api('/auth/register-company', { body: admin.body })).status, 201);

  const email = 'staff@example.test';
  const invited = await api('/users', { body: { name: 'Fixture Staff', email }, cookie: admin.cookie });
  assert.equal(invited.status, 201, await invited.clone().text());
  const originalUrl = (await invited.json()).data.invitationUrl;
  const employee = sqlite.prepare('SELECT id, password FROM users WHERE email = ?').get(email);
  assert.equal(employee.password, '');

  const resent = await api(`/users/${employee.id}/resend-invitation`, { method: 'POST', cookie: admin.cookie });
  assert.equal(resent.status, 200);
  const extract = (url) => new URLSearchParams(new URL(url).hash.slice(1)).get('token');
  assert.equal((await api('/auth/accept-invitation', { body: { token: extract(originalUrl), password } })).status, 400);
  const token = extract((await resent.json()).data.invitationUrl);
  assert.equal((await api('/auth/accept-invitation', { body: { token, password } })).status, 200);
  assert.equal((await api('/auth/accept-invitation', { body: { token, password } })).status, 400);

  const signedIn = await api('/auth/login', { body: { email, password } });
  assert.equal(signedIn.status, 200);
  const cookie = signedIn.headers.get('set-cookie').split(';')[0];
  sqlite.prepare("INSERT INTO finance (id, type, category, amount, date, company_id) VALUES ('f1', 'REVENUE', 'Sales', 12345, date('now'), ?)")
    .run(admin.user.company_id);
  const addAttendance = sqlite.prepare("INSERT INTO attendance (id, user_id, date, notes, company_id) VALUES (?, ?, date('now'), ?, ?)");
  addAttendance.run('admin-attendance', admin.user.id, 'admin note', admin.user.company_id);
  addAttendance.run('staff-attendance', employee.id, 'staff note', admin.user.company_id);

  const reports = await api('/reports/dashboard-summary', { cookie });
  assert.equal(reports.status, 200);
  const stats = (await reports.json()).data.stats;
  assert.equal(stats.canReadFinance, false);
  assert.equal('totalRevenue' in stats, false);
  const attendance = await api('/attendance', { cookie });
  assert.deepEqual((await attendance.json()).data.map(({ id }) => id), ['staff-attendance']);
  const directory = await api('/users', { cookie });
  assert.ok((await directory.json()).data.every((user) => !('email' in user) && !('phone' in user)));

  const hr = await api('/users', { cookie: admin.cookie });
  assert.ok((await hr.json()).data.some((user) => user.email === email));
  const allAttendance = await api('/attendance', { cookie: admin.cookie });
  assert.equal((await allAttendance.json()).data.length, 2);
});
