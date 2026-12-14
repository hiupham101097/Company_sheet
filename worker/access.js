import { hasPermission } from '../src/utils/permissionHelper.js';
import { readSession } from './auth.js';
import { allowsPublicDemo, publicDemoCompany } from './publicDemo.js';

const publicEndpoints = new Set([
  'POST /api/auth/login', 'POST /api/auth/send-registration-otp',
  'POST /api/auth/public-demo',
  'POST /api/auth/register-company', 'POST /api/auth/accept-invitation', 'GET /api/plans', 'GET /api/health',
  'GET /api/support/contact'
]);

const managementEndpoints = new Set([
  'PUT /api/settings', 'POST /api/mail/test', 'POST /api/mail/send-daily-reminders',
  'POST /api/mail/broadcast', 'POST /api/mail/send-management-notification'
]);

const managerPermissions = new Set(['assets_view', 'finance_view', 'finance_create', 'contracts_view', 'attendance_approve']);

export async function permissionsFor(c) {
  const user = c.get('user');
  if (['ADMIN', 'SUPER_ADMIN'].includes(user.role)) return () => true;
  if (!c.get('permissionSettings')) {
    const settings = await c.env.DB.prepare(`
      SELECT key, value FROM company_settings
      WHERE company_id = ? AND key IN ('dept_permissions', 'user_permissions')
    `).bind(user.company_id).all();
    c.set('permissionSettings', Object.fromEntries(settings.results.map(({ key, value }) => [key, value])));
  }
  return (permission) => hasPermission(user, c.get('permissionSettings'), permission)
    || (user.role === 'MANAGER' && managerPermissions.has(permission));
}

function routePermission(method, path) {
  if (path.startsWith('/api/assets')) return { GET: 'assets_view', POST: 'assets_create', PUT: 'assets_edit', DELETE: 'assets_delete' }[method];
  if (path.startsWith('/api/finance')) return { GET: 'finance_view', POST: 'finance_create', DELETE: 'finance_create' }[method];
  if (path.startsWith('/api/contracts/handover')) return method === 'GET' ? 'contracts_view' : 'assets_handover';
  if (path.startsWith('/api/contracts/ai/')) return 'contracts_ai';
  if (path.startsWith('/api/contracts')) return method === 'GET' ? 'contracts_view' : 'contracts_create';
  if (path === '/api/tasks' && method === 'POST') return 'tasks_create';
  if (path.startsWith('/api/tasks/') && method === 'DELETE') return 'tasks_delete';
  if (path === '/api/attendance/check') return 'attendance_checkin';
  if (path.startsWith('/api/attendance/') && method === 'PUT') return 'attendance_approve';
  if (path === '/api/mail/send-timesheet') return 'attendance_send_timesheet';
  return null;
}

export async function authorize(c, next) {
  const { method, path, url } = c.req;
  const endpoint = `${method} ${path}`;
  const origin = c.req.header('origin');
  const denied = () => c.json({ success: false, message: 'Bạn không có quyền thực hiện thao tác này.' }, 403);
  if (!['GET', 'HEAD', 'OPTIONS'].includes(method) && origin && origin !== new URL(url).origin) return denied();
  if (publicEndpoints.has(endpoint)) return next();

  const user = await readSession(c);
  if (!user) {
    return c.json({ success: false, message: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.' }, 401);
  }
  c.set('user', user);
  if (user.company_id === publicDemoCompany && !allowsPublicDemo(method, path)) {
    return c.json({ success: false, message: 'Bản demo cho phép xem dữ liệu mẫu. Đăng ký doanh nghiệp để lưu thay đổi.' }, 403);
  }

  if (user.role === 'SUPER_ADMIN') return next();
  if (!user.company_id || ['SYSTEM', 'ALL'].includes(user.company_id) || path.startsWith('/api/super-admin/')) return denied();
  if (user.role === 'ADMIN') return next();
  if (managementEndpoints.has(endpoint) && user.role !== 'MANAGER') return denied();
  if (method === 'POST' && path.startsWith('/api/license/')) return denied();

  const permission = routePermission(method, path);
  if (permission && !(await permissionsFor(c))(permission)) return denied();
  return next();
}

export function getTenantContext(c) {
  const { id, role, email, company_id } = c.get('user');
  const isSuperAdmin = role === 'SUPER_ADMIN';
  return { companyId: isSuperAdmin ? 'ALL' : company_id, isSuperAdmin, userId: id, role, email };
}
