import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getExpenseFeedPaginated, searchExpenses, deleteExpense, toggleReimbursementApi } from '../../src/api/expenseApi';
import { getCreditCardsOverviewApi } from '../api/creditCardApi';
import { ExpenseCard } from '../components/expenses/ExpenseCard';
import { Button } from '../components/common/Button';
import { GlassCard } from '../components/common/GlassCard';
import { QueryErrorCard } from '../components/common/QueryErrorCard';
import { Search, Loader2, Plus, Inbox, X, Upload, Download, Printer } from 'lucide-react';
import { AddExpenseModal } from '../components/expenses/AddExpenseModal';
import { EditExpenseModal } from '../components/expenses/EditExpenseModal';
import { ImportExpensesCsvModal } from '../components/expenses/ImportExpensesCsvModal';
import { AiSmartExpenseBar } from '../components/expenses/AiSmartExpenseBar';
import { ConfirmDeleteModal } from '../components/common/ConfirmDeleteModal';
import { formatYearMonthDisplay } from '../utils/dateFormat';
import { exportExpensesToCsv, openPrintableStatement } from '../utils/csvUtils';
import { invalidateFinancialQueries } from '../utils/queryInvalidation';

export const ExpensesPage = () => {
  const { userDetails, currentYearMonth } = useAuth();
  const queryClient = useQueryClient();

  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [sourceFilter, setSourceFilter] = useState('ALL'); // 'ALL' | 'BANK' | 'CARD:<id>'
  const [splitsOnly, setSplitsOnly] = useState(false);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [modalInitialData, setModalInitialData] = useState(null);
  const [editingExpense, setEditingExpense] = useState(null);
  const [deletingExpense, setDeletingExpense] = useState(null);
  const [exportingMode, setExportingMode] = useState(null); // 'csv' | 'pdf' | null
  const [exportError, setExportError] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchTerm.trim()), 350);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  const handleOpenModalWithData = (data) => {
    setModalInitialData(data);
    setIsAddModalOpen(true);
  };

  const { data: cardsOverview } = useQuery({
    queryKey: ['creditCards', userDetails?.userId],
    queryFn: async () => {
      const res = await getCreditCardsOverviewApi(userDetails.userId);
      return res.data;
    },
    enabled: Boolean(userDetails?.userId),
    staleTime: 1000 * 60,
  });

  const creditCards = cardsOverview?.cards || [];
  const filterPaymentMode =
    sourceFilter === 'BANK'
      ? 'BANK'
      : sourceFilter.startsWith('CARD:')
      ? 'CREDIT_CARD'
      : undefined;
  const filterCardId = sourceFilter.startsWith('CARD:')
    ? Number(sourceFilter.slice(5))
    : undefined;

  const {
    data,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isLoading,
    isError,
    refetch,
  } = useInfiniteQuery({
    queryKey: ['expenses', userDetails?.userId, currentYearMonth, debouncedSearch, sourceFilter],
    queryFn: async ({ pageParam = null }) => {
      if (debouncedSearch) {
        const res = await searchExpenses({
          userId: userDetails.userId,
          yearMonth: currentYearMonth,
          limit: 20,
          cursor: pageParam,
          expenseName: debouncedSearch,
        });
        return res.data;
      }
      const res = await getExpenseFeedPaginated({
        userId: userDetails.userId,
        yearMonth: currentYearMonth,
        limit: 20,
        cursor: pageParam,
        ...(filterPaymentMode ? { paymentMode: filterPaymentMode } : {}),
        ...(filterCardId ? { creditCardId: filterCardId } : {}),
      });
      return res.data;
    },
    getNextPageParam: (lastPage) => {
      return lastPage?.hasMore ? lastPage.nextCursor : undefined;
    },
    enabled: Boolean(userDetails?.userId && currentYearMonth),
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => deleteExpense(id),
    onSuccess: () => {
      invalidateFinancialQueries(queryClient);
    },
  });

  const toggleReimbursementMutation = useMutation({
    mutationFn: (id) => toggleReimbursementApi(id),
    onSuccess: () => {
      invalidateFinancialQueries(queryClient);
    },
  });

  const matchesClientFilters = (expense) => {
    if (splitsOnly && !(expense.reimbursableAmount > 0 && !expense.reimbursed)) return false;
    if (sourceFilter === 'BANK') return expense.paymentMode !== 'CREDIT_CARD';
    if (sourceFilter.startsWith('CARD:')) {
      return expense.paymentMode === 'CREDIT_CARD' && Number(expense.creditCardId) === filterCardId;
    }
    return true;
  };

  // Flatten items from all pages (also apply source & split filters when searching)
  const rawExpenses = data?.pages.flatMap((page) => page.items || []) || [];
  const allExpenses = rawExpenses.filter(matchesClientFilters);

  const fetchAllMatchingExpenses = async () => {
    if (!hasNextPage) {
      return allExpenses;
    }

    const pages = data?.pages || [];
    const collected = [...rawExpenses];
    let cursor = pages[pages.length - 1]?.nextCursor || null;
    let hasMore = Boolean(hasNextPage && cursor);
    let pageCount = 0;

    while (hasMore && cursor && pageCount < 50) {
      pageCount += 1;
      const res = debouncedSearch
        ? await searchExpenses({
            userId: userDetails.userId,
            yearMonth: currentYearMonth,
            limit: 200,
            cursor,
            expenseName: debouncedSearch,
          })
        : await getExpenseFeedPaginated({
            userId: userDetails.userId,
            yearMonth: currentYearMonth,
            limit: 200,
            cursor,
            ...(filterPaymentMode ? { paymentMode: filterPaymentMode } : {}),
            ...(filterCardId ? { creditCardId: filterCardId } : {}),
          });

      const batch = res.data?.items || [];
      collected.push(...batch);

      const nextCursor = res.data?.nextCursor || null;
      hasMore = Boolean(res.data?.hasMore && nextCursor && nextCursor !== cursor);
      cursor = nextCursor;
    }

    const seenIds = new Set();
    const unique = [];
    for (const item of collected) {
      if (item?.id != null) {
        if (seenIds.has(item.id)) continue;
        seenIds.add(item.id);
      }
      if (matchesClientFilters(item)) {
        unique.push(item);
      }
    }
    return unique;
  };

  const handleExportCsv = async () => {
    setExportError('');
    setExportingMode('csv');
    try {
      const fullList = await fetchAllMatchingExpenses();
      if (fullList.length === 0) {
        setExportError('No matching transactions found to export.');
        return;
      }
      exportExpensesToCsv(fullList, `expenseflow-${currentYearMonth || 'statement'}.csv`);
    } catch {
      setExportError('Could not load all transactions for CSV export. Please try again.');
    } finally {
      setExportingMode(null);
    }
  };

  const handleExportPdf = async () => {
    setExportError('');
    // Open popup synchronously inside user click gesture so async page fetching isn't blocked
    const targetWindow = hasNextPage ? window.open('', '_blank', 'width=960,height=720') : null;
    if (hasNextPage && !targetWindow) {
      alert('Please allow pop-ups in your browser to save or print the PDF statement.');
      return;
    }
    if (targetWindow) {
      targetWindow.document.title = 'Preparing ExpenseFlow Statement...';
      targetWindow.document.body.innerHTML =
        '<p style="font-family:sans-serif;padding:24px;color:#334155">Preparing statement…</p>';
    }

    setExportingMode('pdf');
    try {
      const fullList = await fetchAllMatchingExpenses();
      if (fullList.length === 0) {
        if (targetWindow && !targetWindow.closed) {
          targetWindow.close();
        }
        setExportError('No matching transactions found to export.');
        return;
      }
      openPrintableStatement({
        title: `Expense Statement (${formatYearMonthDisplay(currentYearMonth)})`,
        subtitle: `Active Period: ${formatYearMonthDisplay(currentYearMonth)}`,
        expenses: fullList,
        targetWindow,
      });
    } catch {
      if (targetWindow && !targetWindow.closed) {
        targetWindow.close();
      }
      setExportError('Could not load all transactions for PDF statement. Please try again.');
    } finally {
      setExportingMode(null);
    }
  };

  // Group expenses by date
  const groupedExpenses = allExpenses.reduce((groups, expense) => {
    const date = expense.date || 'Unknown Date';
    if (!groups[date]) {
      groups[date] = [];
    }
    groups[date].push(expense);
    return groups;
  }, {});

  const dates = Object.keys(groupedExpenses).sort((a, b) => b.localeCompare(a));

  const formatDateHeader = (dateStr) => {
    try {
      const date = new Date(dateStr + 'T00:00:00');
      const today = new Date();
      const yesterday = new Date();
      yesterday.setDate(today.getDate() - 1);

      if (date.toDateString() === today.toDateString()) {
        return 'Today';
      }
      if (date.toDateString() === yesterday.toDateString()) {
        return 'Yesterday';
      }
      return date.toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    } catch {
      return dateStr;
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Toolbar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-white tracking-tight">Expense Feed</h1>
          <p className="text-xs text-slate-400">Continuous feed of transactions for this period</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="secondary" onClick={() => setIsImportModalOpen(true)}>
            <Upload size={15} />
            <span>Import CSV</span>
          </Button>
          {(allExpenses.length > 0 || hasNextPage) && (
            <>
              <Button
                type="button"
                variant="secondary"
                disabled={Boolean(exportingMode)}
                onClick={handleExportCsv}
              >
                <Download size={15} />
                <span>{exportingMode === 'csv' ? 'Exporting...' : 'CSV'}</span>
              </Button>
              <Button
                type="button"
                variant="secondary"
                disabled={Boolean(exportingMode)}
                onClick={handleExportPdf}
              >
                <Printer size={15} />
                <span>{exportingMode === 'pdf' ? 'Preparing...' : 'PDF'}</span>
              </Button>
            </>
          )}
          <Button onClick={() => setIsAddModalOpen(true)}>
            <Plus size={16} />
            <span>Add Expense</span>
          </Button>
        </div>
      </div>

      {exportError && (
        <div className="rounded-xl border border-rose-500/25 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-300 flex items-center justify-between gap-2">
          <span>{exportError}</span>
          <button
            type="button"
            onClick={() => setExportError('')}
            className="text-rose-200 hover:text-white underline shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* AI Smart Expense Input Bar */}
      <AiSmartExpenseBar onOpenModalWithData={handleOpenModalWithData} />

      {/* Filter / Search Bar */}
      <GlassCard className="p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[240px]">
          <Search size={16} className="text-slate-400 absolute left-3.5 top-2.5" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search transactions by description..."
            className="w-full bg-slate-900 border border-slate-700/80 rounded-xl pl-10 pr-9 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => setSearchTerm('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-2 text-slate-400 hover:text-white p-0.5 rounded"
            >
              <X size={14} />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={() => setSplitsOnly((prev) => !prev)}
            className={`px-3 py-2 rounded-xl text-xs font-semibold border transition ${
              splitsOnly
                ? 'bg-amber-500/15 border-amber-500/60 text-amber-300'
                : 'bg-slate-900 border-slate-700/80 text-slate-400 hover:text-white'
            }`}
          >
            Pending Splits Only
          </button>

          {creditCards.length > 0 && (
            <select
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value)}
              className="bg-slate-900 border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500 cursor-pointer"
            >
              <option value="ALL">All Payment Sources</option>
              <option value="BANK">Bank / UPI / Cash</option>
              {creditCards.map((c) => (
                <option key={c.id} value={`CARD:${c.id}`}>
                  Card: {c.name}
                </option>
              ))}
            </select>
          )}

          <div className="text-xs text-slate-400 font-mono">
            {allExpenses.length} transaction{allExpenses.length !== 1 ? 's' : ''} loaded
          </div>
        </div>
      </GlassCard>

      {/* Expense Clusters */}
      {isLoading ? (
        <div className="flex flex-col items-center justify-center p-12 text-slate-400 gap-3">
          <Loader2 size={24} className="animate-spin text-indigo-400" />
          <p className="text-xs">Loading transactions...</p>
        </div>
      ) : isError ? (
        <QueryErrorCard
          title="Could not load expenses"
          message="There was an error fetching your transactions for this period."
          onRetry={refetch}
        />
      ) : allExpenses.length === 0 ? (
        <GlassCard className="flex flex-col items-center justify-center p-12 text-center">
          <div className="w-12 h-12 rounded-2xl bg-slate-800/80 border border-slate-700/80 flex items-center justify-center text-slate-400 mb-3">
            <Inbox size={24} />
          </div>
          <h3 className="text-sm font-bold text-white mb-1">No Transactions Found</h3>
          <p className="text-xs text-slate-400 max-w-sm mb-4">
            No expenses recorded for this month matching your query. Record your first expense to begin tracking.
          </p>
          <Button onClick={() => setIsAddModalOpen(true)} size="sm">
            <Plus size={14} /> Add Transaction
          </Button>
        </GlassCard>
      ) : (
        <div className="space-y-6">
          {dates.map((dateStr) => {
            const dateExpenses = groupedExpenses[dateStr];
            const dayTotal = dateExpenses.reduce((sum, item) => sum + (item.amount || 0), 0);

            return (
              <div key={dateStr} className="space-y-2">
                <div className="flex items-center justify-between text-xs font-semibold px-1 text-slate-400">
                  <div className="flex items-center gap-2">
                    <span className="text-indigo-400 uppercase tracking-wider font-bold">
                      {formatDateHeader(dateStr)}
                    </span>
                    <span className="text-slate-500 font-mono text-[11px]">({dateStr})</span>
                  </div>
                  <span className="font-mono text-slate-300">
                    Day Total: ₹{dayTotal.toLocaleString('en-IN')}
                  </span>
                </div>

                <div className="space-y-2">
                  {dateExpenses.map((expense) => (
                    <ExpenseCard
                      key={expense.id}
                      expense={expense}
                      onEdit={(exp) => setEditingExpense(exp)}
                      onDelete={(id, exp) => setDeletingExpense(exp || { id })}
                      onToggleReimbursed={(id) => toggleReimbursementMutation.mutate(id)}
                    />
                  ))}
                </div>
              </div>
            );
          })}

          {/* Load More Trigger */}
          {hasNextPage && (
            <div className="flex justify-center pt-4">
              <Button
                variant="secondary"
                size="md"
                onClick={() => fetchNextPage()}
                loading={isFetchingNextPage}
              >
                Load Older Transactions
              </Button>
            </div>
          )}

          {!hasNextPage && allExpenses.length > 0 && (
            <p className="text-center text-xs text-slate-500 py-4 font-mono">
              &bull; End of expense feed for this period &bull;
            </p>
          )}
        </div>
      )}

      {/* Modals */}
      <AddExpenseModal
        isOpen={isAddModalOpen}
        onClose={() => {
          setIsAddModalOpen(false);
          setModalInitialData(null);
        }}
        initialData={modalInitialData}
      />

      <EditExpenseModal
        isOpen={Boolean(editingExpense)}
        onClose={() => setEditingExpense(null)}
        expense={editingExpense}
      />

      <ImportExpensesCsvModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
      />

      <ConfirmDeleteModal
        isOpen={Boolean(deletingExpense)}
        onClose={() => setDeletingExpense(null)}
        title="Delete Expense"
        itemName={
          deletingExpense?.description
            ? `${deletingExpense.description}${deletingExpense.amount ? ` (₹${deletingExpense.amount.toLocaleString('en-IN')})` : ''}`
            : 'this expense'
        }
        loading={deleteMutation.isPending}
        onConfirm={() => {
          if (!deletingExpense?.id) return;
          deleteMutation.mutate(deletingExpense.id, {
            onSuccess: () => setDeletingExpense(null),
          });
        }}
      />
    </div>
  );
};
