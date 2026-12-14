import React, { lazy, Suspense, useState, useEffect, useRef } from 'react';
import { Sidebar } from './components/Layout/Sidebar';
import { Navbar } from './components/Layout/Navbar';
import { Footer } from './components/Layout/Footer';
import { AIAssistantWidget } from './components/AI/AIAssistantWidget';
import { UpgradeModal } from './components/License/UpgradeModal';
import { Login } from './components/Auth/Login';
import { ProfileModal } from './components/Profile/ProfileModal';
import { ZaloSupportModal } from './components/Common/ZaloSupportModal';
import { getTabFromPath, syncTabToUrlAndSeo } from './utils/seoRoutes';
import { getBrandDisplayName } from './utils/brandHelper';
import { api } from './services/api';
import { useWorkspaceData } from './hooks/useWorkspaceData';
import { Loader2 } from 'lucide-react';
import { getCurrentFinanceYear } from './utils/financeHelper';

const Dashboard = lazy(() => import('./components/Dashboard/Dashboard').then(module => ({ default: module.Dashboard })));
const AssetManager = lazy(() => import('./components/Assets/AssetManager').then(module => ({ default: module.AssetManager })));
const FinanceManager = lazy(() => import('./components/Finance/FinanceManager').then(module => ({ default: module.FinanceManager })));
const TaskManager = lazy(() => import('./components/Tasks/TaskManager').then(module => ({ default: module.TaskManager })));
const ContractManager = lazy(() => import('./components/Contracts/ContractManager').then(module => ({ default: module.ContractManager })));
const AttendanceManager = lazy(() => import('./components/Attendance/AttendanceManager').then(module => ({ default: module.AttendanceManager })));
const UserManager = lazy(() => import('./components/Users/UserManager').then(module => ({ default: module.UserManager })));
const CategoryManager = lazy(() => import('./components/Categories/CategoryManager').then(module => ({ default: module.CategoryManager })));
const SettingsManager = lazy(() => import('./components/Settings/SettingsManager').then(module => ({ default: module.SettingsManager })));
const SuperAdminPortal = lazy(() => import('./components/SuperAdmin/SuperAdminPortal').then(module => ({ default: module.SuperAdminPortal })));

