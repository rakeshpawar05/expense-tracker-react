import React, { Suspense, lazy } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { ProtectedRoute } from './ProtectedRoute';
import { AppLayout } from '../components/layout/AppLayout';
import { LoginPage } from '../pages/LoginPage';
import { Loader2 } from 'lucide-react';

const RegisterPage = lazy(() =>
  import('../pages/RegisterPage').then((m) => ({ default: m.RegisterPage }))
);
const ForgotPasswordPage = lazy(() =>
  import('../pages/ForgotPasswordPage').then((m) => ({ default: m.ForgotPasswordPage }))
);
const DashboardPage = lazy(() =>
  import('../pages/DashboardPage').then((m) => ({ default: m.DashboardPage }))
);
const ExpensesPage = lazy(() =>
  import('../pages/ExpensesPage').then((m) => ({ default: m.ExpensesPage }))
);
const CreditCardsPage = lazy(() =>
  import('../pages/CreditCardsPage').then((m) => ({ default: m.CreditCardsPage }))
);
const SubscriptionsPage = lazy(() =>
  import('../pages/SubscriptionsPage').then((m) => ({ default: m.SubscriptionsPage }))
);
const SavingsPage = lazy(() =>
  import('../pages/SavingsPage').then((m) => ({ default: m.SavingsPage }))
);
const CategoriesPage = lazy(() =>
  import('../pages/CategoriesPage').then((m) => ({ default: m.CategoriesPage }))
);
const MonthsPage = lazy(() =>
  import('../pages/MonthsPage').then((m) => ({ default: m.MonthsPage }))
);
const EventsPage = lazy(() =>
  import('../pages/EventsPage').then((m) => ({ default: m.EventsPage }))
);
const ChatbotPage = lazy(() =>
  import('../pages/ChatbotPage').then((m) => ({ default: m.ChatbotPage }))
);
const ProfilePage = lazy(() =>
  import('../pages/ProfilePage').then((m) => ({ default: m.ProfilePage }))
);

const RouteFallback = () => (
  <div className="min-h-[45vh] flex flex-col items-center justify-center text-slate-400 gap-2.5 text-xs">
    <Loader2 size={22} className="animate-spin text-indigo-400" />
    <span>Loading view...</span>
  </div>
);

export const AppRoutes = () => {
  return (
    <Suspense fallback={<RouteFallback />}>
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
    </Suspense>
  );
};
