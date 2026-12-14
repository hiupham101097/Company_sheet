import assert from 'node:assert/strict';
import { pbkdf2Sync } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import worker from '../worker/index.js';
import { hashPassword, isLegacyPassword, verifyPassword } from '../worker/auth.js';
import { getTodayFinanceDate } from '../src/utils/financeHelper.js';

function createFixture(t, env = {}) {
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
    }), { DB, LOCAL_DEMO: 'true', ...env });
  }
  return { sqlite, api };
}

test('support contact comes from API configuration and AI failures do not return client credentials', async (t) => {
  const { api, sqlite } = createFixture(t, {
    SUPPORT_EMAIL: 'support@example.test',
    GEMINI_API_KEY: 'fixture-provider-key'
  });
  const contactResponse = await api('/support/contact');
  assert.equal(contactResponse.status, 200);
  assert.deepEqual((await contactResponse.json()).data, {
    phone: null, email: 'support@example.test', zaloUrl: null, zaloQrUrl: null
  });

  const { cookie, user } = await register(api, 'provider-test@example.test');
  assert.equal((await api('/settings', { cookie })).status, 200);
  const provider = t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 503 }));
  for (const [path, body] of [
    ['/ai/chat', { message: 'Quy định giờ vào ca' }],
    ['/contracts/ai/learn', { rawContent: 'Nội dung mẫu thử' }],
    ['/contracts/ai/generate', { partner_name: 'Đối tác thử nghiệm' }]
  ]) {
    const response = await api(path, { cookie, body });
    assert.equal(response.status, 503, path);
    const result = await response.json();
    assert.equal(result.success, false);
    assert.equal(result.data, undefined);
  }
  assert.equal(provider.mock.callCount(), 3);
  sqlite.prepare("UPDATE company_tenants SET plan_code = '' WHERE id = ?").run(user.company_id);
  const license = await api('/license/status', { cookie });
  assert.equal(license.status, 500);
  assert.equal((await license.json()).data, undefined);
});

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

test('payment quote keeps its amount, bank details and duration through approval', async (t) => {
  const { api, sqlite } = createFixture(t);
  const buyer = await register(api, 'quote-buyer@example.test');
  const other = await register(api, 'quote-other@example.test');
  const operator = await register(api, 'quote-operator@example.test');
  sqlite.prepare("UPDATE users SET role = 'SUPER_ADMIN' WHERE id = ?").run(operator.user.id);
  sqlite.prepare("UPDATE company_tenants SET license_status = 'ACTIVE', expire_date = '2090-01-31' WHERE id = ?").run(buyer.user.company_id);
  await api('/settings', { cookie: buyer.cookie });
  const config = sqlite.prepare('UPDATE system_settings SET value = ? WHERE key = ?');
  config.run('123456', 'bank_bin');
  config.run('111111111', 'bank_account_number');
  config.run('FIXTURE BANK ACCOUNT', 'bank_account_holder');
  const plans = await (await api('/plans')).json();
  const plan = plans.data.find(item => item.price > 0);
  sqlite.prepare('UPDATE pricing_plans SET duration_months = 1 WHERE code = ?').run(plan.code);
  const create = () => api('/license/orders/prepare', { cookie: buyer.cookie, body: { plan_code: plan.code } });
  const [response, concurrent] = await Promise.all([create(), create()]);
  assert.equal(response.status, 200);
  assert.equal(concurrent.status, 200);
  const { data: quote } = await response.json();
  assert.equal((await concurrent.json()).data.id, quote.id);
  assert.equal(quote.amount, plan.price);
  assert.equal(quote.duration_months, 1);
  assert.equal(quote.payment_status, 'AWAITING_TRANSFER');
  assert.equal(new URL(quote.qr_url).searchParams.get('amount'), String(plan.price));
  assert.equal(new URL(quote.qr_url).searchParams.get('addInfo'), quote.transfer_reference);

  sqlite.prepare('UPDATE pricing_plans SET price = price + 10000, duration_months = 24 WHERE code = ?').run(plan.code);
  config.run('222222222', 'bank_account_number');
  const { data: resumed } = await (await create()).json();
  assert.equal(resumed.id, quote.id);
  assert.equal(resumed.qr_url, quote.qr_url);
  assert.equal(resumed.duration_months, 1);
  const confirm = `/license/orders/${quote.id}/confirm`;
  assert.equal((await api(confirm, { cookie: other.cookie, body: {} })).status, 404);
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const saved = await api(confirm, { cookie: buyer.cookie, body: {} });
    assert.equal(saved.status, 200);
    const { data } = await saved.json();
    assert.equal(data.amount, quote.amount);
    assert.equal(data.duration_months, 1);
    assert.equal(data.payment_status, 'PENDING');
  }
  assert.equal(sqlite.prepare('SELECT count(*) AS count FROM license_orders WHERE company_id = ?').get(buyer.user.company_id).count, 1);
  const approved = await api(`/super-admin/orders/${quote.id}/approve`, { method: 'PUT', cookie: operator.cookie, body: {} });
  assert.equal(approved.status, 200, await approved.clone().text());
  assert.equal(sqlite.prepare('SELECT expire_date FROM company_tenants WHERE id = ?').get(buyer.user.company_id).expire_date, '2090-02-28');
});

