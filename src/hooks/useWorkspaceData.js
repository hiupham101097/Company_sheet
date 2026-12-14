import { useEffect, useMemo, useState } from 'react';
import { api } from '../services/api';

const loaders = {
  summary: [api.getDashboardSummary, data => data?.stats && Array.isArray(data.urgentReminders)],
  license: [api.getLicenseStatus, data => data?.plan_code],
  settings: [api.getSettings, data => data?.settings],
  monthly: [api.getMonthlySummary, data => Array.isArray(data?.monthlyData)],
  assets: [api.getAssets, Array.isArray],
  finance: [api.getFinance, Array.isArray],
  tasks: [api.getTasks, Array.isArray],
  contracts: [api.getContracts, Array.isArray],
  handovers: [api.getHandovers, Array.isArray],
  attendance: [api.getAttendance, Array.isArray],
  attendanceToday: [api.getAttendanceToday, data => typeof data?.date === 'string' && 'record' in data],
  attendanceSummary: [api.getAttendanceSummary, data => data && typeof data === 'object'],
  users: [api.getUsers, Array.isArray]
};

const sharedResources = ['summary', 'license', 'settings', 'attendanceToday'];
const viewResources = {
  dashboard: ['summary'],
  assets: ['assets', 'users', 'settings'],
  finance: ['finance', 'monthly', 'settings'],
  tasks: ['tasks', 'users', 'settings'],
  contracts: ['contracts', 'handovers', 'users', 'settings'],
  attendance: ['attendance', 'attendanceSummary', 'users', 'settings'],
  users: ['users', 'settings'],
  categories: ['users', 'settings'],
  settings: ['users', 'settings']
};

export function useWorkspaceData(user, tab, dashboardYear, onSessionExpired) {
  const sessionId = user && user.role !== 'SUPER_ADMIN' ? `${user.company_id}/${user.id}` : null;
  const session = useMemo(() => ({ pending: new Map(), revision: 0 }), [sessionId]);
  const [store, setStore] = useState(null);
  const entries = store?.session === session ? store.entries : {};
  const canReadFinance = entries.summary?.value?.stats.canReadFinance === true;
  const dashboardFinanceKey = `dashboard-monthly:${dashboardYear}`;
  const required = viewResources[tab] || [];
  const related = tab === 'contracts' ? ['assets'] : [];

  function loadResources(keys) {
    if (!sessionId) return Promise.resolve();
    const revision = session.revision;
    const update = (key, fields) => {
      if (session.revision !== revision) return;
      setStore(current => {
        if (session.revision !== revision) return current;
        const previous = current?.session === session ? current.entries : {};
        return { session, entries: { ...previous, [key]: { ...previous[key], ...fields } } };
      });
    };

    return Promise.all([...new Set(keys)].map(key => {
      const ongoing = session.pending.get(key);
      if (ongoing) return ongoing;
      const [load, valid] = key.startsWith('dashboard-monthly:')
        ? [() => api.getMonthlySummary(Number(key.slice('dashboard-monthly:'.length))), loaders.monthly[1]]
        : loaders[key];
      update(key, { status: 'loading' });
      const request = Promise.resolve().then(() => load()).then(response => {
        if (response.success !== true || !valid(response.data)) throw new Error('Invalid API data');
        update(key, { status: 'ready', value: response.data });
      }).catch(error => {
        if (session.revision !== revision) return;
        if (error.status === 401) {
          session.revision += 1;
          onSessionExpired();
        } else {
          update(key, { status: error.status === 403 ? 'denied' : 'error', ...(error.status === 403 ? { value: undefined } : {}) });
        }
      }).finally(() => {
        if (session.pending.get(key) === request) session.pending.delete(key);
      });
      session.pending.set(key, request);
      return request;
    }));
  }

  useEffect(() => {
    loadResources(sharedResources);
    return () => {
      session.revision += 1;
      session.pending.clear();
    };
  }, [session]);

  useEffect(() => {
    loadResources([...required.filter(key => !sharedResources.includes(key)), ...related]);
  }, [session, tab]);

  useEffect(() => {
    if (tab === 'dashboard' && canReadFinance) loadResources([dashboardFinanceKey]);
  }, [session, tab, canReadFinance, dashboardFinanceKey]);

  async function refreshResources(keys) {
    const revision = session.revision;
    await Promise.all(keys.map(key => session.pending.get(key)));
    if (revision === session.revision) await loadResources(keys);
  }

  return {
    entries,
    dashboardFinance: entries[dashboardFinanceKey],
    dashboardYears: entries[dashboardFinanceKey]?.value?.availableYears
      || Object.entries(entries).find(([key, entry]) => key.startsWith('dashboard-monthly:') && entry.value)?.[1].value.availableYears,
    retryDashboardFinance: () => loadResources([dashboardFinanceKey]),
    required,
    retry: loadResources,
    refreshAttendance: () => refreshResources(tab === 'attendance'
      ? ['attendanceToday', 'attendance', 'attendanceSummary']
      : ['attendanceToday']),
    refresh: () => {
      const keys = [...sharedResources, ...required, ...related,
        ...(tab === 'dashboard' && canReadFinance ? [dashboardFinanceKey] : [])];
      return refreshResources(keys);
    }
  };
}
