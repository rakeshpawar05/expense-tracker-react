import React, { useState, useEffect } from 'react';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { updateExpense } from '../../api/expenseApi';
import { getCategoriesApi } from '../../api/categoryApi';
import { getEventsApi } from '../../api/eventApi';
import { getCreditCardsOverviewApi } from '../../api/creditCardApi';
import { useAuth } from '../../context/AuthContext';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Landmark, CreditCard as CreditCardIcon } from 'lucide-react';
import { InlineErrorBanner } from '../common/QueryErrorCard';
import { invalidateFinancialQueries, getApiErrorMessage } from '../../utils/queryInvalidation';

export const EditExpenseModal = ({ isOpen, onClose, expense }) => {
  const { userDetails, currentYearMonth, fetchMonths } = useAuth();
  const queryClient = useQueryClient();

  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState('');
  const [categoryName, setCategoryName] = useState('');
  const [customCategory, setCustomCategory] = useState('');
  const [eventName, setEventName] = useState('');
  const [customEvent, setCustomEvent] = useState('');
  const [paymentMode, setPaymentMode] = useState('BANK');
  const [creditCardId, setCreditCardId] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Populate state when modal opens or expense changes
  useEffect(() => {
    if (isOpen && expense) {
      setErrorMsg('');
      setDescription(expense.description || '');
      setAmount(expense.amount ? String(expense.amount) : '');
      setDate(expense.date || new Date().toISOString().split('T')[0]);
      setCategoryName(expense.categoryName || '');
      setCustomCategory('');
      setEventName(expense.eventName || '');
      setCustomEvent('');
      setPaymentMode(expense.paymentMode || 'BANK');
      setCreditCardId(expense.creditCardId ? String(expense.creditCardId) : '');
    }
  }, [isOpen, expense]);

  const targetYearMonth = /^\d{4}-\d{2}-\d{2}$/.test(date) ? date.slice(0, 7) : currentYearMonth;

  const { data: categories = [] } = useQuery({
    queryKey: ['categories', userDetails?.userId, targetYearMonth],
    queryFn: async () => {
      const res = await getCategoriesApi(userDetails.userId, targetYearMonth);
      return Array.isArray(res.data) ? res.data : [];
    },
    enabled: Boolean(isOpen && userDetails?.userId && targetYearMonth),
    staleTime: 1000 * 60,
  });

  const { data: events = [] } = useQuery({
    queryKey: ['events', userDetails?.userId],
    queryFn: async () => {
      const res = await getEventsApi(userDetails.userId);
      return Array.isArray(res.data) ? res.data : [];
    },
    enabled: Boolean(isOpen && userDetails?.userId),
    staleTime: 1000 * 60,
  });

  const { data: cardsOverview } = useQuery({
    queryKey: ['creditCards', userDetails?.userId],
    queryFn: async () => {
      const res = await getCreditCardsOverviewApi(userDetails.userId);
      return res.data;
    },
    enabled: Boolean(isOpen && userDetails?.userId),
    staleTime: 1000 * 60,
  });

  const creditCards = cardsOverview?.cards || [];

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!description.trim() || !amount || !expense?.id) return;

    try {
      setErrorMsg('');
      setLoading(true);
      const chosenCategory = categoryName === '__NEW__' ? customCategory.trim() : categoryName;
      const chosenEvent = eventName === '__NEW__' ? customEvent.trim() : eventName;

      if (paymentMode === 'CREDIT_CARD' && !creditCardId) {
        setErrorMsg('Please select a credit card (or switch to Bank / UPI / Cash).');
        setLoading(false);
        return;
      }

      await updateExpense(expense.id, {
        description: description.trim(),
        amount: parseInt(amount, 10),
        date,
        categoryName: chosenCategory || null,
        eventName: chosenEvent ? chosenEvent : '',
        userId: userDetails.userId,
        yearMonth: targetYearMonth,
        paymentMode,
        creditCardId: paymentMode === 'CREDIT_CARD' && creditCardId ? Number(creditCardId) : null,
      });

      invalidateFinancialQueries(queryClient);
      await fetchMonths(userDetails.userId);

      onClose();
    } catch (err) {
      console.error('Failed to update expense:', err);
      setErrorMsg(getApiErrorMessage(err, 'Failed to update expense. Please check your network and try again.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Edit Expense" maxWidth="max-w-lg">
      <form onSubmit={handleSubmit} className="space-y-4 text-xs">
        <InlineErrorBanner message={errorMsg} onDismiss={() => setErrorMsg('')} />
        <div>
          <label className="block text-slate-400 font-medium mb-1.5">Description *</label>
          <input
            type="text"
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="e.g., Grocery Shopping, Uber, Wi-Fi Bill"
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
              placeholder="e.g. 1500"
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

        {/* Category Dropdown */}
        <div>
          <label className="block text-slate-400 font-medium mb-1.5">Category</label>
          <select
            value={categoryName}
            onChange={(e) => setCategoryName(e.target.value)}
            className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3.5 py-2.5 text-white focus:outline-none focus:border-indigo-500 cursor-pointer"
          >
            <option value="">-- Select Category --</option>
            {categoryName && categoryName !== '__NEW__' && !categories.some((c) => c.name.toLowerCase() === categoryName.toLowerCase()) && (
              <option value={categoryName}>{categoryName}</option>
            )}
            {categories.map((cat) => (
              <option key={cat.id} value={cat.name}>
                {cat.name}
              </option>
            ))}
            <option value="__NEW__">+ Create New Category...</option>
          </select>
        </div>

        {categoryName === '__NEW__' && (
          <div>
            <label className="block text-slate-400 font-medium mb-1.5">New Category Name</label>
            <input
              type="text"
              required
              value={customCategory}
              onChange={(e) => setCustomCategory(e.target.value)}
              placeholder="e.g. Fitness, Pets, Subscriptions"
              className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3.5 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
            />
          </div>
        )}

        {/* Event Dropdown */}
        <div>
          <label className="block text-slate-400 font-medium mb-1.5">Event (Optional)</label>
          <select
            value={eventName}
            onChange={(e) => setEventName(e.target.value)}
            className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3.5 py-2.5 text-white focus:outline-none focus:border-indigo-500 cursor-pointer"
          >
            <option value="">-- No Event Tag --</option>
            {eventName && eventName !== '__NEW__' && !events.some((ev) => ev.name.toLowerCase() === eventName.toLowerCase()) && (
              <option value={eventName}>{eventName}</option>
            )}
            {events.map((ev) => (
              <option key={ev.id} value={ev.name}>
                {ev.name}
              </option>
            ))}
            <option value="__NEW__">+ Create New Event...</option>
          </select>
        </div>

        {eventName === '__NEW__' && (
          <div>
            <label className="block text-slate-400 font-medium mb-1.5">New Event Name</label>
            <input
              type="text"
              required
              value={customEvent}
              onChange={(e) => setCustomEvent(e.target.value)}
              placeholder="e.g. Goa Vacation, Diwali, Wedding"
              className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3.5 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
            />
          </div>
        )}

        {/* Payment Source Toggle */}
        <div className="space-y-2.5">
          <label className="block text-slate-400 font-medium">Payment Method</label>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setPaymentMode('BANK');
                setCreditCardId('');
              }}
              className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border text-xs font-semibold transition ${
                paymentMode === 'BANK'
                  ? 'bg-indigo-600/20 border-indigo-500 text-indigo-300'
                  : 'bg-slate-900 border-slate-800 text-slate-400 hover:border-slate-700'
              }`}
            >
              <Landmark size={14} />
              <span>Bank / UPI / Cash</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setPaymentMode('CREDIT_CARD');
                if (!creditCardId && creditCards.length > 0) {
                  setCreditCardId(String(creditCards[0].id));
                }
              }}
              className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border text-xs font-semibold transition ${
                paymentMode === 'CREDIT_CARD'
                  ? 'bg-amber-500/15 border-amber-500/60 text-amber-300'
                  : 'bg-slate-900 border-slate-800 text-slate-400 hover:border-slate-700'
              }`}
            >
              <CreditCardIcon size={14} />
              <span>Credit Card</span>
            </button>
          </div>

          {paymentMode === 'CREDIT_CARD' && (
            creditCards.length === 0 ? (
              <p className="text-[11px] text-amber-300 bg-amber-500/10 border border-amber-500/25 rounded-xl px-3 py-2">
                No credit cards available. Add a card on the <span className="font-semibold">Credit Cards</span> page first.
              </p>
            ) : (
              <select
                required
                value={creditCardId}
                onChange={(e) => setCreditCardId(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3.5 py-2.5 text-white focus:outline-none focus:border-indigo-500 cursor-pointer"
              >
                <option value="">-- Select Credit Card --</option>
                {expense?.creditCardId && !creditCards.some((c) => String(c.id) === String(expense.creditCardId)) && (
                  <option value={expense.creditCardId}>
                    {expense.creditCardName || 'Previously Linked Card'} (Archived)
                  </option>
                )}
                {creditCards.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}{c.last4Digits ? ` (•••• ${c.last4Digits})` : ''}
                  </option>
                ))}
              </select>
            )
          )}
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-slate-800">
          <Button type="button" variant="ghost" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" loading={loading}>
            Update Expense
          </Button>
        </div>
      </form>
    </Modal>
  );
};