test('finance aggregates return the selected year, available years and previous December without transaction rows', async (t) => {
  const { api, sqlite } = createFixture(t);
  const user = await register(api, 'finance-aggregate@example.test');
  const other = await register(api, 'finance-other@example.test');
  const insert = sqlite.prepare("INSERT INTO finance (id, type, category, description, amount, date, company_id) VALUES (?, ?, 'Fixture', ?, ?, ?, ?)");
  for (const [id, type, amount, date, company] of [
    ['dec', 'REVENUE', 50, '2023-12-31', user.user.company_id],
    ['jan', 'REVENUE', 90, '2024-01-01', user.user.company_id],
    ['expense', 'EXPENSE', 25, '2024-01-31', user.user.company_id],
    ['other', 'REVENUE', 200, '2024-01-01', other.user.company_id]
  ]) insert.run(id, type, id, amount, date, company);
  const result = await api('/finance/monthly-summary?year=2024', { cookie: user.cookie });
  assert.equal(result.status, 200, await result.clone().text());
  const { data } = await result.json();
  assert.equal(data.transactionCount, 2);
  assert.equal(data.previousDecemberRevenue, 50);
  assert.equal(data.netProfit, 65);
  assert.equal(data.monthlyData.length, 12);
  assert.deepEqual(data.monthlyData[0], { month: 'T1', revenue: 90, expense: 25, profit: 65 });
  assert.ok(data.availableYears.includes(2023));
  assert.ok(data.monthlyData.every(month => !('id' in month) && !('description' in month)));
});

test('today attendance returns only the signed-in user and excludes history', async (t) => {
  const { api, sqlite } = createFixture(t);
  const member = await register(api, 'today-member@example.test');
  const other = await register(api, 'today-other@example.test');
  const today = getTodayFinanceDate();
  const insert = sqlite.prepare('INSERT INTO attendance (id, user_id, company_id, date, check_in, check_out, total_hours) VALUES (?, ?, ?, ?, ?, ?, ?)');
  insert.run('older-record', member.user.id, member.user.company_id, '2020-01-01', '06:00', '15:00', 9);
  insert.run('other-record', other.user.id, other.user.company_id, today, '07:00', '16:00', 9);
  const read = async () => {
    const response = await api('/attendance/today', { cookie: member.cookie });
    assert.equal(response.status, 200);
    return (await response.json()).data;
  };
  assert.deepEqual(await read(), { date: today, record: null });
  insert.run('today-record', member.user.id, member.user.company_id, today, '08:30', '17:30', 9);
  assert.deepEqual(await read(), { date: today, record: { check_in: '08:30', check_out: '17:30', total_hours: 9 } });
});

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
