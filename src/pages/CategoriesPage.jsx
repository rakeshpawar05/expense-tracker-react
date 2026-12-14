import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getCategoriesApi, createCategoryApi, updateCategoryApi, deleteCategoryApi } from '../api/categoryApi';
import { copyYearMonthCategoriesApi } from '../api/monthApi';
import { deleteExpense } from '../api/expenseApi';
import { GlassCard } from '../components/common/GlassCard';
import { Button } from '../components/common/Button';
import { Modal } from '../components/common/Modal';
import { Badge } from '../components/common/Badge';
import { ConfirmDeleteModal } from '../components/common/ConfirmDeleteModal';
import { QueryErrorCard, InlineErrorBanner } from '../components/common/QueryErrorCard';
import { ExpenseListModal } from '../components/common/ExpenseListModal';
import { AddExpenseModal } from '../components/expenses/AddExpenseModal';
import { EditExpenseModal } from '../components/expenses/EditExpenseModal';
import { formatYearMonthDisplay } from '../utils/dateFormat';
import { invalidateFinancialQueries, getApiErrorMessage } from '../utils/queryInvalidation';
import { Tags, Plus, Trash2, Edit3, ArrowUpRight, ChevronRight, Sparkles, Copy, CheckCircle2 } from 'lucide-react';

