import React, { useState, useEffect } from 'react';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { InlineErrorBanner } from '../common/QueryErrorCard';
import { createCreditCardApi, updateCreditCardApi } from '../../api/creditCardApi';
import { useAuth } from '../../context/AuthContext';
import { useQueryClient } from '@tanstack/react-query';
import { invalidateFinancialQueries, getApiErrorMessage } from '../../utils/queryInvalidation';

export const AddEditCardModal = ({ isOpen, onClose, card = null }) => {
  const { userDetails } = useAuth();
  const queryClient = useQueryClient();
  const isEditing = Boolean(card?.id);

  const [name, setName] = useState('');
  const [bankName, setBankName] = useState('');
  const [last4Digits, setLast4Digits] = useState('');
  const [creditLimit, setCreditLimit] = useState('');
  const [billingCycleDay, setBillingCycleDay] = useState('31');
  const [dueDay, setDueDay] = useState('15');
  const [autoSettle, setAutoSettle] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg('');
    if (card) {
      setName(card.name || '');
      setBankName(card.bankName || '');
      setLast4Digits(card.last4Digits || '');
      setCreditLimit(card.creditLimit ? String(card.creditLimit) : '');
      setBillingCycleDay(card.billingCycleDay ? String(card.billingCycleDay) : '31');
      setDueDay(card.dueDay ? String(card.dueDay) : '15');
      setAutoSettle(Boolean(card.autoSettle));
    } else {
      setName('');
      setBankName('');
      setLast4Digits('');
      setCreditLimit('');
      setBillingCycleDay('31');
      setDueDay('15');
      setAutoSettle(false);
    }
  }, [isOpen, card]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;

    if (last4Digits && !/^\d{4}$/.test(last4Digits.trim())) {
      setErrorMsg('Last 4 digits must be exactly 4 numbers.');
      return;
    }

    try {
      setErrorMsg('');
      setLoading(true);
      const payload = {
        userId: userDetails.userId,
        name: name.trim(),
        bankName: bankName.trim() || null,
        last4Digits: last4Digits.trim() || null,
        creditLimit: creditLimit ? parseInt(creditLimit, 10) : null,
        billingCycleDay: parseInt(billingCycleDay, 10) || 31,
        dueDay: parseInt(dueDay, 10) || 15,
        autoSettle,
      };

      if (isEditing) {
        await updateCreditCardApi(card.id, payload);
      } else {
        await createCreditCardApi(payload);
      }

      invalidateFinancialQueries(queryClient);
      onClose();
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Failed to save credit card details.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? 'Edit Credit Card' : 'Add Credit Card'}
      maxWidth="max-w-lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4 text-xs">
        <InlineErrorBanner message={errorMsg} onDismiss={() => setErrorMsg('')} />

        <div>
          <label className="block text-slate-400 font-medium mb-1.5">Card Name *</label>
          <input
            type="text"
            required
            minLength={2}
            maxLength={100}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., HDFC Millennia, SBI Cashback"
            className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3.5 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-slate-400 font-medium mb-1.5">Bank / Issuer</label>
            <input
              type="text"
              maxLength={100}
              value={bankName}
              onChange={(e) => setBankName(e.target.value)}
              placeholder="e.g., HDFC Bank"
              className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3.5 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div>
            <label className="block text-slate-400 font-medium mb-1.5">Last 4 Digits</label>
            <input
              type="text"
              inputMode="numeric"
              maxLength={4}
              value={last4Digits}
              onChange={(e) => setLast4Digits(e.target.value.replace(/\D/g, ''))}
              placeholder="e.g., 4821"
              className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3.5 py-2.5 text-white font-mono placeholder-slate-500 focus:outline-none focus:border-indigo-500"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-slate-400 font-medium mb-1.5">Credit Limit (₹)</label>
            <input
              type="number"
              min="1"
              value={creditLimit}
              onChange={(e) => setCreditLimit(e.target.value)}
              placeholder="e.g. 150000"
              className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3.5 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div>
            <label className="block text-slate-400 font-medium mb-1.5">Statement Day *</label>
            <input
              type="number"
              required
              min="1"
              max="31"
              value={billingCycleDay}
              onChange={(e) => setBillingCycleDay(e.target.value)}
              className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3.5 py-2.5 text-white focus:outline-none focus:border-indigo-500"
            />
            <span className="text-[10px] text-slate-500 mt-1 block">31 = month-end</span>
          </div>

          <div>
            <label className="block text-slate-400 font-medium mb-1.5">Due Day *</label>
            <input
              type="number"
              required
              min="1"
              max="31"
              value={dueDay}
              onChange={(e) => setDueDay(e.target.value)}
              className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3.5 py-2.5 text-white focus:outline-none focus:border-indigo-500"
            />
            <span className="text-[10px] text-slate-500 mt-1 block">Bill due day</span>
          </div>
        </div>

        <label className="flex items-start gap-3 p-3 rounded-xl bg-slate-900/70 border border-slate-800 cursor-pointer hover:border-slate-700 transition">
          <input
            type="checkbox"
            checked={autoSettle}
            onChange={(e) => setAutoSettle(e.target.checked)}
            className="mt-0.5 rounded border-slate-600 bg-slate-800 text-indigo-500 focus:ring-indigo-500"
          />
          <div>
            <span className="text-white font-semibold block">
              Enable Auto-Settle on Due Date
            </span>
            <span className="text-[11px] text-slate-400">
              Automatically record full statement due payment on the card's due date (best if you use bank Auto-Debit).
            </span>
          </div>
        </label>

        <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-800">
          <Button type="button" variant="ghost" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" loading={loading}>
            {isEditing ? 'Update Card' : 'Add Card'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
