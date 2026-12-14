import React, { useState, useEffect } from 'react';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { InlineErrorBanner } from '../common/QueryErrorCard';
import { recordCardPaymentApi } from '../../api/creditCardApi';
import { getCategoriesApi } from '../../api/categoryApi';
import { useAuth } from '../../context/AuthContext';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { invalidateFinancialQueries, getApiErrorMessage } from '../../utils/queryInvalidation';
import { Info } from 'lucide-react';

export const PayCardBillModal = ({ isOpen, onClose, card }) => {
  const { userDetails, fetchMonths } = useAuth();
  const queryClient = useQueryClient();

  const todayStr = new Date().toISOString().split('T')[0];

  const [paymentDate, setPaymentDate] = useState(todayStr);
  const [adjustmentType, setAdjustmentType] = useState('NONE');
  const [adjustmentValue, setAdjustmentValue] = useState('');
  const [adjustmentDescription, setAdjustmentDescription] = useState('');
  const [adjustmentCategoryName, setAdjustmentCategoryName] = useState('');
  const [customCategory, setCustomCategory] = useState('');
  const [amountPaid, setAmountPaid] = useState('');
  const [amountManuallyEdited, setAmountManuallyEdited] = useState(false);
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const trackedBaseDue = card
    ? (card.statementDue > 0 ? card.statementDue : card.totalUnpaid || 0)
    : 0;

  const numericAdj = (() => {
    const val = Math.abs(parseInt(adjustmentValue || '0', 10) || 0);
    if (adjustmentType === 'NONE' || val === 0) return 0;
    return adjustmentType === 'CASHBACK_CREDIT' ? -val : val;
  })();

  const totalStatementBill = Math.max(0, trackedBaseDue + numericAdj);

  useEffect(() => {
    if (!isOpen || !card) return;
    setErrorMsg('');
    setPaymentDate(new Date().toISOString().split('T')[0]);
    setAdjustmentType('NONE');
    setAdjustmentValue('');
    setAdjustmentDescription('');
    setAdjustmentCategoryName('');
    setCustomCategory('');
    setNote('');
    setAmountManuallyEdited(false);
    const defaultBill = card.statementDue > 0 ? card.statementDue : card.totalUnpaid || 0;
    setAmountPaid(String(defaultBill));
  }, [isOpen, card]);

  useEffect(() => {
    if (!isOpen || amountManuallyEdited) return;
    setAmountPaid(String(totalStatementBill));
  }, [isOpen, totalStatementBill, amountManuallyEdited]);

  const paymentYm = /^\d{4}-\d{2}-\d{2}$/.test(paymentDate) ? paymentDate.slice(0, 7) : '';

  const { data: categories = [] } = useQuery({
    queryKey: ['categories', userDetails?.userId, paymentYm],
    queryFn: async () => {
      const res = await getCategoriesApi(userDetails.userId, paymentYm);
      return Array.isArray(res.data) ? res.data : [];
    },
    enabled: Boolean(
      isOpen &&
        userDetails?.userId &&
        paymentYm &&
        (adjustmentType === 'EMI' || adjustmentType === 'INTEREST_FEE')
    ),
    staleTime: 1000 * 60,
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!card?.id) return;

    const paidInt = parseInt(amountPaid || '0', 10);
    if (Number.isNaN(paidInt) || paidInt < 0) {
      setErrorMsg('Enter a valid non-negative payment amount.');
      return;
    }

    const chosenCategory =
      adjustmentCategoryName === '__NEW__' ? customCategory.trim() : adjustmentCategoryName;

    try {
      setErrorMsg('');
      setLoading(true);
      await recordCardPaymentApi(card.id, userDetails.userId, {
        amountPaid: paidInt,
        paymentDate,
        adjustmentAmount: numericAdj,
        adjustmentType,
        adjustmentDescription: adjustmentDescription.trim() || null,
        adjustmentCategoryName: chosenCategory || null,
        statementCycleKey: card.statementDue > 0 ? card.cycleKey : null,
        note: note.trim() || null,
      });

      invalidateFinancialQueries(queryClient);
      await fetchMonths(userDetails.userId);
      onClose();
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Failed to record credit card payment.'));
    } finally {
      setLoading(false);
    }
  };

  if (!card) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Pay Bill — ${card.name}`}
      maxWidth="max-w-lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4 text-xs">
        <InlineErrorBanner message={errorMsg} onDismiss={() => setErrorMsg('')} />

        {/* Step 1: Tracked Swipes Reference */}
        <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800 flex items-center justify-between">
          <div>
            <span className="text-[11px] text-slate-400 block">
              {card.statementDue > 0 ? 'Tracked Statement Swipes Due' : 'Tracked Unpaid Card Spend'}
            </span>
            <span className="text-[10px] text-slate-500">
              {card.statementDue > 0 && card.unbilledAmount > 0
                ? `+ ₹${card.unbilledAmount.toLocaleString('en-IN')} unbilled next cycle`
                : 'Auto-calculated from your logged card expenses'}
            </span>
          </div>
          <span className="text-base font-bold text-white font-mono">
            ₹{trackedBaseDue.toLocaleString('en-IN')}
          </span>
        </div>

        {/* Step 2: Optional Statement Adjustment (EMI / Interest / Cashback) */}
        <div className="p-3.5 rounded-xl bg-slate-900/50 border border-slate-800/90 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <label className="text-slate-300 font-semibold">
              Bill Adjustment (EMI / Interest / Cashback)
            </label>
            <span className="text-[10px] text-slate-500">Optional</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <select
              value={adjustmentType}
              onChange={(e) => {
                setAdjustmentType(e.target.value);
                if (e.target.value === 'NONE') setAdjustmentValue('');
              }}
              className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-indigo-500 cursor-pointer"
            >
              <option value="NONE">No Adjustment (Swipes Only)</option>
              <option value="EMI">+ EMI Installment</option>
              <option value="INTEREST_FEE">+ Interest / Bank Fee / GST</option>
              <option value="CASHBACK_CREDIT">- Cashback / Waiver Credit</option>
            </select>

            {adjustmentType !== 'NONE' && (
              <input
                type="number"
                min="1"
                required
                value={adjustmentValue}
                onChange={(e) => setAdjustmentValue(e.target.value)}
                placeholder="Adjustment ₹"
                className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3 py-2 text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
              />
            )}
          </div>

          {(adjustmentType === 'EMI' || adjustmentType === 'INTEREST_FEE') && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
              <input
                type="text"
                value={adjustmentDescription}
                onChange={(e) => setAdjustmentDescription(e.target.value)}
                placeholder={
                  adjustmentType === 'EMI' ? 'Description (e.g. Phone EMI)' : 'Description (e.g. Annual Fee)'
                }
                className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3 py-2 text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
              />

              <select
                value={adjustmentCategoryName}
                onChange={(e) => setAdjustmentCategoryName(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-indigo-500 cursor-pointer"
              >
                <option value="">
                  {adjustmentType === 'EMI' ? 'Default: EMI' : 'Default: Card Fees & Interest'}
                </option>
                {categories.map((c) => (
                  <option key={c.id} value={c.name}>
                    {c.name}
                  </option>
                ))}
                <option value="__NEW__">+ Create Category...</option>
              </select>

              {adjustmentCategoryName === '__NEW__' && (
                <input
                  type="text"
                  required
                  value={customCategory}
                  onChange={(e) => setCustomCategory(e.target.value)}
                  placeholder="New category name"
                  className="sm:col-span-2 w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3 py-2 text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                />
              )}
            </div>
          )}

          {adjustmentType !== 'NONE' && numericAdj !== 0 && (
            <div className="flex items-start gap-2 text-[11px] text-indigo-300 bg-indigo-500/10 border border-indigo-500/20 rounded-lg p-2">
              <Info size={13} className="mt-0.5 flex-shrink-0" />
              <span>
                {numericAdj > 0
                  ? `₹${numericAdj.toLocaleString('en-IN')} will be logged as a credit card charge on ${paymentDate} so your EMI/fee spending & card ledger stay exact.`
                  : `₹${Math.abs(numericAdj).toLocaleString('en-IN')} cashback/waiver will clear card dues without inflating your bank cash outflow.`}
              </span>
            </div>
          )}
        </div>

        {/* Step 3 & 4: Total Statement Bill & Payment Amount */}
        <div className="p-3.5 rounded-xl bg-indigo-500/10 border border-indigo-500/25 flex items-center justify-between">
          <span className="text-slate-200 font-semibold">Total Statement Bill</span>
          <span className="text-base font-extrabold text-indigo-300 font-mono">
            ₹{totalStatementBill.toLocaleString('en-IN')}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-slate-400 font-medium mb-1.5">Amount You Paid (₹) *</label>
            <input
              type="number"
              required
              min="0"
              value={amountPaid}
              onChange={(e) => {
                setAmountManuallyEdited(true);
                setAmountPaid(e.target.value);
              }}
              className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3.5 py-2.5 text-white font-mono focus:outline-none focus:border-indigo-500"
            />
            {parseInt(amountPaid || '0', 10) < totalStatementBill && (
              <span className="text-[10px] text-amber-300 mt-1 block">
                Partial pay: ₹{(totalStatementBill - (parseInt(amountPaid || '0', 10) || 0)).toLocaleString('en-IN')} rolls forward.
              </span>
            )}
          </div>

          <div>
            <label className="block text-slate-400 font-medium mb-1.5">Payment Date *</label>
            <input
              type="date"
              required
              value={paymentDate}
              onChange={(e) => setPaymentDate(e.target.value)}
              className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3.5 py-2.5 text-white focus:outline-none focus:border-indigo-500"
            />
          </div>
        </div>

        <div>
          <label className="block text-slate-400 font-medium mb-1.5">Note (Optional)</label>
          <input
            type="text"
            maxLength={255}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="e.g., Paid via HDFC NetBanking / UPI"
            className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3.5 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
          />
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-800">
          <Button type="button" variant="ghost" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" loading={loading}>
            Confirm Bill Payment
          </Button>
        </div>
      </form>
    </Modal>
  );
};
