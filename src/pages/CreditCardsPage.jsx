import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  getCreditCardsOverviewApi,
  getCardPaymentsApi,
  deleteCreditCardApi,
  deleteCardPaymentApi,
} from '../api/creditCardApi';
import { GlassCard } from '../components/common/GlassCard';
import { Button } from '../components/common/Button';
import { Badge } from '../components/common/Badge';
import { ConfirmDeleteModal } from '../components/common/ConfirmDeleteModal';
import { QueryErrorCard } from '../components/common/QueryErrorCard';
import { AddEditCardModal } from '../components/cards/AddEditCardModal';
import { PayCardBillModal } from '../components/cards/PayCardBillModal';
import { invalidateFinancialQueries } from '../utils/queryInvalidation';
import {
  CreditCard as CreditCardIcon,
  Plus,
  Edit3,
  Trash2,
  CheckCircle2,
  CalendarClock,
  ReceiptIndianRupee,
  Zap,
  AlertTriangle,
  History,
} from 'lucide-react';

export const CreditCardsPage = () => {
  const { userDetails } = useAuth();
  const queryClient = useQueryClient();

  const [isCardModalOpen, setIsCardModalOpen] = useState(false);
  const [editingCard, setEditingCard] = useState(null);
  const [payingCard, setPayingCard] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);

  const {
    data: overview,
    isLoading: loadingCards,
    isError: cardsError,
    refetch: refetchCards,
  } = useQuery({
    queryKey: ['creditCards', userDetails?.userId],
    queryFn: async () => {
      const res = await getCreditCardsOverviewApi(userDetails.userId);
      return res.data;
    },
    enabled: Boolean(userDetails?.userId),
  });

  const { data: payments = [], isLoading: loadingPayments } = useQuery({
    queryKey: ['creditCardPayments', userDetails?.userId],
    queryFn: async () => {
      const res = await getCardPaymentsApi(userDetails.userId);
      return Array.isArray(res.data) ? res.data : [];
    },
    enabled: Boolean(userDetails?.userId),
  });

  const deleteCardMutation = useMutation({
    mutationFn: (id) => deleteCreditCardApi(id),
    onSuccess: () => {
      invalidateFinancialQueries(queryClient);
    },
  });

  const deletePaymentMutation = useMutation({
    mutationFn: (id) => deleteCardPaymentApi(id),
    onSuccess: () => {
      invalidateFinancialQueries(queryClient);
    },
  });

  const cards = overview?.cards || [];
  const totalUnpaidDue = overview?.totalUnpaidDue ?? 0;
  const totalStatementDue = overview?.totalStatementDue ?? 0;
  const totalUnbilled = overview?.totalUnbilled ?? 0;
  const totalCreditLimit = overview?.totalCreditLimit ?? 0;
  const utilization = overview?.overallUtilizationPercent ?? 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-white tracking-tight">Credit Cards &amp; Bills</h1>
          <p className="text-xs text-slate-400">
            Track card swipes in their purchase month and settle bills in their payment month without double-counting
          </p>
        </div>

        <Button
          onClick={() => {
            setEditingCard(null);
            setIsCardModalOpen(true);
          }}
        >
          <Plus size={16} />
          <span>Add Credit Card</span>
        </Button>
      </div>

      {/* Top KPI Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <GlassCard className="p-5 flex items-center justify-between">
          <div>
            <span className="text-[11px] uppercase font-semibold tracking-wider text-slate-400">
              Total Unpaid Due
            </span>
            <p className="text-2xl font-bold text-rose-400 font-mono mt-1">
              ₹{totalUnpaidDue.toLocaleString('en-IN')}
            </p>
            <span className="text-[11px] text-slate-400 block mt-1">
              Statement ₹{totalStatementDue.toLocaleString('en-IN')} &bull; Unbilled ₹
              {totalUnbilled.toLocaleString('en-IN')}
            </span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-rose-500/10 border border-rose-500/25 text-rose-400 flex items-center justify-center">
            <ReceiptIndianRupee size={20} />
          </div>
        </GlassCard>

        <GlassCard className="p-5 flex items-center justify-between">
          <div>
            <span className="text-[11px] uppercase font-semibold tracking-wider text-slate-400">
              Next Payment Due
            </span>
            <p className="text-xl font-bold text-white font-mono mt-1">
              {overview?.nearestDueDate || 'All Settled'}
            </p>
            <span className="text-[11px] text-slate-400 block mt-1">
              {overview?.nearestDueCardName
                ? `Card: ${overview.nearestDueCardName}`
                : 'No unpaid statement dues'}
            </span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/25 text-amber-400 flex items-center justify-center">
            <CalendarClock size={20} />
          </div>
        </GlassCard>

        <GlassCard className="p-5 flex items-center justify-between">
          <div>
            <span className="text-[11px] uppercase font-semibold tracking-wider text-slate-400">
              Credit Utilization
            </span>
            <p className="text-2xl font-bold text-indigo-300 font-mono mt-1">
              {totalCreditLimit > 0 ? `${utilization}%` : 'No Limit Set'}
            </p>
            <span className="text-[11px] text-slate-400 block mt-1">
              {totalCreditLimit > 0
                ? `of ₹${totalCreditLimit.toLocaleString('en-IN')} total limit`
                : 'Add credit limit to monitor ratio'}
            </span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-indigo-500/10 border border-indigo-500/25 text-indigo-400 flex items-center justify-center">
            <CreditCardIcon size={20} />
          </div>
        </GlassCard>
      </div>

      {/* Cards Grid */}
      {loadingCards ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 animate-pulse">
          {[1, 2].map((i) => (
            <div key={i} className="h-56 rounded-2xl glass-card border border-slate-800/80" />
          ))}
        </div>
      ) : cardsError ? (
        <QueryErrorCard
          title="Could not load credit cards"
          message="There was an error fetching your credit cards."
          onRetry={refetchCards}
        />
      ) : cards.length === 0 ? (
        <GlassCard className="p-10 text-center flex flex-col items-center justify-center">
          <div className="w-12 h-12 rounded-2xl bg-indigo-500/10 border border-indigo-500/25 text-indigo-400 flex items-center justify-center mb-3">
            <CreditCardIcon size={24} />
          </div>
          <h3 className="text-sm font-bold text-white mb-1">No Credit Cards Added Yet</h3>
          <p className="text-xs text-slate-400 max-w-md mb-4">
            Add your credit cards to separate swipes from bank cash outflow, track billing cycles, and settle bills with optional EMI, interest, or cashback adjustments.
          </p>
          <Button
            onClick={() => {
              setEditingCard(null);
              setIsCardModalOpen(true);
            }}
            size="sm"
          >
            <Plus size={14} /> Add Your First Card
          </Button>
        </GlassCard>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {cards.map((card) => {
            const limitPct = Math.min(100, card.utilizationPercent || 0);
            const barColor =
              limitPct >= 70
                ? 'bg-rose-500'
                : limitPct >= 30
                ? 'bg-amber-400'
                : 'bg-emerald-400';

            return (
              <GlassCard
                key={card.id}
                className="p-5 flex flex-col justify-between gap-4 border-slate-800 hover:border-indigo-500/35 transition-all group"
              >
                <div className="space-y-4">
                  {/* Card Top Bar */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-11 h-11 rounded-xl bg-gradient-to-tr from-indigo-600/30 to-violet-500/20 border border-indigo-500/30 text-indigo-300 flex items-center justify-center flex-shrink-0">
                        <CreditCardIcon size={20} />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="text-sm font-bold text-white truncate">{card.name}</h3>
                          {card.last4Digits && (
                            <span className="text-[11px] font-mono text-slate-400">
                              •••• {card.last4Digits}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-400 truncate mt-0.5">
                          {card.bankName || 'Credit Card'} &bull; Closes day {card.billingCycleDay}, Due day {card.dueDay}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 flex-shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingCard(card);
                          setIsCardModalOpen(true);
                        }}
                        title="Edit Card"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
                      >
                        <Edit3 size={15} />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmDelete({
                            type: 'card',
                            id: card.id,
                            name: card.name,
                            title: 'Remove Credit Card',
                            message:
                              'If this card has past expenses or bill payments, it will be archived cleanly so historical months remain accurate.',
                          })
                        }
                        title="Remove Card"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>

                  {/* Status Pills */}
                  <div className="flex flex-wrap items-center gap-2">
                    {card.overdue && (
                      <Badge variant="danger" className="text-[10px]">
                        <AlertTriangle size={11} className="mr-1 inline" />
                        Overdue ({card.nextDueDate})
                      </Badge>
                    )}
                    {!card.overdue && card.dueSoon && (
                      <Badge variant="warning" className="text-[10px]">
                        Due Soon ({card.nextDueDate})
                      </Badge>
                    )}
                    {card.autoSettle ? (
                      <Badge variant="success" className="text-[10px]">
                        <Zap size={11} className="mr-1 inline" />
                        Auto-Settle On
                      </Badge>
                    ) : (
                      <Badge variant="neutral" className="text-[10px]">
                        1-Click Confirm
                      </Badge>
                    )}
                  </div>

                  {/* Balance Breakdown Grid */}
                  <div className="grid grid-cols-3 gap-2.5 p-3 rounded-xl bg-slate-900/70 border border-slate-800/90 text-xs">
                    <div>
                      <span className="text-[10px] text-slate-400 block">Statement Due</span>
                      <span
                        className={`font-bold font-mono text-sm ${
                          card.statementDue > 0 ? 'text-rose-400' : 'text-emerald-400'
                        }`}
                      >
                        ₹{(card.statementDue || 0).toLocaleString('en-IN')}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 block">Unbilled Spend</span>
                      <span className="font-bold font-mono text-sm text-amber-300">
                        ₹{(card.unbilledAmount || 0).toLocaleString('en-IN')}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 block">Total Unpaid</span>
                      <span className="font-bold font-mono text-sm text-white">
                        ₹{(card.totalUnpaid || 0).toLocaleString('en-IN')}
                      </span>
                    </div>
                  </div>

                  {/* Credit Limit Bar */}
                  {card.creditLimit > 0 && (
                    <div className="space-y-1.5">
                      <div className="flex justify-between text-[11px] text-slate-400">
                        <span>Utilization: {card.utilizationPercent || 0}%</span>
                        <span className="font-mono">
                          Limit ₹{card.creditLimit.toLocaleString('en-IN')}
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${barColor}`}
                          style={{ width: `${limitPct}%` }}
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Card Footer */}
                <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between gap-2 text-xs">
                  <div className="text-[11px] text-slate-400">
                    <span>Due: </span>
                    <span className="text-slate-200 font-mono">{card.nextDueDate}</span>
                  </div>

                  <Button
                    type="button"
                    size="sm"
                    variant={card.totalUnpaid > 0 ? 'primary' : 'secondary'}
                    onClick={() => setPayingCard(card)}
                  >
                    <CheckCircle2 size={14} />
                    <span>
                      {card.statementDue > 0
                        ? `Pay ₹${card.statementDue.toLocaleString('en-IN')}`
                        : card.totalUnpaid > 0
                        ? `Settle ₹${card.totalUnpaid.toLocaleString('en-IN')}`
                        : 'Record Bill / Fee'}
                    </span>
                  </Button>
                </div>
              </GlassCard>
            );
          })}
        </div>
      )}

      {/* Recent Card Bill Payments History */}
      <GlassCard className="p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-800/80 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-400 flex items-center justify-center">
              <History size={16} />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white">Card Bill Settlement History</h3>
              <p className="text-[11px] text-slate-400">
                Payments recorded against card statements without double-counting into expense categories
              </p>
            </div>
          </div>
        </div>

        {loadingPayments ? (
          <p className="text-xs text-slate-400 py-4 text-center">Loading payment history...</p>
        ) : payments.length === 0 ? (
          <p className="text-xs text-slate-400 py-6 text-center">
            No credit card bill payments recorded yet.
          </p>
        ) : (
          <div className="divide-y divide-slate-800/70">
            {payments.map((p) => (
              <div
                key={p.id}
                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-white">{p.creditCardName}</span>
                    {p.monthName && (
                      <Badge variant="primary" className="text-[10px]">
                        {p.monthName}
                      </Badge>
                    )}
                    {p.autoSettled && (
                      <Badge variant="success" className="text-[10px]">
                        Auto-Settled
                      </Badge>
                    )}
                    {p.statementCreditAmount > 0 && (
                      <Badge variant="warning" className="text-[10px]">
                        +₹{p.statementCreditAmount.toLocaleString('en-IN')} Credit/Cashback
                      </Badge>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-400">
                    Paid on <span className="font-mono text-slate-300">{p.paymentDate}</span>
                    {p.note ? ` • ${p.note}` : ''}
                  </p>
                </div>

                <div className="flex items-center gap-3 self-end sm:self-center">
                  <span className="text-sm font-bold text-emerald-400 font-mono">
                    ₹{(p.amountPaid || 0).toLocaleString('en-IN')}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setConfirmDelete({
                        type: 'payment',
                        id: p.id,
                        name: `₹${(p.amountPaid || 0).toLocaleString('en-IN')} payment for ${p.creditCardName}`,
                        title: 'Remove Bill Payment',
                        message:
                          'Removing this settlement will restore that amount back to the card’s unpaid balance.',
                      })
                    }
                    title="Delete Bill Payment"
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </GlassCard>

      <AddEditCardModal
        isOpen={isCardModalOpen}
        onClose={() => {
          setIsCardModalOpen(false);
          setEditingCard(null);
        }}
        card={editingCard}
      />

      <PayCardBillModal
        isOpen={Boolean(payingCard)}
        onClose={() => setPayingCard(null)}
        card={payingCard}
      />

      <ConfirmDeleteModal
        isOpen={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        title={confirmDelete?.title}
        itemName={confirmDelete?.name}
        message={confirmDelete?.message}
        loading={deleteCardMutation.isPending || deletePaymentMutation.isPending}
        onConfirm={() => {
          if (!confirmDelete) return;
          if (confirmDelete.type === 'card') {
            deleteCardMutation.mutate(confirmDelete.id, {
              onSuccess: () => setConfirmDelete(null),
            });
          } else {
            deletePaymentMutation.mutate(confirmDelete.id, {
              onSuccess: () => setConfirmDelete(null),
            });
          }
        }}
      />
    </div>
  );
};
