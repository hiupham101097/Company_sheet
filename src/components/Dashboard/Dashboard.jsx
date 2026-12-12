import React, { useState, useMemo } from 'react';
import {
  Laptop,
  TrendingUp,
  AlertCircle,
  CalendarCheck,
  ArrowUpRight,
  Clock,
  CheckCircle,
  FileSpreadsheet,
  Activity,
  Layers,
  Sparkles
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
    <div className="space-y-6">
      {/* Welcome & System Status Banner */}
      <div className="p-6 rounded-3xl bg-gradient-to-r from-pastel-600 via-pastel-500 to-pastel-600 text-white shadow-soft-lg flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="px-2.5 py-0.5 rounded-full bg-white/20 backdrop-blur-md text-[11px] font-semibold text-white inline-flex items-center gap-1.5">
              <Sparkles size={12} />
              <span>Hệ thống điều hành doanh nghiệp</span>
            </span>
            <span className="text-white/80 text-xs capitalize">• {todayStr}</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight">
            Bảng Điều Khiển Tổng Quan
          </h2>
          <p className="text-xs sm:text-sm text-pastel-100 mt-1 max-w-xl">
            Tổng quan vận hành tài sản, tài chính, hợp đồng, tiến độ công việc và nhân sự thời gian thực.
          </p>
        </div>

        <button
          onClick={handleExportQuickReport}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-white text-pastel-700 hover:bg-pastel-50 rounded-xl text-xs font-bold shadow-soft hover:shadow-soft-lg transition-all shrink-0"
        >
          <FileSpreadsheet size={16} className="text-pastel-600" />
          <span>Xuất Báo Cáo Excel</span>
        </button>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Tài sản */}
        {canReadAssets && (
          <div
            onClick={() => onNavigate('assets')}
            className="bg-white p-5 rounded-2xl border border-pastel-200/90 shadow-soft card-hover cursor-pointer group"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Tài sản & Thiết bị
              </span>
              <div className="w-10 h-10 rounded-xl bg-pastel-100 text-pastel-600 flex items-center justify-center group-hover:scale-105 transition-transform">
                <Laptop size={20} />
              </div>
            </div>
            <div className="mt-3">
              <h3 className="text-2xl font-bold text-slate-800 tracking-tight">{stats.totalAssets || 0}</h3>
              <p className="text-xs text-pastel-600 font-medium mt-1">
                Đang dùng: <span className="font-semibold text-slate-700">{stats.inUseAssets || 0}</span> • Bảo trì: <span className="font-semibold text-amber-600">{stats.maintenanceAssets || 0}</span>
              </p>
              <p className="text-[11px] text-slate-400 mt-2">
                Giá trị: <span className="font-semibold text-slate-700">{formatVND(stats.totalAssetValue)}</span>
              </p>
            </div>
          </div>
        )}

        {/* Card 2: Doanh thu */}
        {canReadFinance && (
          <div
            onClick={() => onNavigate('finance')}
            className="bg-white p-5 rounded-2xl border border-pastel-200/90 shadow-soft card-hover cursor-pointer group"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Doanh thu ({selectedYear})
              </span>
              <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center group-hover:scale-105 transition-transform">
                <TrendingUp size={20} />
              </div>
            </div>
            <div className="mt-3">
              <h3 className="text-2xl font-bold text-slate-800 tracking-tight">{formatVND(selectedRevenue)}</h3>
              <div className="flex items-center gap-1.5 mt-1 min-h-[20px]">
                {revenueGrowth?.type === 'up' && (
                  <>
                    <Badge variant="success">+{revenueGrowth.percent}%</Badge>
                    <span className="text-xs text-slate-400">so với tháng trước</span>
                  </>
                )}
                {revenueGrowth?.type === 'down' && (
                  <>
                    <Badge variant="danger">-{revenueGrowth.percent}%</Badge>
                    <span className="text-xs text-slate-400">so với tháng trước</span>
                  </>
                )}
                {revenueGrowth?.type === 'new' && (
                  <>
                    <Badge variant="success">Khởi tạo</Badge>
                    <span className="text-xs text-slate-400">{revenueGrowth.label}</span>
                  </>
                )}
                {revenueGrowth?.type === 'year' && (
                  <>
                    <Badge variant="info">Năm {revenueGrowth.year}</Badge>
                    <span className="text-xs text-slate-400">{revenueGrowth.label}</span>
                  </>
                )}
                {revenueGrowth?.type === 'month_empty' && (
                  <span className="text-xs text-slate-400 flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-400"></span>
                    {revenueGrowth.label}
                  </span>
                )}
                {(!revenueGrowth || revenueGrowth.type === 'empty') && (
                  <span className="text-xs text-slate-400 flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-slate-300"></span>
                    {revenueGrowth?.label || `Chưa có dữ liệu năm ${selectedYear}`}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-400 mt-2">
                Lợi nhuận ròng: <span className={`font-semibold ${selectedNetProfit >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>{formatVND(selectedNetProfit)}</span>
              </p>
            </div>
          </div>
        )}

        {/* Card 3: Công việc */}
        <div
          onClick={() => onNavigate('tasks')}
          className="bg-white p-5 rounded-2xl border border-pastel-200/90 shadow-soft card-hover cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Công việc & Nhắc hạn
            </span>
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center group-hover:scale-105 transition-transform ${stats.overdueTasksCount > 0 ? 'bg-rose-50 text-rose-600' : 'bg-pastel-100 text-pastel-600'
              }`}>
              <AlertCircle size={20} />
            </div>
          </div>
          <div className="mt-3">
            <h3 className="text-2xl font-bold text-slate-800 tracking-tight">{stats.pendingTasksCount || 0}</h3>
            <div className="flex items-center gap-2 mt-1">
              {stats.overdueTasksCount > 0 ? (
                <Badge variant="danger">{stats.overdueTasksCount} quá hạn</Badge>
              ) : (
                <Badge variant="success">Đúng tiến độ</Badge>
              )}
              <span className="text-xs text-slate-500">{stats.upcomingTasksCount || 0} sắp tới hạn</span>
            </div>
            <p className="text-[11px] text-pastel-600 font-medium mt-2 group-hover:underline">Xem bảng phân công nhiệm vụ →</p>
          </div>
        </div>

        {/* Card 4: Hợp đồng */}
        {canReadContracts && (
          <div
            onClick={() => onNavigate('contracts')}
            className="bg-white p-5 rounded-2xl border border-pastel-200/90 shadow-soft card-hover cursor-pointer group"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Hợp đồng & Vận hành
              </span>
              <div className="w-10 h-10 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center group-hover:scale-105 transition-transform">
                <CalendarCheck size={20} />
              </div>
            </div>
            <div className="mt-3">
              <h3 className="text-2xl font-bold text-slate-800 tracking-tight">{stats.activeContractsCount || 0}</h3>
              <p className="text-xs text-sky-600 font-medium mt-1">
                Hợp đồng đang hiệu lực
              </p>
              <p className="text-[11px] text-slate-400 mt-2">
                Quy mô nhân sự: <span className="font-semibold text-slate-700">{stats.totalUsersCount || 0} thành viên</span>
              </p>
            </div>
          </div>
        )}

      </div>

      {/* Main Content: Chart & Reminders Section */}
      <div className={`grid grid-cols-1 gap-6 ${canReadFinance ? "lg:grid-cols-3" : ""}`}>
        {/* Left 2 Cols: Revenue Trend Chart */}
        {canReadFinance && (
          <div className="lg:col-span-2 bg-white p-6 rounded-3xl border border-pastel-200/80 shadow-soft flex flex-col justify-between">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-6">
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-slate-800 tracking-tight flex items-center gap-2">
                  <Activity size={16} className="text-pastel-600 shrink-0" />
                  <span>Biểu Đồ Doanh Thu & Chi Phí Doanh Nghiệp ({selectedYear})</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Thống kê theo từng tháng • {yearTxCount} giao dịch năm {selectedYear}
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-between md:justify-end gap-3 text-xs font-semibold shrink-0">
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
                  className="px-3 py-1.5 text-xs font-bold bg-pastel-50/80 border border-pastel-200 text-slate-700 rounded-xl outline-none focus:ring-2 focus:ring-pastel-400 cursor-pointer shadow-xs"
                >
                  {availableYears.map((yr) => (
                    <option key={yr} value={yr}>
                      Năm {yr}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="h-72 w-full">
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
                  <XAxis dataKey="month" stroke="#94A3B8" fontSize={11} tickLine={false} />
                  <YAxis
                    stroke="#94A3B8"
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
                    fillOpacity={1}
                    fill="url(#colorRev)"
                  />
                  <Area
                    type="monotone"
                    dataKey="expense"
                    name="Chi phí"
                    stroke="#FB7185"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#colorExp)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {/* Right 1 Col: Urgent Reminders */}
        <div className="bg-white p-6 rounded-3xl border border-pastel-200/80 shadow-soft flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3.5 border-b border-slate-100 flex-wrap gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                  <Clock size={16} className="text-pastel-600" />
                  <span>Nhắc Hạn Trọng Tâm</span>
                </h3>
                <span className="text-[10px] text-pastel-700 font-semibold bg-pastel-50 px-2 py-0.5 rounded-full border border-pastel-200/70 inline-block mt-1">
                  ⏱ Làm mới 06:00 AM mỗi ngày
                </span>
              </div>
              <button
                onClick={() => onNavigate('tasks')}
                className="text-xs text-pastel-700 hover:text-pastel-800 font-bold transition-colors"
              >
                Xem tất cả →
              </button>
            </div>

            <div className="mt-4 space-y-2.5 max-h-72 overflow-y-auto pr-1">
              {reminders.length === 0 ? (
                <div className="text-center py-10">
                  <CheckCircle size={36} className="mx-auto text-emerald-400" />
                  <p className="text-xs font-semibold text-slate-700 mt-2">Mọi công việc đều đúng tiến độ!</p>
                  <p className="text-[11px] text-slate-400 mt-0.5">Không có việc hoặc hợp đồng quá hạn</p>
                </div>
              ) : (
                reminders.slice(0, 5).map((item) => (
                  <div
                    key={item.id}
                    onClick={() => onNavigate(item.id.startsWith('ctr_') ? 'contracts' : 'tasks')}
                    className="p-3 rounded-2xl bg-pastel-50/60 border border-pastel-200/70 hover:border-pastel-400 card-hover cursor-pointer text-left"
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
                    <p className="text-[11px] text-slate-400 mt-1 font-mono">
                      Hạn xử lý: {formatDateVN(item.date)}
                    </p>
                  </div>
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
