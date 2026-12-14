import React, { useState, useMemo } from 'react';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { InlineErrorBanner } from '../common/QueryErrorCard';
import { createExpensesBulkApi } from '../../api/expenseApi';
import { getCreditCardsOverviewApi } from '../../api/creditCardApi';
import { useAuth } from '../../context/AuthContext';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { invalidateFinancialQueries, getApiErrorMessage } from '../../utils/queryInvalidation';
import {
  parseCsvText,
  parseCsvDate,
  parseCsvAmount,
  guessCategoryFromDescription,
} from '../../utils/csvUtils';
import { Upload, FileSpreadsheet, CheckCircle2 } from 'lucide-react';

export const ImportExpensesCsvModal = ({ isOpen, onClose }) => {
  const { userDetails, fetchMonths } = useAuth();
  const queryClient = useQueryClient();

  const [step, setStep] = useState('upload'); // 'upload' | 'preview'
  const [fileName, setFileName] = useState('');
  const [headers, setHeaders] = useState([]);
  const [rawRows, setRawRows] = useState([]);

  const [dateCol, setDateCol] = useState('0');
  const [descCol, setDescCol] = useState('1');
  const [amountCol, setAmountCol] = useState('2');
  const [typeCol, setTypeCol] = useState('');
  const [dateFormat, setDateFormat] = useState('AUTO');
  const [paymentMode, setPaymentMode] = useState('BANK');
  const [creditCardId, setCreditCardId] = useState('');

  const [previewRows, setPreviewRows] = useState([]);
  const [importing, setImporting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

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

  const resetModal = () => {
    setStep('upload');
    setFileName('');
    setHeaders([]);
    setRawRows([]);
    setPreviewRows([]);
    setErrorMsg('');
    setSuccessMsg('');
  };

  const handleClose = () => {
    resetModal();
    onClose();
  };

  const autoDetectColumn = (hdrs, patterns, fallbackIdx) => {
    const idx = hdrs.findIndex((h) => patterns.some((p) => p.test(h.toLowerCase())));
    return idx >= 0 ? String(idx) : String(Math.min(fallbackIdx, Math.max(0, hdrs.length - 1)));
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg('');
    setSuccessMsg('');
    setFileName(file.name);

    const reader = new FileReader();
    reader.onload = () => {
      const { headers: parsedHeaders, rows } = parseCsvText(String(reader.result || ''));
      if (parsedHeaders.length < 3 || rows.length === 0) {
        setErrorMsg('CSV must have at least 3 columns (Date, Description, Amount) and 1 data row.');
        return;
      }
      setHeaders(parsedHeaders);
      setRawRows(rows);
      setDateCol(autoDetectColumn(parsedHeaders, [/date/, /txn/, /time/], 0));
      setDescCol(autoDetectColumn(parsedHeaders, [/desc/, /narration/, /particular/, /merchant/, /remark/], 1));
      setAmountCol(autoDetectColumn(parsedHeaders, [/debit/, /withdraw/, /amount/, /spent/, /value/], 2));
      const detectedType = parsedHeaders.findIndex((h) => /type|dr\/cr|cr\/dr|drcr/.test(h.toLowerCase()));
      setTypeCol(detectedType >= 0 ? String(detectedType) : '');
    };
    reader.readAsText(file);
  };

  const buildPreview = () => {
    setErrorMsg('');
    const dIdx = parseInt(dateCol, 10);
    const descIdx = parseInt(descCol, 10);
    const amtIdx = parseInt(amountCol, 10);
    const tIdx = typeCol !== '' ? parseInt(typeCol, 10) : -1;

    if (paymentMode === 'CREDIT_CARD' && !creditCardId) {
      setErrorMsg('Select a credit card or switch payment source to Bank / UPI.');
      return;
    }

    const mapped = [];
    rawRows.forEach((row, idx) => {
      if (tIdx >= 0) {
        const flag = (row[tIdx] || '').toLowerCase();
        if (/credit|cr\b|deposit/.test(flag)) return; // Skip incoming credit rows
      }
      const parsedDate = parseCsvDate(row[dIdx], dateFormat);
      const description = (row[descIdx] || '').trim();
      const rawAmt = parseCsvAmount(row[amtIdx]);
      if (!parsedDate || !description || !rawAmt || rawAmt <= 0) return;

      mapped.push({
        rowId: idx,
        selected: true,
        date: parsedDate,
        description: description.slice(0, 120),
        amount: Math.abs(rawAmt),
        categoryName: guessCategoryFromDescription(description),
      });
    });

    if (mapped.length === 0) {
      setErrorMsg('No valid debit/expense rows detected with the selected column mapping.');
      return;
    }

    setPreviewRows(mapped.slice(0, 500));
    setStep('preview');
  };

  const selectedCount = useMemo(
    () => previewRows.filter((r) => r.selected).length,
    [previewRows]
  );

  const handleImport = async () => {
    const selected = previewRows.filter((r) => r.selected);
    if (selected.length === 0) return;

    setErrorMsg('');
    setImporting(true);
    try {
      const payloads = selected.map((r) => ({
        description: r.description,
        amount: r.amount,
        date: r.date,
        yearMonth: r.date.slice(0, 7),
        categoryName: r.categoryName || 'General',
        userId: userDetails.userId,
        paymentMode,
        creditCardId: paymentMode === 'CREDIT_CARD' && creditCardId ? Number(creditCardId) : null,
      }));

      const res = await createExpensesBulkApi(payloads);
      invalidateFinancialQueries(queryClient);
      await fetchMonths(userDetails.userId);
      setSuccessMsg(`Imported ${res.data?.importedCount ?? selected.length} transactions cleanly!`);
      setTimeout(() => {
        handleClose();
      }, 1500);
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Bulk CSV import failed. Check values and try again.'));
    } finally {
      setImporting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="Import Bank / Credit Card CSV"
      maxWidth="max-w-3xl"
    >
      <div className="space-y-4 text-xs">
        <InlineErrorBanner message={errorMsg} onDismiss={() => setErrorMsg('')} />

        {successMsg && (
          <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center gap-2 text-emerald-300">
            <CheckCircle2 size={16} className="text-emerald-400 flex-shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {step === 'upload' ? (
          <div className="space-y-4">
            <label className="flex flex-col items-center justify-center p-6 border-2 border-dashed border-slate-700 hover:border-indigo-500/60 rounded-2xl bg-slate-900/50 cursor-pointer transition">
              <Upload size={24} className="text-indigo-400 mb-2" />
              <span className="text-white font-semibold">
                {fileName ? fileName : 'Choose a .csv statement file'}
              </span>
              <span className="text-[11px] text-slate-400 mt-1">
                Supports HDFC, ICICI, SBI, Axis, UPI exports, and custom CSVs (max 500 rows/import)
              </span>
              <input type="file" accept=".csv,text/csv" onChange={handleFileChange} className="hidden" />
            </label>

            {headers.length > 0 && (
              <div className="p-4 rounded-xl bg-slate-900/70 border border-slate-800 space-y-3">
                <div className="flex items-center gap-2 text-indigo-300 font-semibold">
                  <FileSpreadsheet size={15} />
                  <span>Map CSV Columns ({rawRows.length} rows found)</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-slate-400 mb-1">Date Column</label>
                    <select
                      value={dateCol}
                      onChange={(e) => setDateCol(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3 py-2 text-white"
                    >
                      {headers.map((h, i) => (
                        <option key={i} value={String(i)}>
                          {h || `Column ${i + 1}`}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-slate-400 mb-1">Description Column</label>
                    <select
                      value={descCol}
                      onChange={(e) => setDescCol(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3 py-2 text-white"
                    >
                      {headers.map((h, i) => (
                        <option key={i} value={String(i)}>
                          {h || `Column ${i + 1}`}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-slate-400 mb-1">Debit / Amount Column</label>
                    <select
                      value={amountCol}
                      onChange={(e) => setAmountCol(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3 py-2 text-white"
                    >
                      {headers.map((h, i) => (
                        <option key={i} value={String(i)}>
                          {h || `Column ${i + 1}`}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-slate-400 mb-1">Dr/Cr Type (Optional)</label>
                    <select
                      value={typeCol}
                      onChange={(e) => setTypeCol(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3 py-2 text-white"
                    >
                      <option value="">-- Ignore --</option>
                      {headers.map((h, i) => (
                        <option key={i} value={String(i)}>
                          {h || `Column ${i + 1}`}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                  <div>
                    <label className="block text-slate-400 mb-1">Date Format</label>
                    <select
                      value={dateFormat}
                      onChange={(e) => setDateFormat(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3 py-2 text-white"
                    >
                      <option value="AUTO">Auto (DD/MM or YYYY-MM)</option>
                      <option value="DD/MM/YYYY">DD/MM/YYYY</option>
                      <option value="MM/DD/YYYY">MM/DD/YYYY</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-slate-400 mb-1">Payment Source</label>
                    <select
                      value={paymentMode}
                      onChange={(e) => setPaymentMode(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3 py-2 text-white"
                    >
                      <option value="BANK">Bank / UPI / Cash</option>
                      <option value="CREDIT_CARD">Credit Card</option>
                    </select>
                  </div>

                  {paymentMode === 'CREDIT_CARD' && (
                    <div>
                      <label className="block text-slate-400 mb-1">Credit Card</label>
                      <select
                        value={creditCardId}
                        onChange={(e) => setCreditCardId(e.target.value)}
                        className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3 py-2 text-white"
                      >
                        <option value="">-- Pick Card --</option>
                        {creditCards.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-800">
              <Button type="button" variant="ghost" onClick={handleClose}>
                Cancel
              </Button>
              <Button type="button" disabled={headers.length === 0} onClick={buildPreview}>
                Preview Transactions
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex items-center justify-between text-slate-300">
              <span>
                Showing {previewRows.length} parsed transactions ({selectedCount} selected)
              </span>
              <button
                type="button"
                onClick={() => {
                  const allSelected = selectedCount === previewRows.length;
                  setPreviewRows((prev) => prev.map((r) => ({ ...r, selected: !allSelected })));
                }}
                className="text-indigo-400 hover:text-indigo-300 font-semibold"
              >
                {selectedCount === previewRows.length ? 'Deselect All' : 'Select All'}
              </button>
            </div>

            <div className="max-h-72 overflow-y-auto rounded-xl border border-slate-800">
              <table className="w-full text-left text-[11px]">
                <thead className="bg-slate-900 sticky top-0 text-slate-400 border-b border-slate-800">
                  <tr>
                    <th className="p-2.5 w-8"></th>
                    <th className="p-2.5">Date</th>
                    <th className="p-2.5">Description</th>
                    <th className="p-2.5">Category</th>
                    <th className="p-2.5 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {previewRows.map((row) => (
                    <tr key={row.rowId} className="hover:bg-slate-900/40">
                      <td className="p-2.5">
                        <input
                          type="checkbox"
                          checked={row.selected}
                          onChange={(e) =>
                            setPreviewRows((prev) =>
                              prev.map((r) =>
                                r.rowId === row.rowId ? { ...r, selected: e.target.checked } : r
                              )
                            )
                          }
                          className="rounded border-slate-600 bg-slate-800 text-indigo-500"
                        />
                      </td>
                      <td className="p-2.5 font-mono text-slate-300 whitespace-nowrap">{row.date}</td>
                      <td className="p-2.5 text-white max-w-[220px] truncate">{row.description}</td>
                      <td className="p-2.5">
                        <input
                          type="text"
                          value={row.categoryName}
                          onChange={(e) =>
                            setPreviewRows((prev) =>
                              prev.map((r) =>
                                r.rowId === row.rowId ? { ...r, categoryName: e.target.value } : r
                              )
                            )
                          }
                          className="w-28 bg-slate-900 border border-slate-700/80 rounded-lg px-2 py-1 text-white"
                        />
                      </td>
                      <td className="p-2.5 text-right font-mono font-bold text-rose-400">
                        ₹{row.amount.toLocaleString('en-IN')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-800">
              <Button type="button" variant="secondary" onClick={() => setStep('upload')} disabled={importing}>
                Back to Mapping
              </Button>
              <Button
                type="button"
                variant="primary"
                loading={importing}
                disabled={selectedCount === 0}
                onClick={handleImport}
              >
                Import {selectedCount} Transaction{selectedCount !== 1 ? 's' : ''}
              </Button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
};
