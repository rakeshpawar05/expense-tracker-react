import React, { useState, useEffect } from 'react';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { createExpense } from '../../api/expenseApi';
import { getCategoriesApi } from '../../api/categoryApi';
import { getEventsApi } from '../../api/eventApi';
import { getCreditCardsOverviewApi } from '../../api/creditCardApi';
import { parseExpenseTextApi } from '../../api/aiApi';
import { useAuth } from '../../context/AuthContext';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Sparkles, Wand2, Loader2, Landmark, CreditCard as CreditCardIcon } from 'lucide-react';
import { InlineErrorBanner } from '../common/QueryErrorCard';
import { getDefaultDateForYearMonth } from '../../utils/dateFormat';
import { invalidateFinancialQueries, getApiErrorMessage } from '../../utils/queryInvalidation';

export const AddExpenseModal = ({
  isOpen,
  onClose,
  defaultCategory = '',
  defaultEvent = '',
  initialData = null,
}) => {
  const { userDetails, currentYearMonth, fetchMonths } = useAuth();
  const queryClient = useQueryClient();

  const [aiInput, setAiInput] = useState('');
  const [parsingAi, setParsingAi] = useState(false);

  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(() => getDefaultDateForYearMonth(currentYearMonth));
  const [categoryName, setCategoryName] = useState('');
  const [customCategory, setCustomCategory] = useState('');
  const [eventName, setEventName] = useState('');
  const [customEvent, setCustomEvent] = useState('');
  const [paymentMode, setPaymentMode] = useState('BANK');
  const [creditCardId, setCreditCardId] = useState('');
  const [reimbursableAmount, setReimbursableAmount] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Reset or populate state cleanly whenever the modal opens
  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg('');
    setAiInput('');
    setCustomCategory('');
    setCustomEvent('');

    if (initialData) {
      setDescription(initialData.description || '');
      setAmount(initialData.amount ? String(initialData.amount) : '');
      setDate(initialData.date || getDefaultDateForYearMonth(currentYearMonth));
      setCategoryName(initialData.categoryName || defaultCategory || '');
      setEventName(initialData.eventName || defaultEvent || '');
      setPaymentMode(initialData.paymentMode || 'BANK');
      setCreditCardId(initialData.creditCardId ? String(initialData.creditCardId) : '');
      setReimbursableAmount(initialData.reimbursableAmount ? String(initialData.reimbursableAmount) : '');
    } else {
      setDescription('');
      setAmount('');
      setDate(getDefaultDateForYearMonth(currentYearMonth));
      setCategoryName(defaultCategory || '');
      setEventName(defaultEvent || '');
      setPaymentMode('BANK');
      setCreditCardId('');
      setReimbursableAmount('');
    }
  }, [isOpen, initialData, defaultCategory, defaultEvent, currentYearMonth]);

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

  useEffect(() => {
    if (!isOpen) return;
    if (defaultCategory) {
      setCategoryName(defaultCategory);
    } else if (!initialData?.categoryName && categories.length > 0 && !categoryName) {
      setCategoryName(categories[0].name);
    }
  }, [isOpen, defaultCategory, initialData, categories]);

  useEffect(() => {
    if (isOpen && defaultEvent) {
      setEventName(defaultEvent);
    }
  }, [isOpen, defaultEvent]);

  const handleAiAutoFill = async () => {
    if (!aiInput.trim() || parsingAi) return;

    try {
      setErrorMsg('');
      setParsingAi(true);
      const res = await parseExpenseTextApi({
        userId: userDetails?.userId,
        text: aiInput.trim(),
        defaultDate: date,
        yearMonth: targetYearMonth,
      });

      if (res.data) {
        if (res.data.description) setDescription(res.data.description);
        if (res.data.amount) setAmount(String(res.data.amount));
        if (res.data.date) setDate(res.data.date);
        if (res.data.categoryName) setCategoryName(res.data.categoryName);
        if (res.data.eventName) setEventName(res.data.eventName);
        if (res.data.paymentMode === 'CREDIT_CARD') {
          setPaymentMode('CREDIT_CARD');
          if (res.data.creditCardId) {
            setCreditCardId(String(res.data.creditCardId));
          } else if (creditCards.length > 0) {
            setCreditCardId(String(creditCards[0].id));
          }
        } else {
          setPaymentMode('BANK');
          setCreditCardId('');
        }
        setAiInput('');
      }
    } catch (err) {
      console.error('Failed to parse text with AI:', err);
      setErrorMsg(getApiErrorMessage(err, 'Could not parse text with AI. Please fill in details manually.'));
    } finally {
      setParsingAi(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!description.trim() || !amount) return;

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

      const totalPaidInt = parseInt(amount, 10);
      const splitInt = reimbursableAmount ? parseInt(reimbursableAmount, 10) : 0;
      if (splitInt < 0 || splitInt > totalPaidInt) {
        setErrorMsg('Reimbursable split amount cannot exceed the total paid amount.');
        setLoading(false);
        return;
      }

      await createExpense({
        description: description.trim(),
        amount: totalPaidInt,
        date,
        categoryName: chosenCategory || 'General',
        eventName: chosenEvent.trim() ? chosenEvent.trim() : null,
        userId: userDetails.userId,
        yearMonth: targetYearMonth,
        paymentMode,
        creditCardId: paymentMode === 'CREDIT_CARD' && creditCardId ? Number(creditCardId) : null,
        reimbursableAmount: splitInt,
      });

      // Invalidate queries so dashboard, expenses feed, categories, events, months, and AI insights update immediately
      invalidateFinancialQueries(queryClient);
      await fetchMonths(userDetails.userId);

      onClose();
    } catch (err) {
      console.error('Failed to create expense:', err);
      setErrorMsg(getApiErrorMessage(err, 'Failed to save expense. Please try again.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Record New Expense" maxWidth="max-w-lg">
      <div className="space-y-4">
        <InlineErrorBanner message={errorMsg} onDismiss={() => setErrorMsg('')} />
        {/* AI Quick Auto-Fill Bar */}
        <div className="p-2.5 rounded-xl bg-slate-900/90 border border-indigo-500/30 flex items-center gap-2">
          <div className="text-indigo-400 pl-1">
            <Sparkles size={14} className="animate-pulse" />
          </div>
          <input
            type="text"
            value={aiInput}
            onChange={(e) => setAiInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAiAutoFill();
              }
            }}
            placeholder="Paste SMS or natural text to auto-fill (e.g. 'Paid 450 to Uber')..."
            className="w-full bg-transparent border-none text-[11px] text-white placeholder-slate-500 focus:outline-none focus:ring-0"
          />
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={handleAiAutoFill}
            disabled={!aiInput.trim() || parsingAi}
            className="py-1 px-2.5 text-[10px] gap-1 flex-shrink-0"
          >
            {parsingAi ? (
              <Loader2 size={11} className="animate-spin text-indigo-400" />
            ) : (
              <Wand2 size={11} />
            )}
            <span>Auto-Fill</span>
          </Button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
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
                  No credit cards added yet. Add a card on the <span className="font-semibold">Credit Cards</span> page first.
                </p>
              ) : (
                <select
                  required
                  value={creditCardId}
                  onChange={(e) => setCreditCardId(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3.5 py-2.5 text-white focus:outline-none focus:border-indigo-500 cursor-pointer"
                >
                  <option value="">-- Select Credit Card --</option>
                  {creditCards.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}{c.last4Digits ? ` (•••• ${c.last4Digits})` : ''}
                    </option>
                  ))}
                </select>
              )
            )}
          </div>

          {/* Optional Split / Reimbursement */}
          <div className="p-3 rounded-xl bg-slate-900/60 border border-slate-800 space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-slate-300 font-medium">Split / Reimbursable Amount (₹)</label>
              <span className="text-[10px] text-slate-500">Optional</span>
            </div>
            <input
              type="number"
              min="0"
              max={amount || undefined}
              value={reimbursableAmount}
              onChange={(e) => setReimbursableAmount(e.target.value)}
              placeholder="e.g. 0 (amount owed back by friends/work)"
              className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3.5 py-2 text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
            />
            {parseInt(reimbursableAmount || '0', 10) > 0 && parseInt(amount || '0', 10) > 0 && (
              <p className="text-[11px] text-indigo-300">
                Your net personal share:{' '}
                <span className="font-mono font-bold">
                  ₹{Math.max(0, parseInt(amount, 10) - parseInt(reimbursableAmount, 10)).toLocaleString('en-IN')}
                </span>{' '}
                (full ₹{parseInt(amount, 10).toLocaleString('en-IN')} still tracked on card/bank)
              </p>
            )}
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-slate-800">
            <Button type="button" variant="ghost" onClick={onClose} disabled={loading}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={loading}>
              Save Expense
            </Button>
          </div>
        </form>
      </div>
    </Modal>
  );
};
