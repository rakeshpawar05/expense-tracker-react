import React from 'react';
import { usePing } from '../../context/PingContext';
import { Loader2, Server } from 'lucide-react';

export const BackendWakeBanner = ({ compact = false }) => {
  const { isBackendActive, isWaking } = usePing();

  if (isBackendActive || !isWaking) {
    return null;
  }

  return (
    <div
      className={
        compact
          ? 'mb-4 p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center gap-2.5 text-xs text-amber-200 animate-in fade-in'
          : 'mb-5 px-4 py-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-between gap-3 text-xs text-amber-200 animate-in fade-in'
      }
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <Loader2 size={15} className="text-amber-400 animate-spin flex-shrink-0" />
        <span className="truncate sm:whitespace-normal">
          Waking up backend server on Render (cold starts typically take 20–40 seconds)...
        </span>
      </div>
      {!compact && <Server size={15} className="text-amber-400/70 flex-shrink-0 hidden sm:block" />}
    </div>
  );
};
