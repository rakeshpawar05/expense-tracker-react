import React from 'react';
import { GlassCard } from './GlassCard';
import { Button } from './Button';
import { AlertCircle, RotateCcw } from 'lucide-react';

export const QueryErrorCard = ({
  title = 'Failed to load data',
  message = 'Could not reach the server. Please check your connection and try again.',
  onRetry = null,
}) => {
  return (
    <GlassCard className="p-8 text-center border-rose-500/30 bg-rose-950/10">
      <div className="w-11 h-11 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-rose-400 flex items-center justify-center mx-auto mb-3">
        <AlertCircle size={22} />
      </div>
      <h3 className="text-sm font-bold text-white mb-1">{title}</h3>
      <p className="text-xs text-slate-400 max-w-md mx-auto mb-4">{message}</p>
      {onRetry && (
        <Button onClick={onRetry} variant="secondary" size="sm">
          <RotateCcw size={13} />
          <span>Try Again</span>
        </Button>
      )}
    </GlassCard>
  );
};

export const InlineErrorBanner = ({ message, onDismiss = null }) => {
  if (!message) return null;
  return (
    <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-start justify-between gap-2.5 text-xs text-rose-300">
      <div className="flex items-start gap-2">
        <AlertCircle size={15} className="text-rose-400 flex-shrink-0 mt-0.5" />
        <span>{message}</span>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="text-rose-300/80 hover:text-rose-200 text-xs font-semibold flex-shrink-0"
        >
          Dismiss
        </button>
      )}
    </div>
  );
};
