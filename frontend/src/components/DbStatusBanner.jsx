import React from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';

export default function DbStatusBanner({ health, onRetry }) {
  if (!health || health.database?.connected) return null;

  return (
    <div className="mb-6 rounded-2xl border border-amber-200 bg-amber-50/90 p-4 shadow-sm">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="text-sm">
            <p className="font-semibold text-amber-900">
              PostgreSQL Database Connection Unavailable
            </p>
            <p className="text-amber-800/90 text-xs mt-1">
              {health.database?.error ||
                'Backend could not connect to PostgreSQL. Verify DATABASE_URL and try again.'}
            </p>
          </div>
        </div>
        <button
          onClick={onRetry}
          className="inline-flex items-center gap-1.5 self-start sm:self-center rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-700 transition-colors shrink-0"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Retry Connection
        </button>
      </div>
    </div>
  );
}