export const CategoriesPage = () => {
  const { userDetails, currentYearMonth, fetchMonths } = useAuth();
  const queryClient = useQueryClient();

  const [isAddOpen, setIsAddOpen] = useState(false);
  const [categoryName, setCategoryName] = useState('');
  const [categoryBudget, setCategoryBudget] = useState('');
  const [editingCategory, setEditingCategory] = useState(null);
  const [editName, setEditName] = useState('');
  const [editBudget, setEditBudget] = useState('');
  const [copyMessage, setCopyMessage] = useState('');
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [addExpenseCategory, setAddExpenseCategory] = useState(null);
  const [editingExpense, setEditingExpense] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [formError, setFormError] = useState('');

  const { data: categories = [], isLoading, isError, refetch } = useQuery({
    queryKey: ['categories', userDetails?.userId, currentYearMonth],
    queryFn: async () => {
      const res = await getCategoriesApi(userDetails.userId, currentYearMonth);
      return Array.isArray(res.data) ? res.data : [];
    },
    enabled: Boolean(userDetails?.userId && currentYearMonth),
  });

  const createMutation = useMutation({
    mutationFn: ({ name, monthlyBudget }) =>
      createCategoryApi({
        name,
        userId: userDetails.userId,
        yearMonth: currentYearMonth,
        ...(monthlyBudget ? { monthlyBudget: parseInt(monthlyBudget, 10) } : {}),
      }),
    onSuccess: () => {
      setFormError('');
      invalidateFinancialQueries(queryClient);
      setIsAddOpen(false);
      setCategoryName('');
      setCategoryBudget('');
    },
    onError: (err) => {
      setFormError(getApiErrorMessage(err, 'Failed to create category. Please try again.'));
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, name, monthlyBudget }) =>
      updateCategoryApi(id, {
        name,
        userId: userDetails.userId,
        ...(monthlyBudget
          ? { monthlyBudget: parseInt(monthlyBudget, 10), clearBudget: false }
          : { clearBudget: true }),
      }),
    onSuccess: () => {
      setFormError('');
      invalidateFinancialQueries(queryClient);
      setEditingCategory(null);
    },
    onError: (err) => {
      setFormError(getApiErrorMessage(err, 'Failed to update category. Please try again.'));
    },
  });

  const copyCategoriesMutation = useMutation({
    mutationFn: () => copyYearMonthCategoriesApi(userDetails.userId, currentYearMonth),
    onSuccess: (res) => {
      setFormError('');
      invalidateFinancialQueries(queryClient);
      fetchMonths(userDetails.userId);
      setCopyMessage(res.data?.message || 'Copied categories from previous month.');
      setTimeout(() => setCopyMessage(''), 4000);
    },
    onError: (err) => {
      setFormError(getApiErrorMessage(err, 'Could not copy categories from previous month.'));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => deleteCategoryApi(id),
    onSuccess: () => {
      invalidateFinancialQueries(queryClient);
      if (selectedCategory?.id) {
        setSelectedCategory(null);
      }
    },
  });

  const deleteExpenseMutation = useMutation({
    mutationFn: (id) => deleteExpense(id),
    onSuccess: () => {
      invalidateFinancialQueries(queryClient);
    },
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!categoryName.trim()) return;
    createMutation.mutate({
      name: categoryName.trim(),
      monthlyBudget: categoryBudget,
    });
  };

  const handleOpenEditCategory = (cat) => {
    setFormError('');
    setEditingCategory(cat);
    setEditName(cat.name || '');
    setEditBudget(cat.monthlyBudget ? String(cat.monthlyBudget) : '');
  };

  const handleEditSubmit = (e) => {
    e.preventDefault();
    if (!editingCategory?.id || !editName.trim()) return;
    updateMutation.mutate({
      id: editingCategory.id,
      name: editName.trim(),
      monthlyBudget: editBudget,
    });
  };

  // Find updated selected category from query cache if currently open
  const activeSelectedCategory = selectedCategory
    ? categories.find((c) => c.id === selectedCategory.id) || selectedCategory
    : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-white tracking-tight">Spending Categories</h1>
          <p className="text-xs text-slate-400">
            Click any category to inspect its expenses for {formatYearMonthDisplay(currentYearMonth)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="secondary"
            loading={copyCategoriesMutation.isPending}
            onClick={() => copyCategoriesMutation.mutate()}
          >
            <Copy size={15} />
            <span>Copy Previous Month</span>
          </Button>
          <Button
            onClick={() => {
              setFormError('');
              setCategoryName('');
              setCategoryBudget('');
              setIsAddOpen(true);
            }}
          >
            <Plus size={16} />
            <span>New Category</span>
          </Button>
        </div>
      </div>

      {copyMessage && (
        <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center gap-2 text-xs text-emerald-300">
          <CheckCircle2 size={15} className="text-emerald-400 flex-shrink-0" />
          <span>{copyMessage}</span>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {isLoading ? (
          <p className="text-xs text-slate-400 col-span-3 text-center py-8">Loading categories...</p>
        ) : isError ? (
          <div className="col-span-3">
            <QueryErrorCard
              title="Could not load categories"
              message="There was an error fetching categories for this billing cycle."
              onRetry={refetch}
            />
          </div>
        ) : categories.length === 0 ? (
          <GlassCard className="col-span-3 text-center py-12">
            <p className="text-xs text-slate-400 mb-3">No categories defined for this month yet.</p>
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                loading={copyCategoriesMutation.isPending}
                onClick={() => copyCategoriesMutation.mutate()}
              >
                <Copy size={14} /> Copy From Previous Month
              </Button>
              <Button onClick={() => setIsAddOpen(true)} size="sm">
                <Plus size={14} /> Create First Category
              </Button>
            </div>
          </GlassCard>
        ) : (
          categories.map((cat) => {
            const expenseCount = cat.expenses ? cat.expenses.length : 0;
            const totalAmount =
              cat.spentAmount != null
                ? cat.spentAmount
                : cat.expenses
                ? cat.expenses.reduce((sum, e) => sum + (e.netAmount ?? e.amount ?? 0), 0)
                : 0;
            const budgetCap = cat.monthlyBudget || 0;
            const pct = budgetCap > 0 ? Math.round((totalAmount * 1000) / budgetCap) / 10 : 0;
            const barWidth = Math.min(100, pct);
            const isOver = budgetCap > 0 && pct >= 100;
            const isWarning = budgetCap > 0 && !isOver && pct >= 80;
            const barClass = isOver ? 'bg-rose-500' : isWarning ? 'bg-amber-400' : 'bg-emerald-400';

            return (
              <GlassCard
                key={cat.id}
                onClick={() => setSelectedCategory(cat)}
                className="p-5 flex flex-col justify-between group cursor-pointer hover:border-indigo-500/40 hover:bg-slate-900/80 transition-all"
              >
                <div>
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 flex items-center justify-center font-bold group-hover:scale-105 transition-transform flex-shrink-0">
                        <Tags size={18} />
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-sm font-bold text-white tracking-tight flex items-center gap-1.5 truncate">
                          <span className="truncate">{cat.name}</span>
                          <ChevronRight
                            size={14}
                            className="text-slate-500 opacity-0 group-hover:opacity-100 group-hover:translate-x-0.5 transition flex-shrink-0"
                          />
                        </h3>
                        <span className="text-[11px] text-slate-400 font-mono">
                          {expenseCount} transaction{expenseCount !== 1 ? 's' : ''}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition flex-shrink-0">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleOpenEditCategory(cat);
                        }}
                        title="Edit / Set Monthly Budget"
                        className="p-1.5 text-slate-400 hover:text-indigo-300 transition"
                      >
                        <Edit3 size={15} />
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setConfirmDelete({
                            type: 'category',
                            id: cat.id,
                            name: cat.name,
                            title: 'Delete Category',
                            message: 'This category will be permanently deleted (existing expenses will be unlinked).',
                          });
                        }}
                        title="Delete Category"
                        className="p-1.5 text-slate-500 hover:text-rose-400 transition"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>

                  {budgetCap > 0 && (
                    <div className="mt-3.5 space-y-1.5">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-slate-400 font-mono">
                          ₹{totalAmount.toLocaleString('en-IN')} / ₹{budgetCap.toLocaleString('en-IN')}
                        </span>
                        {isOver ? (
                          <Badge variant="danger" className="text-[10px]">
                            Over ({pct}%)
                          </Badge>
                        ) : isWarning ? (
                          <Badge variant="warning" className="text-[10px]">
                            Near Cap ({pct}%)
                          </Badge>
                        ) : (
                          <span className="text-emerald-400 font-mono font-semibold">{pct}%</span>
                        )}
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${barClass}`}
                          style={{ width: `${barWidth}%` }}
                        />
                      </div>
                    </div>
                  )}
                </div>

                <div className="mt-4 pt-3 border-t border-slate-800 flex items-center justify-between text-xs">
                  <span className="text-slate-400 flex items-center gap-1 text-[11px]">
                    <Sparkles size={11} className="text-indigo-400 animate-pulse" />
                    <span>{budgetCap > 0 ? 'Budget Tracked' : 'Click to set budget'}</span>
                  </span>
                  <div className="flex items-center gap-1">
                    <span className="font-bold text-white font-mono">
                      ₹{totalAmount.toLocaleString('en-IN')}
                    </span>
                    <ArrowUpRight size={13} className="text-indigo-400 opacity-60 group-hover:opacity-100" />
                  </div>
                </div>
              </GlassCard>
            );
          })
        )}
      </div>

      {/* Add New Category Modal */}
      <Modal isOpen={isAddOpen} onClose={() => setIsAddOpen(false)} title="Create New Category">
        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <InlineErrorBanner message={formError} onDismiss={() => setFormError('')} />
          <div>
            <label className="block text-slate-400 font-medium mb-1.5">Category Name *</label>
            <input
              type="text"
              required
              value={categoryName}
              onChange={(e) => setCategoryName(e.target.value)}
              placeholder="e.g. Groceries, Entertainment, Rent, Healthcare"
              className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3.5 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div>
            <label className="block text-slate-400 font-medium mb-1.5">
              Monthly Budget Cap (₹, Optional)
            </label>
            <input
              type="number"
              min="1"
              value={categoryBudget}
              onChange={(e) => setCategoryBudget(e.target.value)}
              placeholder="e.g. 8000"
              className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3.5 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-slate-800">
            <Button type="button" variant="ghost" onClick={() => setIsAddOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={createMutation.isPending}>
              Create Category
            </Button>
          </div>
        </form>
      </Modal>

      {/* Edit Category & Budget Modal */}
      <Modal
        isOpen={Boolean(editingCategory)}
        onClose={() => setEditingCategory(null)}
        title={`Edit Category — ${editingCategory?.name || ''}`}
      >
        <form onSubmit={handleEditSubmit} className="space-y-4 text-xs">
          <InlineErrorBanner message={formError} onDismiss={() => setFormError('')} />
          <div>
            <label className="block text-slate-400 font-medium mb-1.5">Category Name *</label>
            <input
              type="text"
              required
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3.5 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div>
            <label className="block text-slate-400 font-medium mb-1.5">
              Monthly Budget Cap (₹, Leave empty to remove cap)
            </label>
            <input
              type="number"
              min="1"
              value={editBudget}
              onChange={(e) => setEditBudget(e.target.value)}
              placeholder="e.g. 8000"
              className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3.5 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-slate-800">
            <Button type="button" variant="ghost" onClick={() => setEditingCategory(null)}>
              Cancel
            </Button>
            <Button type="submit" loading={updateMutation.isPending}>
              Save Changes
            </Button>
          </div>
        </form>
      </Modal>

      {/* View Category Expenses Modal */}
      {activeSelectedCategory && (
        <ExpenseListModal
          isOpen={Boolean(activeSelectedCategory)}
          onClose={() => setSelectedCategory(null)}
          title={`Category: ${activeSelectedCategory.name}`}
          subtitle={`Billing cycle: ${formatYearMonthDisplay(currentYearMonth)}`}
          badgeText="Category Expenses"
          badgeVariant="primary"
          expenses={activeSelectedCategory.expenses || []}
          categoryData={activeSelectedCategory}
          onAddExpense={() => {
            const catName = activeSelectedCategory.name;
            setSelectedCategory(null);
            setAddExpenseCategory(catName);
          }}
          onEditExpense={(expense) => {
            setEditingExpense(expense);
          }}
          onDeleteExpense={(expenseId, exp) =>
            setConfirmDelete({
              type: 'expense',
              id: expenseId,
              name: exp?.description
                ? `${exp.description}${exp.amount ? ` (₹${exp.amount.toLocaleString('en-IN')})` : ''}`
                : 'this expense',
              title: 'Delete Expense',
              message: 'This action is permanent and cannot be undone.',
            })
          }
        />
      )}

      {/* Add Expense Pre-selected for Category */}
      {addExpenseCategory && (
        <AddExpenseModal
          isOpen={Boolean(addExpenseCategory)}
          onClose={() => setAddExpenseCategory(null)}
          defaultCategory={addExpenseCategory}
        />
      )}

      {/* Edit Expense Modal */}
      <EditExpenseModal
        isOpen={Boolean(editingExpense)}
        onClose={() => setEditingExpense(null)}
        expense={editingExpense}
      />

      <ConfirmDeleteModal
        isOpen={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        title={confirmDelete?.title}
        itemName={confirmDelete?.name}
        message={confirmDelete?.message}
        loading={deleteMutation.isPending || deleteExpenseMutation.isPending}
        onConfirm={() => {
          if (!confirmDelete?.id) return;
          const mutation = confirmDelete.type === 'category' ? deleteMutation : deleteExpenseMutation;
          mutation.mutate(confirmDelete.id, {
            onSuccess: () => setConfirmDelete(null),
          });
        }}
      />
    </div>
  );
};
