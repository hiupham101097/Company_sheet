import React, { lazy, Suspense } from 'react';
import {
  Laptop,
  TrendingUp,
  AlertCircle,
  CalendarCheck,
  ArrowUpRight,
  Clock,
  CheckCircle,
  FileSpreadsheet
} from 'lucide-react';
import { Badge } from '../Common/Badge';
import { exportToExcel } from '../../utils/exportExcel';
import { formatDateVN } from '../../utils/formatters';
import {
  FINANCE_TIMEZONE,
  getAvailableFinanceYears,
  getCurrentFinanceYear,
  getCurrentFinanceMonth
} from '../../utils/financeHelper';

const DashboardChart = lazy(() => import('./DashboardChart'));

export function Dashboard({
  summaryData, selectedYear, onYearChange, availableYears: apiYears,
  financeOverview, financeStatus = 'loading', onRetryFinance, onNavigate
}) {
  const stats = summaryData.stats;
  const canReadAssets = stats.canReadAssets !== false;
  const canReadContracts = stats.canReadContracts !== false;
  const canReadFinance = stats.canReadFinance !== false;
  const financeReady = Boolean(financeOverview);
  const staleFinance = financeReady && financeStatus === 'error';
  const reminders = summaryData.urgentReminders;
  const availableYears = apiYears || getAvailableFinanceYears([], selectedYear);
  const chartData = financeOverview?.monthlyData || [];
  const yearTxCount = financeOverview?.transactionCount;
  const currentYear = getCurrentFinanceYear();
  const summaryMatchesYear = stats.financeYear === selectedYear;
  const selectedRevenue = financeOverview?.totalRevenue ?? (summaryMatchesYear ? stats.totalRevenue : undefined);
  const selectedExpense = financeOverview?.totalExpense ?? (summaryMatchesYear ? stats.totalExpense : undefined);
  const selectedNetProfit = selectedRevenue === undefined || selectedExpense === undefined
    ? undefined : selectedRevenue - selectedExpense;

  const formatVND = (num) => {
    return num === undefined ? '—' : new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(num);
  };

  const handleExportQuickReport = () => {
    const reportData = [
      ...(canReadFinance && selectedRevenue !== undefined ? [
        { 'Chỉ số': 'Năm thống kê tài chính', 'Giá trị': selectedYear },
      ] : []),
      ...(canReadAssets ? [
        { 'Chỉ số': 'Tổng số lượng tài sản', 'Giá trị': stats.totalAssets || 0 },
        { 'Chỉ số': 'Tài sản đang cấp phát sử dụng', 'Giá trị': stats.inUseAssets || 0 },
        { 'Chỉ số': 'Tổng giá trị tài sản', 'Giá trị': formatVND(stats.totalAssetValue) },
      ] : []),
      ...(canReadFinance && selectedRevenue !== undefined ? [
        { 'Chỉ số': `Doanh thu (${selectedYear})`, 'Giá trị': formatVND(selectedRevenue) },
        { 'Chỉ số': `Chi phí vận hành (${selectedYear})`, 'Giá trị': formatVND(selectedExpense) },
        { 'Chỉ số': `Lợi nhuận ròng (${selectedYear})`, 'Giá trị': formatVND(selectedNetProfit) },
      ] : []),
      { 'Chỉ số': 'Công việc đang chờ xử lý', 'Giá trị': stats.pendingTasksCount || 0 },
      { 'Chỉ số': 'Công việc quá hạn', 'Giá trị': stats.overdueTasksCount || 0 },
      ...(canReadContracts ? [
        { 'Chỉ số': 'Hợp đồng đang hiệu lực', 'Giá trị': stats.activeContractsCount || 0 },
      ] : []),
    ];
    exportToExcel(reportData, `Bao_Cao_Tong_Hop_Doanh_Nghiep_${selectedYear}`, 'Tổng Quan');
  };

  const todayStr = new Intl.DateTimeFormat('vi-VN', {
    timeZone: FINANCE_TIMEZONE,
    weekday: 'long',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  }).format(new Date());

  // Tính toán tỷ lệ tăng trưởng đúng theo năm đang chọn & múi giờ VN
  const getRevenueGrowth = () => {
    if (selectedYear !== currentYear) {
      if (selectedRevenue === 0 && selectedExpense === 0 && yearTxCount === 0) {
        return { type: 'empty', label: `Chưa có dữ liệu năm ${selectedYear}` };
      }
      return {
        type: 'year',
        year: selectedYear,
        count: yearTxCount,
        label: `${yearTxCount} giao dịch trong năm ${selectedYear}`
      };
    }

    if (selectedRevenue === 0) {
      return { type: 'empty', label: `Chưa có doanh thu năm ${selectedYear}` };
    }

    if (!chartData || chartData.length === 0) return null;

    const currentMonthNum = getCurrentFinanceMonth(); // 1 - 12
    const currentIdx = chartData.findIndex((item) => item.month === `T${currentMonthNum}`);

    const curr = currentIdx >= 0 ? Number(chartData[currentIdx]?.revenue) || 0 : 0;
    let prev = currentIdx > 0 ? Number(chartData[currentIdx - 1]?.revenue) || 0 : 0;

    if (currentMonthNum === 1) prev = financeOverview?.previousDecemberRevenue || 0;

    if (curr === 0) {
      return { type: 'month_empty', label: `Tháng ${currentMonthNum}/${currentYear} chưa phát sinh` };
    }

    if (prev === 0 && curr > 0) {
      return { type: 'new', label: `Khởi tạo tháng ${currentMonthNum}/${currentYear}` };
    }

    if (prev > 0) {
      const diff = curr - prev;
      const rate = Math.round((diff / prev) * 100);
      return {
        type: rate >= 0 ? 'up' : 'down',
        percent: Math.abs(rate),
        label: `${rate >= 0 ? '+' : '-'}${Math.abs(rate)}% so với tháng trước`
      };
    }

    return null;
  };

  const revenueGrowth = getRevenueGrowth();

  return (
    <div className="overview-layout grid gap-5 sm:gap-7 xl:gap-8">
      <section className="overview-heading overview-banner flex flex-wrap items-end justify-between gap-x-6 gap-y-4 rounded-2xl px-5 py-6 sm:px-7 sm:py-7">
        <div className="min-w-0">
          <p className="text-sm capitalize text-pastel-200">{todayStr}</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-white sm:text-4xl">Tổng quan</h1>
        </div>
        <button type="button" onClick={handleExportQuickReport}
          disabled={canReadFinance && selectedRevenue === undefined}
          className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-white/20 bg-white/10 px-4 text-sm font-semibold text-white transition-colors hover:bg-white/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:opacity-60 motion-reduce:transition-none">
          <FileSpreadsheet size={16} aria-hidden="true" />
          Xuất báo cáo Excel
        </button>
      </section>

      <div className="overview-metrics grid gap-3 sm:gap-4 xl:gap-5">
        {/* Card 1: Tài sản */}
        {canReadAssets && (
          <article className="overview-metric relative min-w-0 rounded-xl border border-pastel-200 bg-white p-4 text-left sm:p-5">
            <button type="button" aria-labelledby="overview-assets" onClick={() => onNavigate('assets')}
              className="absolute inset-0 z-[1] rounded-xl hover:bg-pastel-50/30 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pastel-600" />
            <div className="flex items-center justify-between gap-2">
              <span id="overview-assets" className="text-sm font-semibold leading-snug text-slate-600">
                Tài sản & Thiết bị
              </span>
              <Laptop size={18} aria-hidden="true" className="shrink-0 text-pastel-700" />
            </div>
            <div className="mt-3">
              <p className="overview-figure">{stats.totalAssets || 0}</p>
              <p className="text-xs text-pastel-600 font-medium mt-1">
                Đang dùng: <span className="font-semibold text-slate-700">{stats.inUseAssets || 0}</span> • Bảo trì: <span className="font-semibold text-amber-600">{stats.maintenanceAssets || 0}</span>
              </p>
              <p className="mt-2 text-xs text-slate-600">
                Giá trị: <span className="font-semibold text-slate-700">{formatVND(stats.totalAssetValue)}</span>
              </p>
            </div>
          </article>
        )}

        {/* Card 2: Doanh thu */}
        {canReadFinance && (
          <article className="overview-metric relative min-w-0 rounded-xl border border-pastel-200 bg-white p-4 text-left sm:p-5">
            <button type="button" aria-labelledby="overview-finance" onClick={() => onNavigate('finance')}
              className="absolute inset-0 z-[1] rounded-xl hover:bg-pastel-50/30 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pastel-600" />
            <div className="flex items-center justify-between gap-2">
              <span id="overview-finance" className="text-sm font-semibold leading-snug text-slate-600">
                Doanh thu ({selectedYear})
              </span>
              <TrendingUp size={18} aria-hidden="true" className="shrink-0 text-pastel-700" />
            </div>
            <div key={selectedYear} className="overview-state-change mt-3">
              <p className="overview-figure">{formatVND(selectedRevenue)}</p>
              {financeReady && <div className="mt-1 flex min-h-5 flex-wrap items-center gap-1.5">
                {revenueGrowth?.type === 'up' && (
                  <>
                    <Badge variant="success">+{revenueGrowth.percent}%</Badge>
                    <span className="text-xs text-slate-600">so với tháng trước</span>
                  </>
                )}
                {revenueGrowth?.type === 'down' && (
                  <>
                    <Badge variant="danger">-{revenueGrowth.percent}%</Badge>
                    <span className="text-xs text-slate-600">so với tháng trước</span>
                  </>
                )}
                {revenueGrowth?.type === 'new' && (
                  <>
                    <Badge variant="success">Khởi tạo</Badge>
                    <span className="text-xs text-slate-600">{revenueGrowth.label}</span>
                  </>
                )}
                {revenueGrowth?.type === 'year' && (
                  <>
                    <Badge variant="info">Năm {revenueGrowth.year}</Badge>
                    <span className="text-xs text-slate-600">{revenueGrowth.label}</span>
                  </>
                )}
                {revenueGrowth?.type === 'month_empty' && (
                  <span className="text-xs text-slate-600 flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-400"></span>
                    {revenueGrowth.label}
                  </span>
                )}
                {(!revenueGrowth || revenueGrowth.type === 'empty') && (
                  <span className="text-xs text-slate-600 flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-slate-300"></span>
                    {revenueGrowth?.label || `Chưa có dữ liệu năm ${selectedYear}`}
                  </span>
                )}
              </div>}
              <p className="mt-2 text-xs text-slate-600">
                Lợi nhuận ròng: <span className={`font-semibold ${selectedNetProfit >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>{formatVND(selectedNetProfit)}</span>
              </p>
            </div>
          </article>
        )}

        {/* Card 3: Công việc */}
        <article data-overdue={stats.overdueTasksCount > 0} className="overview-metric relative min-w-0 rounded-xl border border-pastel-200 bg-white p-4 text-left sm:p-5">
          <button type="button" aria-labelledby="overview-tasks" onClick={() => onNavigate('tasks')}
            className="absolute inset-0 z-[1] rounded-xl hover:bg-pastel-50/30 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pastel-600" />
          <div className="flex items-center justify-between gap-2">
            <span id="overview-tasks" className="text-sm font-semibold leading-snug text-slate-600">
              Công việc & Nhắc hạn
            </span>
            <AlertCircle size={18} aria-hidden="true" className={`shrink-0 ${stats.overdueTasksCount > 0 ? 'text-rose-700' : 'text-pastel-700'}`} />
          </div>
          <div className="mt-3">
            <p className="overview-figure">{stats.pendingTasksCount || 0}</p>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              {stats.overdueTasksCount > 0 ? (
                <Badge key={stats.overdueTasksCount} variant="danger" className="overview-state-change">{stats.overdueTasksCount} quá hạn</Badge>
              ) : (
                <Badge key="on-track" variant="success" className="overview-state-change">Đúng tiến độ</Badge>
              )}
              <span className="text-xs text-slate-500">{stats.upcomingTasksCount || 0} sắp tới hạn</span>
            </div>
            <p className="mt-2 text-xs font-medium text-pastel-700">Xem bảng phân công nhiệm vụ →</p>
          </div>
        </article>

        {/* Card 4: Hợp đồng */}
        {canReadContracts && (
          <article className="overview-metric relative min-w-0 rounded-xl border border-pastel-200 bg-white p-4 text-left sm:p-5">
            <button type="button" aria-labelledby="overview-contracts" onClick={() => onNavigate('contracts')}
              className="absolute inset-0 z-[1] rounded-xl hover:bg-pastel-50/30 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pastel-600" />
            <div className="flex items-center justify-between gap-2">
              <span id="overview-contracts" className="text-sm font-semibold leading-snug text-slate-600">
                Hợp đồng & Vận hành
              </span>
              <CalendarCheck size={18} aria-hidden="true" className="shrink-0 text-pastel-700" />
            </div>
            <div className="mt-3">
              <p className="overview-figure">{stats.activeContractsCount || 0}</p>
              <p className="text-xs text-sky-600 font-medium mt-1">
                Hợp đồng đang hiệu lực
              </p>
              <p className="mt-2 text-xs text-slate-600">
                Quy mô nhân sự: <span className="font-semibold text-slate-700">{stats.totalUsersCount || 0} thành viên</span>
              </p>
            </div>
          </article>
        )}
      </div>

      {/* Main Content: Chart & Reminders Section */}
      <div className={`grid min-w-0 grid-cols-1 items-start gap-4 sm:gap-5 xl:gap-6 ${canReadFinance ? 'overview-detail-with-chart' : ''}`}>
        {/* Left 2 Cols: Revenue Trend Chart */}
        {canReadFinance && (
          <div className="min-w-0 rounded-xl border border-pastel-200 bg-white p-4 sm:p-6">
            {staleFinance && (
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
                <p role="status">Làm mới thất bại. Biểu đồ và số liệu tài chính đang dùng dữ liệu đã tải trước đó.</p>
                <button type="button" onClick={onRetryFinance} className="min-h-11 rounded-lg border border-amber-300 bg-white px-3 font-semibold focus-visible:ring-2 focus-visible:ring-amber-700">Thử lại</button>
              </div>
            )}
            <div className="mb-5 flex flex-wrap items-start justify-between gap-x-5 gap-y-3 sm:mb-6">
              <div className="min-w-0">
                <h2 className="text-base font-bold tracking-tight text-slate-900">Doanh thu và chi phí</h2>
                <p aria-live="polite" className="text-xs text-slate-600 mt-0.5">
                  {financeReady ? `${yearTxCount} giao dịch trong năm ${selectedYear}` : `Năm ${selectedYear}`}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-xs font-semibold">
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-pastel-500"></span>
                    <span className="text-slate-600">Doanh thu</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-rose-400"></span>
                    <span className="text-slate-600">Chi phí</span>
                  </div>
                </div>
                <span className="hidden sm:inline-block h-4 w-px bg-slate-200" aria-hidden="true" />
                <select
                  aria-label="Chọn năm biểu đồ doanh thu và chi phí"
                  value={selectedYear}
                  onChange={event => onYearChange(Number(event.currentTarget.value))}
                  className="min-h-11 rounded-lg border border-pastel-300 bg-pastel-50 px-2.5 text-sm font-semibold text-slate-700 focus-visible:ring-2 focus-visible:ring-pastel-600"
                >
                  {availableYears.map((yr) => (
                    <option key={yr} value={yr}>
                      Năm {yr}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div aria-busy={financeStatus === 'loading'} className="h-56 w-full min-w-0 sm:h-72 2xl:h-80">
              {!financeReady ? (
                <div role="status" className="grid h-full place-content-center justify-items-center gap-3 rounded-lg bg-pastel-50 p-4 text-center text-sm text-slate-700">
                  <p>{financeStatus === 'loading' ? 'Đang tải biểu đồ…' : financeStatus === 'denied' ? 'Bạn không có quyền xem chi tiết biểu đồ.' : 'Chưa tải được biểu đồ.'}</p>
                  {financeStatus === 'error' && (
                    <button type="button" onClick={onRetryFinance} className="min-h-11 rounded-lg border border-pastel-300 bg-white px-4 font-semibold text-pastel-700 focus-visible:ring-2 focus-visible:ring-pastel-600">Thử lại</button>
                  )}
                </div>
              ) : (
                <Suspense fallback={<p role="status" className="grid h-full place-content-center text-sm text-slate-600">Đang mở biểu đồ…</p>}>
                  <DashboardChart key={selectedYear} data={chartData} formatVND={formatVND} />
                </Suspense>
              )}
            </div>
          </div>
        )}

        {/* Right 1 Col: Urgent Reminders */}
        <div className="min-w-0 rounded-xl border border-pastel-200 bg-white p-4 sm:p-6">
          <div>
            <div className="flex items-center justify-between pb-3.5 border-b border-slate-100 flex-wrap gap-2">
              <div>
                <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                  <Clock size={16} className="text-pastel-600" />
                  <span>Nhắc hạn</span>
                </h2>
              </div>
              <button
                onClick={() => onNavigate('tasks')}
                className="min-h-9 rounded-md text-sm font-semibold text-pastel-700 hover:underline focus-visible:ring-2 focus-visible:ring-pastel-600"
              >
                Xem tất cả →
              </button>
            </div>

            <div className="mt-3 divide-y divide-pastel-100">
              {reminders.length === 0 ? (
                <div className="text-center py-10">
                  <CheckCircle size={36} className="mx-auto text-emerald-400" />
                  <p className="mt-2 text-sm font-semibold text-slate-700">Không có mục nhắc hạn</p>
                </div>
              ) : (
                reminders.slice(0, 5).map((item) => (
                  <button type="button"
                    key={item.id}
                    onClick={() => onNavigate(item.id.startsWith('ctr_') ? 'contracts' : 'tasks')}
                    data-level={item.level}
                    className="overview-reminder block w-full rounded-md py-3 pl-3 pr-2 text-left hover:bg-pastel-50 focus-visible:ring-2 focus-visible:ring-pastel-600"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs font-semibold text-slate-800 line-clamp-2 leading-relaxed">
                        {item.title}
                      </p>
                      <Badge
                        variant={item.level === 'danger' ? 'danger' : item.level === 'warning' ? 'warning' : 'info'}
                        key={item.level}
                        className="overview-state-change shrink-0"
                      >
                        {item.level === 'danger' ? 'Quá hạn' : 'Sắp tới'}
                      </Badge>
                    </div>
                    <p className="text-xs text-slate-600 mt-1 font-mono">
                      Hạn xử lý: {formatDateVN(item.date)}
                    </p>
                  </button>
                ))
              )}
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-slate-100">
            <button
              onClick={() => onNavigate('tasks')}
              className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-pastel-200 bg-pastel-50 px-4 py-2.5 text-xs font-bold text-pastel-700 transition-colors hover:bg-pastel-100 focus-visible:ring-2 focus-visible:ring-pastel-600 motion-reduce:transition-none"
            >
              <span>Xem Bảng Phân Công Công Việc</span>
              <ArrowUpRight size={14} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
