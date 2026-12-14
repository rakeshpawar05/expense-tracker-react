export const invalidateFinancialQueries = (queryClient, { includeSubscriptions = false } = {}) => {
  const keys = [
    ['dashboard'],
    ['dashboardTrends'],
    ['expenses'],
    ['categories'],
    ['events'],
    ['months'],
    ['savings'],
    ['savingGoals'],
    ['creditCards'],
    ['creditCardPayments'],
    ['aiMonthlyInsight'],
    ['aiMonthDeltaInsight'],
    ['aiCategoryInsight'],
    ['aiEventInsight'],
  ];

  if (includeSubscriptions) {
    keys.push(['subscriptions']);
  }

  keys.forEach((queryKey) => {
    queryClient.invalidateQueries({ queryKey });
  });
};

export const getApiErrorMessage = (err, fallback = 'Something went wrong. Please try again.') => {
  return (
    err?.response?.data?.message ||
    err?.response?.data?.error ||
    (typeof err?.response?.data === 'string' && err.response.data.trim() ? err.response.data : null) ||
    fallback
  );
};
