import React, { useState, useMemo } from 'react';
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
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid
} from 'recharts';
import { Badge } from '../Common/Badge';
import { exportToExcel } from '../../utils/exportExcel';
import { formatDateVN } from '../../utils/formatters';
import {
  FINANCE_TIMEZONE,
  getAvailableFinanceYears,
  getCurrentFinanceYear,
  getCurrentFinanceMonth,
  buildMonthlyFinanceData,
  countFinanceTransactionsForYear,
  summarizeFinanceForYear
} from '../../utils/financeHelper';

export function Dashboard({ summaryData, monthlyData, financeList = [], onNavigate }) {
  const [selectedYear, setSelectedYear] = useState(getCurrentFinanceYear);
  const stats = summaryData?.stats || {};
  const canReadAssets = stats.canReadAssets !== false;
  const canReadContracts = stats.canReadContracts !== false;
  const canReadFinance = stats.canReadFinance !== false;
  const reminders = summaryData?.urgentReminders || [];

  const availableYears = useMemo(
    () => getAvailableFinanceYears(financeList, monthlyData?.year),
    [financeList, monthlyData?.year]
  );

  const chartData = useMemo(() => {
    if (financeList.length > 0) {
      return buildMonthlyFinanceData(financeList, selectedYear);
    }
    if (monthlyData?.year === selectedYear && Array.isArray(monthlyData?.monthlyData)) {
      return monthlyData.monthlyData;
    }
    return buildMonthlyFinanceData([], selectedYear);
  }, [financeList, monthlyData, selectedYear]);

  const yearTxCount = useMemo(
    () => countFinanceTransactionsForYear(financeList, selectedYear),
    [financeList, selectedYear]
  );

  const selectedYearSummary = useMemo(
    () => summarizeFinanceForYear(financeList, selectedYear),
    [financeList, selectedYear]
  );

  const currentYear = getCurrentFinanceYear();
  const hasFinanceList = financeList.length > 0;
  const fallbackYearMatches = (stats.financeYear || monthlyData?.year) === selectedYear;
  const selectedRevenue = hasFinanceList
    ? selectedYearSummary.totalRevenue
    : (fallbackYearMatches ? Number(stats.totalRevenue) || 0 : 0);
  const selectedExpense = hasFinanceList
    ? selectedYearSummary.totalExpense
    : (fallbackYearMatches ? Number(stats.totalExpense) || 0 : 0);
  const selectedNetProfit = selectedRevenue - selectedExpense;

  const formatVND = (num) => {
    return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(num || 0);
  };

  const handleExportQuickReport = () => {
    const reportData = [
      ...(canReadFinance ? [
        { 'Chỉ số': 'Năm thống kê tài chính', 'Giá trị': selectedYear },
      ] : []),
      ...(canReadAssets ? [
        { 'Chỉ số': 'Tổng số lượng tài sản', 'Giá trị': stats.totalAssets || 0 },
        { 'Chỉ số': 'Tài sản đang cấp phát sử dụng', 'Giá trị': stats.inUseAssets || 0 },
        { 'Chỉ số': 'Tổng giá trị tài sản', 'Giá trị': formatVND(stats.totalAssetValue) },
      ] : []),
      ...(canReadFinance ? [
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

    if (currentMonthNum === 1 && hasFinanceList) {
      const prevYearList = buildMonthlyFinanceData(financeList, currentYear - 1);
      prev = Number(prevYearList[11]?.revenue) || 0;
    }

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
    <div className="overview-layout space-y-5 sm:space-y-6">
      <section className="flex flex-wrap items-end justify-between gap-3 border-b border-pastel-200 pb-4">
        <div className="min-w-0">
          <p className="text-sm capitalize text-slate-600">{todayStr}</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Tổng quan</h1>
        </div>
        <button type="button" onClick={handleExportQuickReport}
          className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-pastel-300 bg-white px-3 text-sm font-semibold text-pastel-700 hover:bg-pastel-50 focus-visible:ring-2 focus-visible:ring-pastel-600">
          <FileSpreadsheet size={16} aria-hidden="true" />
          Xuất báo cáo Excel
        </button>
      </section>

      <div className="overview-metrics grid gap-3 sm:gap-4">
        {/* Card 1: Tài sản */}
        {canReadAssets && (
          <article className="relative min-w-0 rounded-xl border border-pastel-200 bg-white p-4 text-left sm:p-5">
            <button type="button" aria-labelledby="overview-assets" onClick={() => onNavigate('assets')}
              className="absolute inset-0 z-[1] rounded-xl hover:bg-pastel-50/30 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pastel-600" />
            <div className="flex items-center justify-between gap-2">
              <span id="overview-assets" className="text-sm font-semibold leading-snug text-slate-600">
                Tài sản & Thiết bị
              </span>
              <div className="size-8 shrink-0 rounded-lg bg-pastel-100 text-pastel-600 flex items-center justify-center ">
                <Laptop size={20} />
              </div>
            </div>
            <div className="mt-3">
              <h3 className="break-words text-xl font-bold tabular-nums tracking-tight text-slate-900 sm:text-2xl">{stats.totalAssets || 0}</h3>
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
          <article className="relative min-w-0 rounded-xl border border-pastel-200 bg-white p-4 text-left sm:p-5">
            <button type="button" aria-labelledby="overview-finance" onClick={() => onNavigate('finance')}
              className="absolute inset-0 z-[1] rounded-xl hover:bg-pastel-50/30 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pastel-600" />
            <div className="flex items-center justify-between gap-2">
              <span id="overview-finance" className="text-sm font-semibold leading-snug text-slate-600">
                Doanh thu ({selectedYear})
              </span>
              <div className="size-8 shrink-0 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center ">
                <TrendingUp size={20} />
              </div>
            </div>
            <div className="mt-3">
              <h3 className="break-words text-xl font-bold tabular-nums tracking-tight text-slate-900 sm:text-2xl">{formatVND(selectedRevenue)}</h3>
              <div className="mt-1 flex min-h-5 flex-wrap items-center gap-1.5">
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
              </div>
              <p className="mt-2 text-xs text-slate-600">
                Lợi nhuận ròng: <span className={`font-semibold ${selectedNetProfit >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>{formatVND(selectedNetProfit)}</span>
              </p>
            </div>
          </article>
        )}

        {/* Card 3: Công việc */}
        <article className="relative min-w-0 rounded-xl border border-pastel-200 bg-white p-4 text-left sm:p-5">
          <button type="button" aria-labelledby="overview-tasks" onClick={() => onNavigate('tasks')}
            className="absolute inset-0 z-[1] rounded-xl hover:bg-pastel-50/30 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pastel-600" />
          <div className="flex items-center justify-between gap-2">
            <span id="overview-tasks" className="text-sm font-semibold leading-snug text-slate-600">
              Công việc & Nhắc hạn
            </span>
            <div className={`size-8 shrink-0 rounded-lg flex items-center justify-center  ${stats.overdueTasksCount > 0 ? 'bg-rose-50 text-rose-600' : 'bg-pastel-100 text-pastel-600'
              }`}>
              <AlertCircle size={20} />
            </div>
          </div>
          <div className="mt-3">
            <h3 className="break-words text-xl font-bold tabular-nums tracking-tight text-slate-900 sm:text-2xl">{stats.pendingTasksCount || 0}</h3>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              {stats.overdueTasksCount > 0 ? (
                <Badge variant="danger">{stats.overdueTasksCount} quá hạn</Badge>
              ) : (
                <Badge variant="success">Đúng tiến độ</Badge>
              )}
              <span className="text-xs text-slate-500">{stats.upcomingTasksCount || 0} sắp tới hạn</span>
            </div>
            <p className="mt-2 text-xs font-medium text-pastel-700">Xem bảng phân công nhiệm vụ →</p>
          </div>
        </article>

        {/* Card 4: Hợp đồng */}
        {canReadContracts && (
          <article className="relative min-w-0 rounded-xl border border-pastel-200 bg-white p-4 text-left sm:p-5">
            <button type="button" aria-labelledby="overview-contracts" onClick={() => onNavigate('contracts')}
              className="absolute inset-0 z-[1] rounded-xl hover:bg-pastel-50/30 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pastel-600" />
            <div className="flex items-center justify-between gap-2">
              <span id="overview-contracts" className="text-sm font-semibold leading-snug text-slate-600">
                Hợp đồng & Vận hành
              </span>
              <div className="size-8 shrink-0 rounded-lg bg-sky-50 text-sky-600 flex items-center justify-center ">
                <CalendarCheck size={20} />
              </div>
            </div>
            <div className="mt-3">
              <h3 className="break-words text-xl font-bold tabular-nums tracking-tight text-slate-900 sm:text-2xl">{stats.activeContractsCount || 0}</h3>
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
      <div className={`grid min-w-0 grid-cols-1 items-start gap-4 sm:gap-5 ${canReadFinance ? 'overview-detail-with-chart' : ''}`}>
        {/* Left 2 Cols: Revenue Trend Chart */}
        {canReadFinance && (
          <div className="min-w-0 rounded-xl border border-pastel-200 bg-white p-4 sm:p-5">
            <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-base font-bold tracking-tight text-slate-900">Doanh thu và chi phí</h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  {yearTxCount} giao dịch trong năm {selectedYear}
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
                  onChange={(e) => setSelectedYear(Number(e.target.value))}
                  className="min-h-9 rounded-lg border border-pastel-200 bg-white px-2.5 text-sm font-semibold text-slate-700 focus-visible:ring-2 focus-visible:ring-pastel-600"
                >
                  {availableYears.map((yr) => (
                    <option key={yr} value={yr}>
                      Năm {yr}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="h-56 w-full min-w-0 sm:h-72">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id="colorRev" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#4E9F8E" stopOpacity={0.4} />
                      <stop offset="95%" stopColor="#4E9F8E" stopOpacity={0.0} />
                    </linearGradient>
                    <linearGradient id="colorExp" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#FB7185" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#FB7185" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                  <XAxis dataKey="month" stroke="#64748B" fontSize={11} minTickGap={12} tickLine={false} />
                  <YAxis
                    stroke="#64748B"
                    width={48}
                    fontSize={11}
                    tickLine={false}
                    tickFormatter={(val) => `${(val / 1000000).toFixed(0)}Tr`}
                  />
                  <Tooltip
                    formatter={(value) => [formatVND(value), '']}
                    labelStyle={{ fontWeight: 'bold', color: '#1E293B', fontSize: '12px' }}
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      borderRadius: '16px',
                      border: '1px solid #CEE8DD',
                      boxShadow: '0 8px 24px rgba(78, 159, 142, 0.12)',
                      fontSize: '12px'
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="revenue"
                    name="Doanh thu"
                    stroke="#4E9F8E"
                    strokeWidth={2.5}
                    isAnimationActive={false}
                    fillOpacity={1}
                    fill="url(#colorRev)"
                  />
                  <Area
                    type="monotone"
                    dataKey="expense"
                    name="Chi phí"
                    stroke="#FB7185"
                    strokeWidth={2}
                    isAnimationActive={false}
                    fillOpacity={1}
                    fill="url(#colorExp)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {/* Right 1 Col: Urgent Reminders */}
        <div className="min-w-0 rounded-xl border border-pastel-200 bg-white p-4 sm:p-5">
          <div>
            <div className="flex items-center justify-between pb-3.5 border-b border-slate-100 flex-wrap gap-2">
              <div>
                <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                  <Clock size={16} className="text-pastel-600" />
                  <span>Nhắc hạn</span>
                </h2>
                <span className="mt-1 inline-block text-xs text-slate-600">
                  Làm mới lúc 06:00 mỗi ngày
                </span>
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
                  <p className="text-xs font-semibold text-slate-700 mt-2">Mọi công việc đều đúng tiến độ!</p>
                  <p className="text-xs text-slate-600 mt-0.5">Không có việc hoặc hợp đồng quá hạn</p>
                </div>
              ) : (
                reminders.slice(0, 5).map((item) => (
                  <button type="button"
                    key={item.id}
                    onClick={() => onNavigate(item.id.startsWith('ctr_') ? 'contracts' : 'tasks')}
                    className="block w-full rounded-md px-2 py-3 text-left hover:bg-pastel-50 focus-visible:ring-2 focus-visible:ring-pastel-600"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs font-semibold text-slate-800 line-clamp-2 leading-relaxed">
                        {item.title}
                      </p>
                      <Badge
                        variant={item.level === 'danger' ? 'danger' : item.level === 'warning' ? 'warning' : 'info'}
                        className="shrink-0"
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
              className="w-full py-2.5 px-4 bg-pastel-50 hover:bg-pastel-100 text-pastel-700 text-xs font-bold rounded-xl border border-pastel-200 flex items-center justify-center gap-2 transition-all shadow-xs"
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
