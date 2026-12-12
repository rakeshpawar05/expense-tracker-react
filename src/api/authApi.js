import apiClient from './client';

export const loginApi = async (credentials) => {
  return await apiClient.post('/auth/login', credentials);
};

export const registerApi = async (userData) => {
  return await apiClient.post('/auth/register', userData);
};

export const isServiceActiveApi = async () => {
  return await apiClient.get('/auth/isActive');
};

export const getUserProfileApi = async (userId) => {
  return await apiClient.get(`/users/${userId}/profile`);
};

export const updateUserProfileApi = async (userId, data) => {
  return await apiClient.put(`/users/${userId}/profile`, data);
};

export const updatePasswordApi = async (userId, data) => {
  return await apiClient.put(`/users/${userId}/password`, data);
};
