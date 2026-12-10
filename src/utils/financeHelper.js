const financeYearFormatter = new Intl.DateTimeFormat('en', {
  timeZone: 'Asia/Ho_Chi_Minh',
  year: 'numeric'
});

export function getCurrentFinanceYear(now = new Date()) {
  return Number(financeYearFormatter.format(now));
}

export function resolveFinanceYear(requestedYear) {
  return typeof requestedYear === 'string' && /^[1-9][0-9]{3}$/.test(requestedYear)
    ? Number(requestedYear)
    : getCurrentFinanceYear();
}

/**
 * Collect available fiscal years from finance records, always including the current year
 * and any optional extra year, sorted descending.
 */
export function getAvailableFinanceYears(financeList = [], extraYear = null) {
  const yearSet = new Set();
  yearSet.add(getCurrentFinanceYear());

  if (extraYear && !Number.isNaN(Number(extraYear))) {
    yearSet.add(Number(extraYear));
  }

  (financeList || []).forEach((item) => {
    if (!item?.date) return;
    const y = parseInt(String(item.date).slice(0, 4), 10);
    if (y && !Number.isNaN(y)) {
      yearSet.add(y);
    }
  });

  return Array.from(yearSet).sort((a, b) => b - a);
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
