import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { hashPassword } from '../../worker/auth.js';

const wrangler = resolve('node_modules/wrangler/bin/wrangler.js');

function execute(...args) {
  const result = spawnSync(process.execPath, [wrangler, 'd1', 'execute', 'DB', '--local', '--json', ...args], {
    encoding: 'utf8',
    env: { ...process.env, FORCE_COLOR: '0' }
  });
  if (result.status !== 0) {
    let reason = result.error?.message || result.stderr;
    try {
      reason ||= JSON.parse(result.stdout)?.error?.text;
    } catch {
      // Wrangler can report startup failures before printing JSON.
    }
    throw new Error(reason || 'Local D1 initialization failed.');
  }
  return JSON.parse(result.stdout);
}

mkdirSync('dist', { recursive: true });
execute('--file', 'server/config/schema.sql');
const migration = readFileSync('server/config/0001_multi_tenant.sql', 'utf8');
const tenantTables = [...migration.matchAll(/^ALTER TABLE (\w+) ADD COLUMN company_id TEXT;/gm)].map((match) => match[1]);
const schema = execute('--command', tenantTables.map((table) =>
  `SELECT name FROM pragma_table_info('${table}') WHERE name = 'company_id'`
).join('; '));
const missing = new Set(tenantTables.filter((_, index) => schema[index].results.length === 0));
const [companySettings] = execute('--command', "SELECT name FROM sqlite_schema WHERE name = 'company_settings'");
if (missing.size || companySettings.results.length === 0) {
  const pendingMigration = migration.replace(/^ALTER TABLE (\w+) ADD COLUMN company_id TEXT;/gm,
    (statement, table) => missing.has(table) ? statement : '');
  execute('--command', pendingMigration);
}
const [tasks, users, orders] = execute('--command', `SELECT name FROM pragma_table_info('tasks') WHERE name = 'urgency';
  SELECT name FROM pragma_table_info('users') WHERE name = 'password';
  SELECT name FROM pragma_table_info('license_orders') WHERE name = 'duration_months'`);
if (tasks.results.length === 0) {
  execute('--command', 'ALTER TABLE tasks ADD COLUMN urgency TEXT');
}
if (users.results.length === 0) {
  execute('--command', "ALTER TABLE users ADD COLUMN password TEXT NOT NULL DEFAULT ''");
}
if (orders.results.length === 0) {
  execute('--command', 'ALTER TABLE license_orders ADD COLUMN duration_months INTEGER');
}
execute('--file', 'server/config/0002_release_auth.sql');
execute('--file', 'server/config/public_demo.sql');

const [demo] = execute('--command', "SELECT id FROM users WHERE id = 'local_demo_admin'");
if (demo.results.length === 0) {
  const password = await hashPassword('omni-local-demo');
  execute('--command', `INSERT OR IGNORE INTO company_tenants (id, company_name, start_date, expire_date)
    VALUES ('comp_1', 'OMNI ASSETS Demo', date('now'), date('now', '+60 days'));
    INSERT OR IGNORE INTO users (id, name, email, password, role, department, company_id)
    VALUES ('local_demo_admin', 'Quản trị viên demo', 'local-admin@omniassets.test', '${password}', 'ADMIN', 'Ban Giám Đốc', 'comp_1');`);
}

console.log('Local D1 ready. Demo login: local-admin@omniassets.test / omni-local-demo');
