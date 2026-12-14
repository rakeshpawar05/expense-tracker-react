import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useQuery } from '@tanstack/react-query';
import { getDashboardComplete } from '../api/dashboardApi';
import { KpiCard } from '../components/dashboard/KpiCard';
import { CategoryDonut } from '../components/dashboard/CategoryDonut';
import { TopExpensesCard } from '../components/dashboard/TopExpensesCard';
import { AiMonthlyInsightCard } from '../components/dashboard/AiMonthlyInsightCard';
import { TrendChartCard } from '../components/dashboard/TrendChartCard';
import { QueryErrorCard } from '../components/common/QueryErrorCard';
import { formatYearMonthDisplay } from '../utils/dateFormat';
import { ArrowUpRight, ArrowDownRight, Wallet, Activity, CreditCard as CreditCardIcon, ArrowRight } from 'lucide-react';

export const DashboardPage = () => {
  const { userDetails, currentYearMonth } = useAuth();

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['dashboard', userDetails?.userId, currentYearMonth],
    queryFn: async () => {
      const res = await getDashboardComplete(userDetails.userId, currentYearMonth);
      return res.data;
    },
    enabled: Boolean(userDetails?.userId && currentYearMonth),
  });

  const totalEarning = data?.totalEarning ?? 0;
  const totalExpense = data?.totalExpense ?? 0;
  const balance = data?.balance ?? 0;
  const totalTransactions = data?.totalTransactions ?? 0;
  const topExpenses = data?.topExpenses ?? [];
  const categoryBreakdown = data?.categoryBreakdown ?? [];
  const bankExpenseTotal = data?.bankExpenseTotal ?? totalExpense;
  const creditCardExpenseTotal = data?.creditCardExpenseTotal ?? 0;
  const cardBillsPaidTotal = data?.cardBillsPaidTotal ?? 0;
  const cashFlowBalance = data?.cashFlowBalance ?? balance;
  const pendingReimbursementTotal = data?.pendingReimbursementTotal ?? 0;
  const totalCardUnpaidDue = data?.totalCardUnpaidDue ?? 0;
  const nearestCardDueDate = data?.nearestCardDueDate ?? null;
  const hasCreditCards = Boolean(data?.hasCreditCards);

  const spendPercentage = totalEarning > 0 ? (totalExpense / totalEarning) * 100 : 0;
  const showCardBreakdown = hasCreditCards || creditCardExpenseTotal > 0 || cardBillsPaidTotal > 0;

  return (
    <div className="space-y-6">
      {/* Header Toolbar */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
        <div>
          <h1 className="text-lg font-bold text-white tracking-tight">
            Financial Dashboard
          </h1>
          <p className="text-xs text-slate-400">
            Real-time overview and budget analysis for{' '}
            <span className="text-indigo-300 font-semibold">
              {formatYearMonthDisplay(currentYearMonth)}
            </span>
          </p>
        </div>
      </div>

      {/* AI Monthly Intelligence Banner */}
      <AiMonthlyInsightCard />

      {isLoading ? (
        <div className="space-y-6 animate-pulse">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-32 rounded-2xl glass-card border border-slate-800/80 p-5">
                <div className="h-3 w-24 bg-slate-800 rounded mb-3" />
                <div className="h-7 w-28 bg-slate-800/90 rounded mb-5" />
                <div className="h-3 w-20 bg-slate-800/60 rounded" />
              </div>
            ))}
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="h-80 rounded-2xl glass-card border border-slate-800/80" />
            <div className="lg:col-span-2 h-80 rounded-2xl glass-card border border-slate-800/80" />
          </div>
        </div>
      ) : isError ? (
        <QueryErrorCard
          title="Could not load dashboard"
          message="Unable to fetch your financial summary for this billing cycle."
          onRetry={refetch}
        />
      ) : (
        <>
          {/* KPI Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <KpiCard
              title="Total Income"
              amount={totalEarning}
              subtitle="Monthly Inflow"
              icon={ArrowUpRight}
              variant="emerald"
              badgeText="Active Budget"
              badgeVariant="positive"
            />

            <KpiCard
              title="Total Expenses"
              amount={totalExpense}
              subtitle={
                creditCardExpenseTotal > 0
                  ? `UPI/Cash ₹${bankExpenseTotal.toLocaleString('en-IN')} • Card ₹${creditCardExpenseTotal.toLocaleString('en-IN')}`
                  : `${spendPercentage.toFixed(1)}% of income spent`
              }
              icon={ArrowDownRight}
              variant="rose"
              badgeText={spendPercentage > 80 ? 'High' : 'Normal'}
              badgeVariant={spendPercentage > 80 ? 'negative' : 'neutral'}
            />

            <KpiCard
              title="Net Balance"
              amount={balance}
              subtitle={
                pendingReimbursementTotal > 0
                  ? `Bank Cash: ₹${cashFlowBalance.toLocaleString('en-IN')} • Owed: ₹${pendingReimbursementTotal.toLocaleString('en-IN')}`
                  : showCardBreakdown
                  ? `Bank Cash Left: ₹${cashFlowBalance.toLocaleString('en-IN')}`
                  : 'Remaining Surplus'
              }
              icon={Wallet}
              variant={balance >= 0 ? 'indigo' : 'rose'}
              badgeText={balance >= 0 ? 'Surplus' : 'Deficit'}
              badgeVariant={balance >= 0 ? 'positive' : 'negative'}
            />

            <KpiCard
              title="Total Transactions"
              amount={totalTransactions}
              isCurrency={false}
              subtitle="Recorded this month"
              icon={Activity}
              variant="amber"
              badgeText="Live"
              badgeVariant="neutral"
            />
          </div>

          {/* Credit Card Summary Strip (shown when user tracks cards or has card activity) */}
          {showCardBreakdown && (
            <div className="glass-card rounded-2xl border border-slate-800/90 px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/25 text-amber-400 flex items-center justify-center flex-shrink-0">
                  <CreditCardIcon size={18} />
                </div>
                <div>
                  <h3 className="text-xs font-bold text-white tracking-tight">Credit Cards &amp; Settlements</h3>
                  <p className="text-[11px] text-slate-400">
                    {nearestCardDueDate
                      ? `Next card due date: ${nearestCardDueDate}`
                      : 'Purchases stay in their swipe month; bill payments update Bank Cash Left'}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4 sm:gap-8 text-xs">
                <div>
                  <span className="text-[10px] text-slate-400 uppercase tracking-wider block">
                    Total Card Due
                  </span>
                  <span
                    className={`text-sm font-bold font-mono ${
                      totalCardUnpaidDue > 0 ? 'text-rose-400' : 'text-emerald-400'
                    }`}
                  >
                    ₹{totalCardUnpaidDue.toLocaleString('en-IN')}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 uppercase tracking-wider block">
                    Charged This Month
                  </span>
                  <span className="text-sm font-bold font-mono text-amber-300">
                    ₹{creditCardExpenseTotal.toLocaleString('en-IN')}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 uppercase tracking-wider block">
                    Bills Paid This Month
                  </span>
                  <span className="text-sm font-bold font-mono text-emerald-400">
                    ₹{cardBillsPaidTotal.toLocaleString('en-IN')}
                  </span>
                </div>
              </div>

              <Link
                to="/cards"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-400 hover:text-indigo-300 transition flex-shrink-0"
              >
                <span>{totalCardUnpaidDue > 0 ? 'Pay Bill & Manage Cards' : 'Manage Cards'}</span>
                <ArrowRight size={14} />
              </Link>
            </div>
          )}

          {/* Visual Analytics Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <CategoryDonut categories={categoryBreakdown} totalExpense={totalExpense} />
            <div className="lg:col-span-2">
              <TopExpensesCard expenses={topExpenses} />
            </div>
          </div>

          {/* 6M / 12M Wealth & Burn-Rate Trends */}
          <TrendChartCard />
        </>
      )}
    </div>
  );
};
