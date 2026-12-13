import React, { useState, useEffect } from 'react';
import { Sidebar } from './components/Layout/Sidebar';
import { Navbar } from './components/Layout/Navbar';
import { Footer } from './components/Layout/Footer';
import { Dashboard } from './components/Dashboard/Dashboard';
import { AssetManager } from './components/Assets/AssetManager';
import { FinanceManager } from './components/Finance/FinanceManager';
import { TaskManager } from './components/Tasks/TaskManager';
import { ContractManager } from './components/Contracts/ContractManager';
import { AttendanceManager } from './components/Attendance/AttendanceManager';
import { UserManager } from './components/Users/UserManager';
import { CategoryManager } from './components/Categories/CategoryManager';
import { SettingsManager } from './components/Settings/SettingsManager';
import { AIAssistantWidget } from './components/AI/AIAssistantWidget';
import { UpgradeModal } from './components/License/UpgradeModal';
import { Login } from './components/Auth/Login';
import { SuperAdminPortal } from './components/SuperAdmin/SuperAdminPortal';
import { ProfileModal } from './components/Profile/ProfileModal';
import { ZaloSupportModal } from './components/Common/ZaloSupportModal';
import { getTabFromPath, syncTabToUrlAndSeo } from './utils/seoRoutes';
import { getBrandDisplayName } from './utils/brandHelper';
import { api } from './services/api';
import { Loader2 } from 'lucide-react';

