import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  getSavingsApi,
  createSavingApi,
  deleteSavingApi,
  getSavingGoalsApi,
  createSavingGoalApi,
  updateSavingGoalApi,
  deleteSavingGoalApi,
} from '../api/savingApi';
import { GlassCard } from '../components/common/GlassCard';
import { Button } from '../components/common/Button';
import { Modal } from '../components/common/Modal';
import { ConfirmDeleteModal } from '../components/common/ConfirmDeleteModal';
import { QueryErrorCard, InlineErrorBanner } from '../components/common/QueryErrorCard';
import { Badge } from '../components/common/Badge';
import { getApiErrorMessage, invalidateFinancialQueries } from '../utils/queryInvalidation';
import { PiggyBank, Plus, Trash2, Edit3, Calendar, Target, CheckCircle2 } from 'lucide-react';

export const SavingsPage = () => {
  const { userDetails, currentYearMonth } = useAuth();
  const queryClient = useQueryClient();

  // Monthly savings deposit modal
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [selectedGoalId, setSelectedGoalId] = useState('');
  const [formError, setFormError] = useState('');

  // Goal create/edit modal
  const [isGoalModalOpen, setIsGoalModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState(null);
  const [goalName, setGoalName] = useState('');
  const [goalTargetAmount, setGoalTargetAmount] = useState('');
  const [goalTargetDate, setGoalTargetDate] = useState('');
  const [goalNotes, setGoalNotes] = useState('');
  const [goalError, setGoalError] = useState('');

  // Unified delete modal state ({ type: 'saving' | 'goal', ... })
  const [confirmDelete, setConfirmDelete] = useState(null);

  const { data: savings = [], isLoading, isError, refetch } = useQuery({
    queryKey: ['savings', userDetails?.userId, currentYearMonth],
    queryFn: async () => {
      const res = await getSavingsApi(userDetails.userId, currentYearMonth);
      return Array.isArray(res.data) ? res.data : [];
    },
    enabled: Boolean(userDetails?.userId && currentYearMonth),
  });

  const { data: goals = [], isLoading: loadingGoals } = useQuery({
    queryKey: ['savingGoals', userDetails?.userId],
    queryFn: async () => {
      const res = await getSavingGoalsApi(userDetails.userId);
      return Array.isArray(res.data) ? res.data : [];
    },
    enabled: Boolean(userDetails?.userId),
  });

  const createMutation = useMutation({
    mutationFn: (newSaving) => createSavingApi(newSaving),
    onSuccess: () => {
      setFormError('');
      invalidateFinancialQueries(queryClient);
      setIsAddOpen(false);
      setDescription('');
      setAmount('');
      setSelectedGoalId('');
    },
    onError: (err) => {
      setFormError(getApiErrorMessage(err, 'Failed to log saving deposit. Please try again.'));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => deleteSavingApi(id),
    onSuccess: () => {
      invalidateFinancialQueries(queryClient);
    },
  });

  const saveGoalMutation = useMutation({
    mutationFn: async (payload) => {
      if (editingGoal?.id) {
        return await updateSavingGoalApi(editingGoal.id, payload);
      }
      return await createSavingGoalApi(payload);
    },
    onSuccess: () => {
      setGoalError('');
      invalidateFinancialQueries(queryClient);
      setIsGoalModalOpen(false);
      setEditingGoal(null);
    },
    onError: (err) => {
      setGoalError(getApiErrorMessage(err, 'Failed to save savings goal.'));
    },
  });

  const deleteGoalMutation = useMutation({
    mutationFn: (goalId) => deleteSavingGoalApi(goalId),
    onSuccess: () => {
      invalidateFinancialQueries(queryClient);
    },
  });

  const totalSavedThisMonth = savings.reduce((acc, s) => acc + (s.amount || 0), 0);

  const openAddDepositModal = (preselectedGoal = null) => {
    setFormError('');
    setDescription(preselectedGoal ? `${preselectedGoal.name} Contribution` : '');
    setAmount('');
    setSelectedGoalId(preselectedGoal ? String(preselectedGoal.id) : '');
    setIsAddOpen(true);
  };

  const openGoalModal = (goal = null) => {
    setGoalError('');
    setEditingGoal(goal);
    if (goal) {
      setGoalName(goal.name || '');
      setGoalTargetAmount(goal.targetAmount ? String(goal.targetAmount) : '');
      setGoalTargetDate(goal.targetDate || '');
      setGoalNotes(goal.notes || '');
    } else {
      setGoalName('');
      setGoalTargetAmount('');
      setGoalTargetDate('');
      setGoalNotes('');
    }
    setIsGoalModalOpen(true);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!description.trim() || !amount) return;

    createMutation.mutate({
      description: description.trim(),
      amount: parseInt(amount, 10),
      date,
      categoryName: 'Savings',
      userId: userDetails.userId,
      yearMonth: currentYearMonth,
      savingGoalId: selectedGoalId ? Number(selectedGoalId) : null,
    });
  };

  const handleGoalSubmit = (e) => {
    e.preventDefault();
    if (!goalName.trim() || !goalTargetAmount) return;

    saveGoalMutation.mutate({
      userId: userDetails.userId,
      name: goalName.trim(),
      targetAmount: parseInt(goalTargetAmount, 10),
      targetDate: goalTargetDate || null,
      notes: goalNotes.trim() || null,
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-white tracking-tight">Savings Vault &amp; Goals</h1>
          <p className="text-xs text-slate-400">
            Track long-term goals fed by monthly saving deposits across all cycles
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="secondary" onClick={() => openGoalModal(null)}>
            <Target size={15} />
            <span>New Goal</span>
          </Button>
          <Button onClick={() => openAddDepositModal(null)}>
            <Plus size={16} />
            <span>Add Deposit</span>
          </Button>
        </div>
      </div>

      {/* Summary KPI Banner */}
      <GlassCard className="p-6 bg-gradient-to-r from-amber-500/10 via-slate-900 to-indigo-500/10 border-amber-500/20">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-amber-500/20 border border-amber-500/30 text-amber-400 flex items-center justify-center flex-shrink-0">
              <PiggyBank size={26} />
            </div>
            <div>
              <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                Total Allocated this Month
              </span>
              <h2 className="text-3xl font-extrabold text-white mt-0.5">
                ₹{totalSavedThisMonth.toLocaleString('en-IN')}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <Badge variant="warning">{savings.length} deposits this month</Badge>
            <Badge variant="primary">{goals.length} active goal{goals.length !== 1 ? 's' : ''}</Badge>
          </div>
        </div>
      </GlassCard>

      {/* Persistent Savings Goals Section */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
            <Target size={14} className="text-indigo-400" />
            <span>Long-Term Savings Goals</span>
          </h3>
        </div>

        {loadingGoals ? (
          <p className="text-xs text-slate-400 py-4">Loading goals...</p>
        ) : goals.length === 0 ? (
          <GlassCard className="p-6 text-center">
            <p className="text-xs text-slate-400 mb-3">
              No savings goals yet. Create a goal (e.g. Emergency Fund, Car Downpayment) and link monthly deposits toward it.
            </p>
            <Button type="button" variant="secondary" size="sm" onClick={() => openGoalModal(null)}>
              <Target size={14} /> Create First Goal
            </Button>
          </GlassCard>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {goals.map((goal) => {
              const pct = goal.progressPercent || 0;
              const isCompleted = goal.remainingAmount === 0 && goal.targetAmount > 0;

              return (
                <GlassCard key={goal.id} className="p-5 flex flex-col justify-between gap-4 group">
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="text-sm font-bold text-white truncate">{goal.name}</h4>
                          {isCompleted && (
                            <Badge variant="success" className="text-[10px] inline-flex items-center gap-1">
                              <CheckCircle2 size={10} /> Reached
                            </Badge>
                          )}
                        </div>
                        {goal.targetDate && (
                          <p className="text-[11px] text-slate-400 font-mono mt-0.5">
                            Target: {goal.targetDate}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-1 flex-shrink-0">
                        <button
                          type="button"
                          onClick={() => openGoalModal(goal)}
                          title="Edit Goal"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
                        >
                          <Edit3 size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmDelete({
                              type: 'goal',
                              id: goal.id,
                              name: goal.name,
                              title: 'Delete Savings Goal',
                              message:
                                'Deleting this goal removes the goal milestone only — existing monthly saving entries remain untouched.',
                            })
                          }
                          title="Delete Goal"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-baseline justify-between text-xs">
                        <span className="font-bold text-emerald-400 font-mono">
                          ₹{(goal.savedAmount || 0).toLocaleString('en-IN')}
                        </span>
                        <span className="text-slate-400 font-mono text-[11px]">
                          of ₹{(goal.targetAmount || 0).toLocaleString('en-IN')} ({pct}%)
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            isCompleted ? 'bg-emerald-400' : 'bg-indigo-500'
                          }`}
                          style={{ width: `${Math.min(100, pct)}%` }}
                        />
                      </div>
                      {!isCompleted && (
                        <p className="text-[11px] text-slate-400">
                          ₹{(goal.remainingAmount || 0).toLocaleString('en-IN')} remaining &bull;{' '}
                          {goal.contributionCount || 0} deposit{goal.contributionCount !== 1 ? 's' : ''}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-800/80 flex justify-end">
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={() => openAddDepositModal(goal)}
                    >
                      <Plus size={13} /> Contribute
                    </Button>
                  </div>
                </GlassCard>
              );
            })}
          </div>
        )}
      </div>

      {/* Savings List for Active Month */}
      <div className="space-y-3">
        <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wider">
          Deposits for {currentYearMonth}
        </h3>

        {isLoading ? (
          <p className="text-xs text-slate-400 text-center py-8">Loading savings records...</p>
        ) : isError ? (
          <QueryErrorCard
            title="Could not load savings"
            message="There was an error fetching your savings records for this month."
            onRetry={refetch}
          />
        ) : savings.length === 0 ? (
          <GlassCard className="text-center py-12">
            <p className="text-xs text-slate-400 mb-3">No savings entries logged for this month.</p>
            <Button onClick={() => openAddDepositModal(null)} size="sm">
              <Plus size={14} /> Log First Deposit
            </Button>
          </GlassCard>
        ) : (
          savings.map((item) => (
            <div
              key={item.id}
              className="glass-card p-4 rounded-xl flex items-center justify-between gap-4 group"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center justify-center font-bold flex-shrink-0">
                  ₹
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h4 className="text-xs font-bold text-white truncate">{item.description}</h4>
                    {item.savingGoalName && (
                      <Badge variant="primary" className="text-[10px] py-0 px-2">
                        {item.savingGoalName}
                      </Badge>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-400 flex items-center gap-1 mt-0.5 font-mono">
                    <Calendar size={12} className="text-slate-500" />
                    {item.date}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3 flex-shrink-0">
                <span className="text-sm font-bold text-amber-400 font-mono">
                  +₹{item.amount.toLocaleString('en-IN')}
                </span>
                <button
                  onClick={() =>
                    setConfirmDelete({
                      type: 'saving',
                      id: item.id,
                      name: `${item.description} (₹${(item.amount || 0).toLocaleString('en-IN')})`,
                      title: 'Delete Saving Entry',
                      message: 'This saving deposit will be permanently deleted.',
                    })
                  }
                  title="Delete Saving"
                  className="p-1.5 text-slate-500 hover:text-rose-400 transition opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Add Deposit Modal */}
      <Modal isOpen={isAddOpen} onClose={() => setIsAddOpen(false)} title="Log Savings Deposit">
        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <InlineErrorBanner message={formError} onDismiss={() => setFormError('')} />
          <div>
            <label className="block text-slate-400 font-medium mb-1.5">Description *</label>
            <input
              type="text"
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g., Emergency Fund, Stocks SIP, Gold Deposit"
              className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3.5 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-400 font-medium mb-1.5">Amount (₹) *</label>
              <input
                type="number"
                required
                min="1"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="e.g. 5000"
                className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3.5 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block text-slate-400 font-medium mb-1.5">Date *</label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3.5 py-2.5 text-white focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-slate-400 font-medium mb-1.5">
              Assign to Savings Goal (Optional)
            </label>
            <select
              value={selectedGoalId}
              onChange={(e) => setSelectedGoalId(e.target.value)}
              className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3.5 py-2.5 text-white focus:outline-none focus:border-indigo-500 cursor-pointer"
            >
              <option value="">-- No Specific Goal --</option>
              {goals.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name} (Target ₹{(g.targetAmount || 0).toLocaleString('en-IN')})
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-slate-800">
            <Button type="button" variant="ghost" onClick={() => setIsAddOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={createMutation.isPending}>
              Save Deposit
            </Button>
          </div>
        </form>
      </Modal>

      {/* Create / Edit Goal Modal */}
      <Modal
        isOpen={isGoalModalOpen}
        onClose={() => {
          setIsGoalModalOpen(false);
          setEditingGoal(null);
        }}
        title={editingGoal ? 'Edit Savings Goal' : 'Create Savings Goal'}
      >
        <form onSubmit={handleGoalSubmit} className="space-y-4 text-xs">
          <InlineErrorBanner message={goalError} onDismiss={() => setGoalError('')} />
          <div>
            <label className="block text-slate-400 font-medium mb-1.5">Goal Name *</label>
            <input
              type="text"
              required
              minLength={2}
              maxLength={100}
              value={goalName}
              onChange={(e) => setGoalName(e.target.value)}
              placeholder="e.g., Emergency Fund, House Downpayment, Europe Trip"
              className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3.5 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-400 font-medium mb-1.5">Target Amount (₹) *</label>
              <input
                type="number"
                required
                min="1"
                value={goalTargetAmount}
                onChange={(e) => setGoalTargetAmount(e.target.value)}
                placeholder="e.g., 150000"
                className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3.5 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block text-slate-400 font-medium mb-1.5">Target Date (Optional)</label>
              <input
                type="date"
                value={goalTargetDate}
                onChange={(e) => setGoalTargetDate(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3.5 py-2.5 text-white focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-slate-400 font-medium mb-1.5">Notes (Optional)</label>
            <input
              type="text"
              maxLength={255}
              value={goalNotes}
              onChange={(e) => setGoalNotes(e.target.value)}
              placeholder="e.g., Keep in liquid fund / high-yield FD"
              className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3.5 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-slate-800">
            <Button type="button" variant="ghost" onClick={() => setIsGoalModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saveGoalMutation.isPending}>
              {editingGoal ? 'Update Goal' : 'Create Goal'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDeleteModal
        isOpen={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        title={confirmDelete?.title}
        itemName={confirmDelete?.name}
        message={confirmDelete?.message}
        loading={deleteMutation.isPending || deleteGoalMutation.isPending}
        onConfirm={() => {
          if (!confirmDelete?.id) return;
          if (confirmDelete.type === 'goal') {
            deleteGoalMutation.mutate(confirmDelete.id, {
              onSuccess: () => setConfirmDelete(null),
            });
          } else {
            deleteMutation.mutate(confirmDelete.id, {
              onSuccess: () => setConfirmDelete(null),
            });
          }
        }}
      />
    </div>
  );
};
