export const publicDemoCompany = 'comp_public_demo';

export const publicDemoUsers = {
  ADMIN: 'public_demo_admin',
  MANAGER: 'public_demo_manager',
  STAFF: 'public_demo_staff',
};

const demoReads = new Set([
  '/api/auth/session', '/api/reports/dashboard-summary',
  '/api/finance/monthly-summary', '/api/assets', '/api/finance', '/api/tasks',
  '/api/contracts', '/api/contracts/handover/list', '/api/attendance',
  '/api/attendance/summary', '/api/attendance/today', '/api/users', '/api/license/status',
  '/api/settings', '/api/categories', '/api/reminders/status',
]);

export function allowsPublicDemo(method, path) {
  return (method === 'GET' && demoReads.has(path)) || (method === 'POST' && path === '/api/auth/logout');
}
