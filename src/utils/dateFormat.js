export const formatYearMonthDisplay = (ymStr, monthStyle = 'long') => {
  if (!ymStr || !/^\d{4}-\d{2}$/.test(ymStr)) return ymStr || '';
  try {
    const [year, month] = ymStr.split('-');
    const date = new Date(parseInt(year, 10), parseInt(month, 10) - 1, 1);
    return date.toLocaleDateString('en-US', { month: monthStyle, year: 'numeric' });
  } catch {
    return ymStr;
  }
};

export const formatMonthCommaLabel = (ymStr, fallbackName = '') => {
  if (ymStr && /^\d{4}-\d{2}$/.test(ymStr)) {
    const [year, month] = ymStr.split('-');
    const date = new Date(parseInt(year, 10), parseInt(month, 10) - 1, 1);
    return `${date.toLocaleDateString('en-US', { month: 'long' })},${year}`;
  }
  return fallbackName || ymStr || '';
};

export const getDefaultDateForYearMonth = (ymStr) => {
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
  const todayYm = today.slice(0, 7);

  if (ymStr && /^\d{4}-\d{2}$/.test(ymStr) && ymStr !== todayYm) {
    return `${ymStr}-01`;
  }
  return today;
};
