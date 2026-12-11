export const FINANCE_TIMEZONE = 'Asia/Ho_Chi_Minh';

const financeYearFormatter = new Intl.DateTimeFormat('en', {
  timeZone: FINANCE_TIMEZONE,
  year: 'numeric'
});

const financeMonthFormatter = new Intl.DateTimeFormat('en', {
  timeZone: FINANCE_TIMEZONE,
  month: 'numeric'
});

const financeDateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: FINANCE_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit'
});

export function getCurrentFinanceYear(now = new Date()) {
  return Number(financeYearFormatter.format(now));
}

export function getCurrentFinanceMonth(now = new Date()) {
  return Number(financeMonthFormatter.format(now));
}

export function getTodayFinanceDate(now = new Date()) {
  return financeDateFormatter.format(now);
}

export function getCurrentFinanceYearMonth(now = new Date()) {
  return getTodayFinanceDate(now).slice(0, 7);
}

export function resolveFinanceYear(requestedYear) {
  return typeof requestedYear === 'string' && /^[1-9][0-9]{3}$/.test(requestedYear)
    ? Number(requestedYear)
    : getCurrentFinanceYear();
}

/**
 * Collect a continuous descending range of fiscal years covering past records,
 * the current year, and at least one upcoming year (automatically advancing each year).
 */
export function getAvailableFinanceYears(financeList = [], extraYear = null) {
  const currentYear = getCurrentFinanceYear();
  const observedYears = [currentYear];

  const addIfValidYear = (val) => {
    const y = Number(val);
    if (Number.isInteger(y) && y >= 2000 && y <= currentYear + 10) {
      observedYears.push(y);
    }
  };

  if (extraYear !== null && extraYear !== undefined) {
    addIfValidYear(extraYear);
  }

  (financeList || []).forEach((item) => {
    if (!item?.date) return;
    const match = /^(\d{4})/.exec(String(item.date).trim());
    if (match) {
      addIfValidYear(parseInt(match[1], 10));
    }
  });

  const minYear = Math.min(currentYear - 2, ...observedYears);
  const maxYear = Math.max(currentYear + 1, ...observedYears);

  const years = [];
  for (let y = maxYear; y >= minYear; y--) {
    years.push(y);
  }
  return years;
}

/**
 * Aggregate 12-month (T1..T12) revenue, expense, and profit series for a given year.
 */
export function buildMonthlyFinanceData(financeList = [], year) {
  const targetYear = Number(year) || getCurrentFinanceYear();
  const months = Array.from({ length: 12 }, (_, i) => ({
    month: `T${i + 1}`,
    revenue: 0,
    expense: 0,
    profit: 0
  }));

  (financeList || []).forEach((item) => {
    if (!item?.date) return;
    const parts = String(item.date).split('-');
    const y = parseInt(parts[0], 10);
    const m = parseInt(parts[1], 10);
    if (y === targetYear && m >= 1 && m <= 12) {
      const amt = Number(item.amount) || 0;
      if (item.type === 'REVENUE') {
        months[m - 1].revenue += amt;
      } else if (item.type === 'EXPENSE') {
        months[m - 1].expense += amt;
      }
      months[m - 1].profit = months[m - 1].revenue - months[m - 1].expense;
    }
  });

  return months;
}

/**
 * Count how many finance transactions belong to the given year.
 */
export function countFinanceTransactionsForYear(financeList = [], year) {
  const prefix = `${year}-`;
  return (financeList || []).filter((item) => String(item?.date || '').startsWith(prefix)).length;
}

/**
 * Summarize revenue, expense, net profit, and transaction count for a given year.
 */
export function summarizeFinanceForYear(financeList = [], year) {
  const targetYear = Number(year) || getCurrentFinanceYear();
  const prefix = `${targetYear}-`;
  let totalRevenue = 0;
  let totalExpense = 0;
  let count = 0;

  (financeList || []).forEach((item) => {
    if (!String(item?.date || '').startsWith(prefix)) return;
    count += 1;
    const amt = Number(item.amount) || 0;
    if (item.type === 'REVENUE') {
      totalRevenue += amt;
    } else if (item.type === 'EXPENSE') {
      totalExpense += amt;
    }
  });

  return {
    year: targetYear,
    totalRevenue,
    totalExpense,
    netProfit: totalRevenue - totalExpense,
    count
  };
}
