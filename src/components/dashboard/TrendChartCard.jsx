import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useQuery } from '@tanstack/react-query';
import { getDashboardTrendsApi } from '../../api/dashboardApi';
import { GlassCard } from '../common/GlassCard';
import { TrendingUp, Loader2 } from 'lucide-react';

export const TrendChartCard = () => {
  const { userDetails } = useAuth();
  const [rangeMonths, setRangeMonths] = useState(6);
  const [hoveredIdx, setHoveredIdx] = useState(null);

  const { data: trends = [], isLoading } = useQuery({
    queryKey: ['dashboardTrends', userDetails?.userId, rangeMonths],
    queryFn: async () => {
      const res = await getDashboardTrendsApi(userDetails.userId, rangeMonths);
      return Array.isArray(res.data) ? res.data : [];
    },
    enabled: Boolean(userDetails?.userId),
  });

  const maxValue = trends.reduce(
    (max, t) => Math.max(max, t.income || 0, t.expenses || 0, t.savings || 0),
    1
  );

  const activePoint = hoveredIdx !== null ? trends[hoveredIdx] : trends[trends.length - 1];

  return (
    <GlassCard className="p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-indigo-500/10 border border-indigo-500/25 text-indigo-400 flex items-center justify-center">
            <TrendingUp size={18} />
          </div>
          <div>
            <h3 className="text-sm font-bold text-white tracking-tight">
              Wealth &amp; Burn-Rate Trends
            </h3>
            <p className="text-[11px] text-slate-400">
              Income vs. net personal expenses vs. savings across billing cycles
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-center">
          {[6, 12].map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => {
                setRangeMonths(m);
                setHoveredIdx(null);
              }}
              className={`px-3 py-1 rounded-lg text-xs font-semibold border transition ${
                rangeMonths === m
                  ? 'bg-indigo-600/25 border-indigo-500 text-indigo-300'
                  : 'bg-slate-900 border-slate-800 text-slate-400 hover:border-slate-700'
              }`}
            >
              {m}M
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="h-52 flex items-center justify-center text-slate-400 text-xs gap-2">
          <Loader2 size={16} className="animate-spin text-indigo-400" />
          <span>Loading multi-month trends...</span>
        </div>
      ) : trends.length === 0 ? (
        <div className="h-40 flex items-center justify-center text-slate-500 text-xs">
          Create more monthly cycles to visualize multi-month cash flow trends.
        </div>
      ) : (
        <>
          {/* Selected / Latest Month Readout */}
          {activePoint && (
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 p-3 rounded-xl bg-slate-900/70 border border-slate-800/90 text-xs">
              <div>
                <span className="text-[10px] text-slate-400 block">Cycle</span>
                <span className="font-bold text-white">{activePoint.monthLabel}</span>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 block">Income</span>
                <span className="font-bold text-emerald-400 font-mono">
                  ₹{(activePoint.income || 0).toLocaleString('en-IN')}
                </span>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 block">Net Expenses</span>
                <span className="font-bold text-rose-400 font-mono">
                  ₹{(activePoint.expenses || 0).toLocaleString('en-IN')}
                </span>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 block">Savings</span>
                <span className="font-bold text-amber-300 font-mono">
                  ₹{(activePoint.savings || 0).toLocaleString('en-IN')}
                </span>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 block">Net Surplus</span>
                <span
                  className={`font-bold font-mono ${
                    (activePoint.netSurplus || 0) >= 0 ? 'text-indigo-300' : 'text-rose-400'
                  }`}
                >
                  ₹{(activePoint.netSurplus || 0).toLocaleString('en-IN')}
                </span>
              </div>
            </div>
          )}

          {/* Grouped Bar Columns */}
          <div className="overflow-x-auto pb-1">
            <div className="min-w-[460px] flex items-end justify-between gap-2 h-44 pt-4 px-2 border-b border-slate-800">
              {trends.map((t, idx) => {
                const incH = Math.max(3, Math.round(((t.income || 0) / maxValue) * 100));
                const expH = Math.max(3, Math.round(((t.expenses || 0) / maxValue) * 100));
                const savH = Math.max(2, Math.round(((t.savings || 0) / maxValue) * 100));
                const isActive =
                  hoveredIdx !== null ? hoveredIdx === idx : idx === trends.length - 1;

                return (
                  <button
                    key={t.yearMonth}
                    type="button"
                    onMouseEnter={() => setHoveredIdx(idx)}
                    onFocus={() => setHoveredIdx(idx)}
                    onClick={() => setHoveredIdx(idx)}
                    className={`flex-1 flex flex-col items-center gap-2 h-full justify-end rounded-t-lg px-1 transition ${
                      isActive ? 'bg-slate-800/40' : 'hover:bg-slate-900/50'
                    }`}
                  >
                    <div className="w-full flex items-end justify-center gap-1 h-32">
                      <div
                        className="w-2.5 sm:w-3 rounded-t bg-emerald-400/85 transition-all duration-300"
                        style={{ height: `${t.income > 0 ? incH : 2}%` }}
                        title={`Income: ₹${(t.income || 0).toLocaleString('en-IN')}`}
                      />
                      <div
                        className="w-2.5 sm:w-3 rounded-t bg-rose-400/90 transition-all duration-300"
                        style={{ height: `${t.expenses > 0 ? expH : 2}%` }}
                        title={`Expenses: ₹${(t.expenses || 0).toLocaleString('en-IN')}`}
                      />
                      <div
                        className="w-2.5 sm:w-3 rounded-t bg-amber-400/85 transition-all duration-300"
                        style={{ height: `${t.savings > 0 ? savH : 2}%` }}
                        title={`Savings: ₹${(t.savings || 0).toLocaleString('en-IN')}`}
                      />
                    </div>
                    <span className="text-[10px] font-mono text-slate-400 whitespace-nowrap pb-1">
                      {t.monthLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Legend */}
          <div className="flex flex-wrap items-center justify-center gap-5 text-[11px] text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-emerald-400" /> Income
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-rose-400" /> Net Expenses
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-amber-400" /> Savings
            </span>
          </div>
        </>
      )}
    </GlassCard>
  );
};
