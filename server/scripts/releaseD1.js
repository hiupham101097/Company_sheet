import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';

const [mode, database, ...options] = process.argv.slice(2);
const accountId = options.find((option) => option !== '--local');
if (!['apply', 'verify', 'verify-release', 'reset-password'].includes(mode) || !database || !/^[a-zA-Z0-9_-]+$/.test(database)
    || (mode === 'reset-password' ? !/^[a-zA-Z0-9_-]+$/.test(accountId || '') : Boolean(accountId))) {
  throw new Error('Usage: db:migrate or db:verify -- DATABASE [--local], or db:reset-password -- DATABASE USER_ID [--local]');
}
const local = options.includes('--local');
const wrangler = resolve('node_modules/wrangler/bin/wrangler.js');

function run(args, json = false) {
  const child = spawnSync(process.execPath, [wrangler, ...args], { encoding: 'utf8',
    stdio: json ? 'pipe' : 'inherit', env: { ...process.env, FORCE_COLOR: '0' } });
  if (child.status !== 0) {
    throw new Error(child.error?.message || (json && (child.stderr?.trim() || child.stdout?.trim())) || 'Wrangler command failed.');
  }
  return json ? JSON.parse(child.stdout) : null;
}

function query(sql) {
  return run(['d1', 'execute', database, local ? '--local' : '--remote', '--json', '--command', sql], true);
}

const required = {
  users: ['company_id', 'password', 'status'],
  company_tenants: ['id', 'plan_code', 'license_status'],
  company_settings: ['company_id', 'key', 'value'],
  assets: ['company_id'], finance: ['company_id'], contracts: ['company_id', 'terms', 'appendices'],
  handover_protocols: ['company_id'], attendance: ['company_id'], categories: ['company_id'],
  tasks: ['company_id', 'urgency'], ai_contract_templates: ['company_id'],
  license_orders: ['company_id', 'payment_status', 'duration_months'], license_keys: ['company_id', 'status', 'activated_at']
};
const repairableColumns = {
  'tasks.urgency': 'ALTER TABLE tasks ADD COLUMN urgency TEXT',
  'contracts.terms': 'ALTER TABLE contracts ADD COLUMN terms TEXT',
  'contracts.appendices': 'ALTER TABLE contracts ADD COLUMN appendices TEXT',
  'license_keys.activated_at': 'ALTER TABLE license_keys ADD COLUMN activated_at DATETIME',
  'license_orders.duration_months': 'ALTER TABLE license_orders ADD COLUMN duration_months INTEGER'
};
function missingColumns() {
  const columns = query(Object.keys(required).map((table) => `SELECT name FROM pragma_table_info('${table}')`).join('; '));
  return Object.entries(required).flatMap(([table, expected], index) => {
    const actual = columns[index].results.map(({ name }) => name);
    return expected.filter((name) => !actual.includes(name)).map((name) => `${table}.${name}`);
  });
}

const missing = missingColumns();
if (mode === 'apply') {
  const incompatible = missing.filter((column) => !repairableColumns[column]);
  if (incompatible.length) throw new Error(`D1 is missing baseline columns: ${incompatible.join(', ')}`);
  if (!local) run(['d1', 'time-travel', 'info', database]);
  if (missing.length) query(missing.map((column) => repairableColumns[column]).join('; '));
  run(['d1', 'execute', database, local ? '--local' : '--remote', '--file', 'server/config/0002_release_auth.sql']);
} else if (missing.length) {
  throw new Error(`D1 schema needs migration: ${missing.join(', ')}`);
}

const [marker] = query("SELECT name FROM sqlite_schema WHERE type = 'table' AND name = 'app_schema_migrations'");
if (!marker.results.length) throw new Error('Release migration is missing. Run npm run db:migrate for this database.');
const [version] = query("SELECT version FROM app_schema_migrations WHERE version = '0002_release_auth'");
if (!version.results.length) throw new Error('D1 migration 0002_release_auth is missing.');
if (mode === 'verify-release' && !local) {
  const secrets = run(['secret', 'list'], true);
  if (!secrets.some(({ name }) => name === 'APP_OTP_SECRET')) {
    throw new Error('Configure APP_OTP_SECRET on the Worker before deploying.');
  }
  const [defaults] = query("SELECT count(*) AS total FROM users WHERE status = 'ACTIVE' AND password IN ('123456', 'omni-local-demo')");
  if (defaults.results[0].total) throw new Error('Reset the remaining active accounts with default passwords before deploying.');
}
if (mode === 'reset-password') {
  const password = process.env.APP_NEW_ACCOUNT_PASSWORD?.trim();
  if (!password || password.length < 12 || password.length > 256 || password === 'omni-local-demo') {
    throw new Error('Set APP_NEW_ACCOUNT_PASSWORD to a fresh password between 12 and 256 characters.');
  }
  const { hashPassword } = await import('../../worker/auth.js');
  const hash = await hashPassword(password);
  const [updated] = query(`UPDATE users SET password = '${hash}' WHERE id = '${accountId}' AND status = 'ACTIVE';
    DELETE FROM auth_sessions WHERE user_id = '${accountId}' AND changes() = 1`);
  if (updated.meta.changes !== 1) throw new Error('Active account not found.');
  console.log('Password updated and existing sessions revoked.');
}
console.log(`Verified D1 schema for ${database} (${local ? 'local' : 'remote'}).`);
