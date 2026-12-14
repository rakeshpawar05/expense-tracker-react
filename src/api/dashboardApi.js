import apiClient from './client';

export const getDashboardComplete = async (userId, yearMonth) => {
  return await apiClient.get('/dashboard/complete', {
    params: { userId, yearMonth },
  });
};

export const getDashboardTrendsApi = async (userId, months = 12) => {
  return await apiClient.get('/dashboard/trends', {
    params: { userId, months },
  });
};
