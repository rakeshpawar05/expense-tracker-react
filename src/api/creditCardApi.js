import apiClient from './client';

export const getCreditCardsOverviewApi = async (userId) => {
  return await apiClient.get('/credit-cards', { params: { userId } });
};

export const createCreditCardApi = async (data) => {
  return await apiClient.post('/credit-cards', data);
};

export const updateCreditCardApi = async (cardId, data) => {
  return await apiClient.put(`/credit-cards/${cardId}`, data);
};

export const deleteCreditCardApi = async (cardId) => {
  return await apiClient.delete(`/credit-cards/${cardId}`);
};

export const getCardPaymentsApi = async (userId, cardId = null) => {
  return await apiClient.get('/credit-cards/payments', {
    params: {
      userId,
      ...(cardId ? { cardId } : {}),
    },
  });
};

export const recordCardPaymentApi = async (cardId, userId, data) => {
  return await apiClient.post(`/credit-cards/${cardId}/payments`, data, {
    params: { userId },
  });
};

export const deleteCardPaymentApi = async (paymentId) => {
  return await apiClient.delete(`/credit-cards/payments/${paymentId}`);
};