export default function App() {
  const [currentUser, setCurrentUser] = useState(null);
  const [currentTab, setCurrentTab] = useState(() => getTabFromPath());
  const [dashboardYear, setDashboardYear] = useState(getCurrentFinanceYear);
  const [checkingSession, setCheckingSession] = useState(true);
  const [sessionError, setSessionError] = useState('');
  const [logoutError, setLogoutError] = useState('');

  const restoreSession = async () => {
    setCheckingSession(true);
    setSessionError('');
    try {
      const response = await api.getSession();
      const user = response.data.user;
      setCurrentTab(getTabFromPath(window.location.pathname, user.role));
      setCurrentUser(user);
    } catch (error) {
      if (error.status !== 401) setSessionError('Không thể kiểm tra phiên đăng nhập.');
    } finally {
      setCheckingSession(false);
    }
  };

  useEffect(() => {
    restoreSession();
  }, []);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const sidebarTriggerRef = useRef(null);
  const workspaceRef = useRef(null);

  // License & Paywall state
  const [isUpgradeModalOpen, setIsUpgradeModalOpen] = useState(false);
  const [upgradeTriggerReason, setUpgradeTriggerReason] = useState('');
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [isZaloModalOpen, setIsZaloModalOpen] = useState(false);
  const [supportContact, setSupportContact] = useState(null);

  useEffect(() => {
    if (!currentUser) return;
    let stale = false;
    api.getSupportContact().then(response => {
      if (!stale && response.success) setSupportContact(response.data);
    }).catch(() => {
      if (!stale) setSupportContact(null);
    });
    return () => { stale = true; };
  }, [currentUser]);

  const handleOpenUpgrade = (reason = '') => {
    setUpgradeTriggerReason(typeof reason === 'string' ? reason : '');
    setIsUpgradeModalOpen(true);
  };

  const { entries, required, retry, dashboardFinance, dashboardYears, retryDashboardFinance, refreshAttendance, refresh: loadAllData } = useWorkspaceData(
    currentUser,
    currentTab,
    dashboardYear,
    () => setCurrentUser(null)
  );
  const summaryData = entries.summary?.value;
  const licenseInfo = entries.license?.value;
  const companyName = summaryData?.company_name || licenseInfo?.company_name || currentUser?.company_name;
  const companySettings = entries.settings?.value?.settings;
  const monthlyData = entries.monthly?.value;
  const financeList = entries.finance?.value || [];
  const assets = entries.assets?.value || [];
  const tasks = entries.tasks?.value || [];
  const contracts = entries.contracts?.value || [];
  const handovers = entries.handovers?.value || [];
  const attendanceList = entries.attendance?.value;
  const attendanceSummary = entries.attendanceSummary?.value;
  const users = entries.users?.value || [];

  const brandName = getBrandDisplayName({
    licenseInfo,
    companyName: companyName || summaryData?.company_name || currentUser?.company_name,
    currentUser
  });

  // Đồng bộ hóa URL Slug, Document Title và Canonical SEO khi chuyển tab
  useEffect(() => {
    if (currentUser) syncTabToUrlAndSeo(currentTab, true, brandName);
  }, [currentTab, brandName, currentUser]);

  // Lắng nghe phím Back / Forward trên trình duyệt
  useEffect(() => {
    const handlePopState = (e) => {
      const targetTab = e.state?.tab || getTabFromPath(window.location.pathname, currentUser?.role);
      setCurrentTab(targetTab);
      syncTabToUrlAndSeo(targetTab, false, brandName);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [currentUser, brandName]);

  const handleLogout = async () => {
    setLogoutError('');
    try {
      await api.logout();
    } catch (error) {
      if (error.status !== 401) {
        setLogoutError('Không thể đăng xuất. Vui lòng thử lại.');
        return;
      }
    }
    setCurrentUser(null);
    setIsMobileSidebarOpen(false);
    setIsUpgradeModalOpen(false);
    setIsProfileModalOpen(false);
    setIsZaloModalOpen(false);
    setCurrentTab('dashboard');
    setDashboardYear(getCurrentFinanceYear());
    syncTabToUrlAndSeo('dashboard', true, 'OMNIASSETS');
  };

  if (checkingSession || sessionError) {
    return (
      <main className="grid min-h-screen place-items-center text-slate-700">
        {checkingSession ? <p role="status">Đang kiểm tra phiên đăng nhập…</p> : (
          <div role="alert">
            <p>{sessionError}</p>
            <button type="button" className="mt-2 underline" onClick={restoreSession}>Thử lại</button>
          </div>
        )}
      </main>
    );
  }

  if (!currentUser) {
    return (
      <Login
        onLoginSuccess={(user) => {
          setCurrentUser(user);
          const initialTab = getTabFromPath(window.location.pathname, user?.role);
          setCurrentTab(initialTab);
          syncTabToUrlAndSeo(initialTab, true, user?.company_name || 'OMNIASSETS');
        }}
      />
    );
  }

  const overdueCount = summaryData?.stats.overdueTasksCount;
  const effectiveRole = currentUser?.role === 'SUPER_ADMIN' ? 'ADMIN' : (currentUser?.role || 'STAFF');
  const failedResources = required.filter(key => entries[key]?.status === 'error');
  const accessDenied = required.some(key => entries[key]?.status === 'denied');
  const canRenderView = required.every(key => entries[key]?.value !== undefined);

  const closeSidebar = (restoreFocus = true) => {
    setIsMobileSidebarOpen(false);
    if (!isMobileSidebarOpen) return;
    const destination = restoreFocus ? sidebarTriggerRef.current : workspaceRef.current;
    destination?.focus({ preventScroll: true });
  };

  return (
    <div className="flex min-h-screen bg-surface-bg text-slate-800">
      {/* Sidebar Navigation */}
      <Sidebar
        currentTab={currentTab}
        setCurrentTab={setCurrentTab}
        userRole={currentUser?.role || 'STAFF'}
        currentUser={currentUser}
        companySettings={companySettings}
        overdueCount={overdueCount}
        isOpen={isMobileSidebarOpen}
        onClose={closeSidebar}
        licenseInfo={licenseInfo}
        supportContact={supportContact}
        onOpenUpgrade={handleOpenUpgrade}
        onOpenProfile={() => setIsProfileModalOpen(true)}
        onOpenZalo={() => setIsZaloModalOpen(true)}
        brandName={brandName}
        companyName={companyName}
      />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <Navbar
          urgentReminders={summaryData?.urgentReminders || []}
          remindersStatus={entries.summary?.status}
          remindersReady={Boolean(summaryData)}
          onCheckInSuccess={refreshAttendance}
          onRefreshReminders={() => retry(['summary'])}
          currentUser={currentUser}
          todayAttendance={entries.attendanceToday?.value}
          attendanceStatus={entries.attendanceToday?.status}
          onRetryAttendance={() => retry(['attendanceToday'])}
          onLogout={handleLogout}
          onToggleSidebar={() => setIsMobileSidebarOpen(!isMobileSidebarOpen)}
          isSidebarOpen={isMobileSidebarOpen}
          sidebarTriggerRef={sidebarTriggerRef}
          onNavigate={setCurrentTab}
          licenseInfo={licenseInfo}
          onOpenUpgrade={handleOpenUpgrade}
          onOpenProfile={() => setIsProfileModalOpen(true)}
          brandName={brandName}
          companyName={companyName}
        />

        <main ref={workspaceRef} tabIndex={-1} className="workspace-main mx-auto w-full flex-1">
          {currentUser.company_id === 'comp_public_demo' && (
            <aside aria-label="Phiên trải nghiệm" className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-pastel-50 px-3 py-2 text-sm text-slate-700">
              <p>Bạn đang trong bản demo. Đăng nhập tài khoản công ty để xem dữ liệu của bạn.</p>
              <button type="button" onClick={handleLogout} className="rounded-md px-2 py-1 font-semibold text-pastel-700 underline focus-visible:ring-2 focus-visible:ring-pastel-600">
                Thoát demo và đăng nhập
              </button>
            </aside>
          )}
          {logoutError && <p role="alert" className="mb-4 text-red-700">{logoutError}</p>}
          {failedResources.length > 0 && (
            <div role="alert" className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
              <p>{canRenderView ? 'Không thể làm mới dữ liệu. Bạn đang xem dữ liệu đã tải trước đó.' : 'Không thể tải dữ liệu của trang này.'}</p>
              <button type="button" onClick={() => retry(failedResources)} className="min-h-11 rounded-lg border border-red-200 bg-white px-4 font-semibold focus-visible:ring-2 focus-visible:ring-red-600">Thử lại</button>
            </div>
          )}
          <Suspense fallback={<p role="status" className="grid min-h-56 place-content-center text-sm text-slate-600">Đang mở trang…</p>}>
          {currentUser?.role === 'SUPER_ADMIN' ? (
            <SuperAdminPortal
              currentUser={currentUser}
              activeTab={['overview', 'companies', 'keys', 'plans', 'support-desk', 'announcements', 'revenue', 'settings'].includes(currentTab) ? currentTab : 'overview'}
              onNavigateTab={setCurrentTab}
            />
          ) : accessDenied ? (
            <p role="status" className="rounded-xl border border-pastel-200 bg-white p-5 text-sm">Bạn không có quyền truy cập dữ liệu của mục này.</p>
          ) : !canRenderView && failedResources.length === 0 ? (
            <div role="status" className="grid min-h-56 place-content-center justify-items-center gap-3 rounded-xl border border-pastel-200 bg-white p-6 text-slate-600">
              <Loader2 aria-hidden="true" className="size-6 text-pastel-700 motion-safe:animate-spin" />
              <p className="text-sm font-medium">Đang tải dữ liệu trang…</p>
            </div>
          ) : canRenderView ? (
            <div key={currentTab} className="workspace-view">

              {currentTab === 'dashboard' && (
                <Dashboard
                  summaryData={summaryData}
                  selectedYear={dashboardYear}
                  onYearChange={setDashboardYear}
                  availableYears={dashboardYears}
                  financeOverview={dashboardFinance?.value}
                  financeStatus={dashboardFinance?.status || 'loading'}
                  onRetryFinance={retryDashboardFinance}
                  onNavigate={setCurrentTab}
                  licenseInfo={licenseInfo}
                  onOpenUpgrade={handleOpenUpgrade}
                />
              )}

              {currentTab === 'assets' && (
                <AssetManager
                  assets={assets}
                  users={users}
                  userRole={effectiveRole}
                  currentUser={currentUser}
                  companySettings={companySettings}
                  onRefresh={loadAllData}
                  licenseInfo={licenseInfo}
                  onOpenUpgrade={handleOpenUpgrade}
                />
              )}

              {currentTab === 'finance' && (
                <FinanceManager
                  financeList={financeList}
                  monthlyData={monthlyData}
                  userRole={effectiveRole}
                  currentUser={currentUser}
                  companySettings={companySettings}
                  onRefresh={loadAllData}
                  licenseInfo={licenseInfo}
                  onOpenUpgrade={handleOpenUpgrade}
                />
              )}

              {currentTab === 'tasks' && (
                <TaskManager
                  tasks={tasks}
                  users={users}
                  currentUserId={currentUser?.id}
                  currentUser={currentUser}
                  userRole={effectiveRole}
                  companySettings={companySettings}
                  onRefresh={loadAllData}
                  licenseInfo={licenseInfo}
                  onOpenUpgrade={handleOpenUpgrade}
                />
              )}

              {currentTab === 'contracts' && (
                <ContractManager
                  contracts={contracts}
                  handovers={handovers}
                  assets={assets}
                  users={users}
                  currentUser={currentUser}
                  userRole={effectiveRole}
                  companySettings={companySettings}
                  onRefresh={loadAllData}
                  licenseInfo={licenseInfo}
                  onOpenUpgrade={handleOpenUpgrade}
                />
              )}

              {currentTab === 'attendance' && (
                <AttendanceManager
                  attendanceList={attendanceList}
                  users={users}
                  summary={attendanceSummary}
                  currentUser={currentUser}
                  userRole={effectiveRole}
                  companySettings={companySettings}
                  onRefresh={loadAllData}
                  licenseInfo={licenseInfo}
                  onOpenUpgrade={handleOpenUpgrade}
                />
              )}

              {currentTab === 'users' && (
                <UserManager
                  users={users}
                  userRole={effectiveRole}
                  currentUser={currentUser}
                  companySettings={companySettings}
                  onRefresh={loadAllData}
                  licenseInfo={licenseInfo}
                  onOpenUpgrade={handleOpenUpgrade}
                />
              )}

              {currentTab === 'categories' && (
                <CategoryManager
                  userRole={effectiveRole}
                  users={users}
                  currentUser={currentUser}
                  companySettings={companySettings}
                  onNavigate={setCurrentTab}
                  licenseInfo={licenseInfo}
                  onOpenUpgrade={handleOpenUpgrade}
                />
              )}

              {currentTab === 'settings' && (
                <SettingsManager
                  users={users}
                  currentUser={currentUser}
                  userRole={effectiveRole}
                  companySettings={companySettings}
                  onRefresh={loadAllData}
                  licenseInfo={licenseInfo}
                  onOpenUpgrade={handleOpenUpgrade}
                  onNavigate={setCurrentTab}
                />
              )}
            </div>
          ) : null}
          </Suspense>
        </main>

        {/* Footer: Thông tin liên hệ & Hỗ trợ khẩn cấp 24/7 */}
        <Footer
          brandName={brandName}
          companyName={companyName}
          licenseInfo={licenseInfo}
          supportContact={supportContact}
          onOpenUpgrade={handleOpenUpgrade}
          onNavigate={setCurrentTab}
          onOpenZalo={() => setIsZaloModalOpen(true)}
          userRole={currentUser?.role || 'STAFF'}
        />
      </div>

      {/* Floating AI Mascot Assistant - Chỉ hiển thị cho Doanh nghiệp (Admin, Manager, Staff). Quản trị nền tảng (SUPER_ADMIN) không cần AI */}
      {currentUser?.role !== 'SUPER_ADMIN' && (
        <AIAssistantWidget
          activeTab={currentTab}
          userRole={currentUser?.role || 'STAFF'}
          currentUser={currentUser}
          onNavigate={setCurrentTab}
        />
      )}

      {/* Upgrade / License Modal */}
      <UpgradeModal
        isOpen={isUpgradeModalOpen}
        onClose={() => setIsUpgradeModalOpen(false)}
        licenseInfo={licenseInfo}
        supportContact={supportContact}
        currentUser={currentUser}
        companyName={companyName}
        triggerReason={upgradeTriggerReason}
        onLicenseUpdated={loadAllData}
      />

      {/* User Personal Profile & Password Modal */}
      <ProfileModal
        isOpen={isProfileModalOpen}
        onClose={() => setIsProfileModalOpen(false)}
        currentUser={currentUser}
        onUserUpdated={setCurrentUser}
      />

      {/* Zalo Support QR Modal */}
      <ZaloSupportModal
        isOpen={isZaloModalOpen}
        contact={supportContact}
        onClose={() => setIsZaloModalOpen(false)}
      />
    </div>
  );
}
