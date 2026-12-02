import React, { useState } from 'react';
import { Database, AlertTriangle, ChevronDown, ChevronUp, RefreshCw } from 'lucide-react';

export default function DbStatusBanner({ health, onRetry }) {
  const [expanded, setExpanded] = useState(false);

  if (!health || health.database?.connected) return null;

  return (
    <div className="mb-6 rounded-2xl border border-amber-200 bg-amber-50/90 p-4 text-amber-950 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div>
            <p className="text-sm font-semibold">Oracle Database Connection Required</p>
            <p className="text-xs text-amber-800 mt-0.5">
              {health.database?.error || 'Could not reach Oracle Database via oracledb.'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setExpanded((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-medium text-amber-900 hover:bg-amber-100/60 transition-colors"
          >
            <Database className="w-3.5 h-3.5" />
            Setup Guide
            {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
          <button
            onClick={onRetry}
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-amber-800 transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Retry
          </button>
        </div>
      </div>

      {expanded && (
        <div className="mt-4 pt-4 border-t border-amber-200/80 text-xs space-y-2 text-amber-900">
          <p className="font-semibold">Quick Oracle 21c XE Setup Steps:</p>
          <ol className="list-decimal list-inside space-y-1">
            <li>
              Copy <code className="px-1.5 py-0.5 rounded bg-amber-100 font-mono">backend/.env.example</code> to{' '}
              <code className="px-1.5 py-0.5 rounded bg-amber-100 font-mono">backend/.env</code> and set{' '}
              <code className="px-1.5 py-0.5 rounded bg-amber-100 font-mono">ORACLE_USER</code>,{' '}
              <code className="px-1.5 py-0.5 rounded bg-amber-100 font-mono">ORACLE_PASSWORD</code>, and{' '}
              <code className="px-1.5 py-0.5 rounded bg-amber-100 font-mono">ORACLE_CONNECTION_STRING</code> (e.g.{' '}
              <code className="px-1.5 py-0.5 rounded bg-amber-100 font-mono">localhost:1521/XEPDB1</code>).
            </li>
            <li>
              Initialize tables and seed sample data by running{' '}
              <code className="px-1.5 py-0.5 rounded bg-amber-100 font-mono">npm run init-db</code> in the project root or{' '}
              <code className="px-1.5 py-0.5 rounded bg-amber-100 font-mono">backend/</code>.
            </li>
            <li>Click <strong>Retry</strong> above to verify the live <code className="font-mono">oracledb</code> pool.</li>
          </ol>
        </div>
      )}
    </div>
  );
}