export default function App() {
  const [currentUser, setCurrentUser] = useState(null);
  const [currentTab, setCurrentTab] = useState(() => getTabFromPath());
  const [checkingSession, setCheckingSession] = useState(true);
  const [sessionError, setSessionError] = useState('');
  const [dataError, setDataError] = useState('');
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
  const [loading, setLoading] = useState(false);

  // License & Paywall state
  const [licenseInfo, setLicenseInfo] = useState({ isDemo: true, tier: 'DEMO', limits: {} });
  const [isUpgradeModalOpen, setIsUpgradeModalOpen] = useState(false);
  const [upgradeTriggerReason, setUpgradeTriggerReason] = useState('');
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [isZaloModalOpen, setIsZaloModalOpen] = useState(false);

  const handleOpenUpgrade = (reason = '') => {
    setUpgradeTriggerReason(typeof reason === 'string' ? reason : '');
    setIsUpgradeModalOpen(true);
  };

  // Global State
  const [summaryData, setSummaryData] = useState(null);
  const [companyName, setCompanyName] = useState('');
  const [monthlyData, setMonthlyData] = useState(null);
  const [assets, setAssets] = useState([]);
  const [financeList, setFinanceList] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [contracts, setContracts] = useState([]);
  const [handovers, setHandovers] = useState([]);
  const [attendanceList, setAttendanceList] = useState([]);
  const [attendanceSummary, setAttendanceSummary] = useState(null);
  const [users, setUsers] = useState([]);
  const [companySettings, setCompanySettings] = useState({});

  // Tải dữ liệu toàn bộ hệ thống từ Cloudflare D1 (Dành riêng cho Doanh Nghiệp)
  const loadAllData = async () => {
    if (!currentUser) return;
    if (currentUser?.role === 'SUPER_ADMIN') {
      // Tài khoản Quản trị nền tảng (Master) quản lý hệ thống tổng thể, không tải dữ liệu vận hành cá thể của doanh nghiệp
      return;
    }
    try {
      setLoading(true);
      setDataError('');
      const optionalData = (request, fallback) => request.catch((error) => {
        if (error.status !== 403) throw error;
        return { data: fallback };
      });
      const [
        sumRes,
        monRes,
        assetRes,
        finRes,
        taskRes,
        ctrRes,
        handRes,
        attRes,
        attSumRes,
        usrRes,
        licRes,
        setRes
      ] = await Promise.all([
        api.getDashboardSummary(),
        optionalData(api.getMonthlySummary(), {}),
        optionalData(api.getAssets(), []),
        optionalData(api.getFinance(), []),
        api.getTasks(),
        optionalData(api.getContracts(), []),
        optionalData(api.getHandovers(), []),
        api.getAttendance(),
        api.getAttendanceSummary(),
        api.getUsers(),
        api.getLicenseStatus(),
        api.getSettings()
      ]);

      setSummaryData(sumRes?.data || { totalAssets: 0, pendingTasks: 0, urgentReminders: [] });

      const resolvedCompany =
        sumRes?.data?.company_name ||
        sumRes?.data?.companyName ||
        licRes?.data?.company_name ||
        licRes?.data?.companyName ||
        currentUser?.company_name ||
        '';
      if (resolvedCompany) {
        setCompanyName(resolvedCompany);
      }
      setMonthlyData(monRes.data);
      setAssets(assetRes.data || []);
      setFinanceList(finRes.data || []);
      setTasks(taskRes.data || []);
      setContracts(ctrRes.data || []);
      setHandovers(handRes.data || []);
      setAttendanceList(attRes.data || []);
      setAttendanceSummary(attSumRes.data);
      setUsers(usrRes.data || []);
      if (setRes?.data?.settings) {
        setCompanySettings(setRes.data.settings);
      }
      if (licRes && licRes.data) {
        setLicenseInfo(licRes.data);
      }
    } catch (err) {
      if (err.status === 401) {
        setCurrentUser(null);
        setSummaryData(null);
      } else {
        setDataError('Không thể đồng bộ dữ liệu. Vui lòng thử lại.');
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (currentUser) {
      loadAllData();
    }
  }, [currentUser]);

  // Xác định tên thương hiệu hiển thị (OMNIASSETS nếu demo, hoặc tên doanh nghiệp riêng)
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
    setSummaryData(null);
    setCompanyName('');
    setCompanySettings({});
    setCurrentTab('dashboard');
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

  const overdueCount = tasks.filter((t) => t.urgency === 'OVERDUE' && t.status !== 'COMPLETED').length;
  const effectiveRole = currentUser?.role === 'SUPER_ADMIN' ? 'ADMIN' : (currentUser?.role || 'STAFF');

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
        onClose={() => setIsMobileSidebarOpen(false)}
        licenseInfo={licenseInfo}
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
          onCheckInSuccess={loadAllData}
          currentUser={currentUser}
          attendanceList={attendanceList}
          onLogout={handleLogout}
          onToggleSidebar={() => setIsMobileSidebarOpen(!isMobileSidebarOpen)}
          onNavigate={setCurrentTab}
          licenseInfo={licenseInfo}
          onOpenUpgrade={handleOpenUpgrade}
          onOpenProfile={() => setIsProfileModalOpen(true)}
          brandName={brandName}
          companyName={companyName}
        />

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto animate-fade-in">
          {currentUser.company_id === 'comp_public_demo' && (
            <aside aria-label="Phiên trải nghiệm" className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-pastel-50 px-3 py-2 text-sm text-slate-700">
              <p>Bạn đang trong bản demo. Đăng nhập tài khoản công ty để xem dữ liệu của bạn.</p>
              <button type="button" onClick={handleLogout} className="rounded-md px-2 py-1 font-semibold text-pastel-700 underline focus-visible:ring-2 focus-visible:ring-pastel-600">
                Thoát demo và đăng nhập
              </button>
            </aside>
          )}
          {logoutError && <p role="alert" className="mb-4 text-red-700">{logoutError}</p>}
          {dataError && (
            <div role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 p-4 text-red-800">
              {dataError} <button type="button" onClick={loadAllData} className="ml-2 font-semibold underline">Thử lại</button>
            </div>
          )}
          {currentUser?.role === 'SUPER_ADMIN' ? (
            <SuperAdminPortal
              currentUser={currentUser}
              activeTab={['overview', 'companies', 'keys', 'plans', 'support-desk', 'announcements', 'revenue', 'settings'].includes(currentTab) ? currentTab : 'overview'}
              onNavigateTab={setCurrentTab}
            />
          ) : !summaryData && !dataError ? (
            <div className="h-96 flex flex-col items-center justify-center gap-3 text-slate-400">
              <Loader2 className="w-8 h-8 animate-spin text-pastel-500" />
              <p className="text-xs font-medium">Đang đồng bộ dữ liệu hệ thống...</p>
            </div>
          ) : summaryData ? (
            <>

              {currentTab === 'dashboard' && (
                <Dashboard
                  summaryData={summaryData}
                  monthlyData={monthlyData}
                  financeList={financeList}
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
            </>
          ) : null}
        </main>

        {/* Footer: Thông tin liên hệ & Hỗ trợ khẩn cấp 24/7 */}
        <Footer
          brandName={brandName}
          companyName={companyName}
          licenseInfo={licenseInfo}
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
        currentUser={currentUser}
        companyName={companyName}
        triggerReason={upgradeTriggerReason}
        onLicenseUpdated={(newInfo) => {
          setLicenseInfo(newInfo);
          loadAllData();
        }}
      />

      {/* User Personal Profile & Password Modal */}
      <ProfileModal
        isOpen={isProfileModalOpen}
        onClose={() => setIsProfileModalOpen(false)}
        currentUser={currentUser}
        onUserUpdated={(updatedUser) => {
          setCurrentUser(updatedUser);
          loadAllData();
        }}
      />

      {/* Zalo Support QR Modal */}
      <ZaloSupportModal
        isOpen={isZaloModalOpen}
        onClose={() => setIsZaloModalOpen(false)}
      />
    </div>
  );
}
