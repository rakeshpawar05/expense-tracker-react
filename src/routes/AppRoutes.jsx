import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { ProtectedRoute } from './ProtectedRoute';
import { AppLayout } from '../components/layout/AppLayout';
import { LoginPage } from '../pages/LoginPage';
import { RegisterPage } from '../pages/RegisterPage';
import { ForgotPasswordPage } from '../pages/ForgotPasswordPage';
import { DashboardPage } from '../pages/DashboardPage';
import { ExpensesPage } from '../pages/ExpensesPage';
import { SubscriptionsPage } from '../pages/SubscriptionsPage';
import { SavingsPage } from '../pages/SavingsPage';
import { CategoriesPage } from '../pages/CategoriesPage';
import { MonthsPage } from '../pages/MonthsPage';
import { EventsPage } from '../pages/EventsPage';
import { ChatbotPage } from '../pages/ChatbotPage';
import { ProfilePage } from '../pages/ProfilePage';
import { CreditCardsPage } from '../pages/CreditCardsPage';

export const AppRoutes = () => {
  return (
    <Routes>
      {/* Public routes */}
      <Route path="/" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />

      {/* Protected routes wrapped in AppLayout */}
      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/expenses" element={<ExpensesPage />} />
          <Route path="/cards" element={<CreditCardsPage />} />
          <Route path="/subscriptions" element={<SubscriptionsPage />} />
          <Route path="/savings" element={<SavingsPage />} />
          <Route path="/categories" element={<CategoriesPage />} />
          <Route path="/months" element={<MonthsPage />} />
          <Route path="/events" element={<EventsPage />} />
          <Route path="/chatbot" element={<ChatbotPage />} />
          <Route path="/profile" element={<ProfilePage />} />
        </Route>
      </Route>

      {/* Fallback route */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
};
