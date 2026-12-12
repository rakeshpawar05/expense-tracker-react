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

export const verifyEmailApi = async (data) => {
  return await apiClient.post('/auth/verify-email', data);
};

export const resendVerificationApi = async (data) => {
  return await apiClient.post('/auth/resend-verification', data);
};

export const forgotPasswordApi = async (data) => {
  return await apiClient.post('/auth/forgot-password', data);
};

export const resetPasswordApi = async (data) => {
  return await apiClient.post('/auth/reset-password', data);
};

export const sendProfileEmailVerificationApi = async (userId) => {
  return await apiClient.post(`/users/${userId}/email/send-verification`);
};

export const requestEmailChangeApi = async (userId, data) => {
  return await apiClient.post(`/users/${userId}/email/change-request`, data);
};

export const verifyProfileEmailApi = async (userId, data) => {
  return await apiClient.post(`/users/${userId}/email/verify`, data);
};
