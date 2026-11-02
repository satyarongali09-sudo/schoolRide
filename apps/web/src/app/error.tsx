'use client';

import React from 'react';

export default function ErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="p-8 text-center">
      <h2 className="text-xl font-bold text-rose-600">500 — Application Error</h2>
      <p className="text-xs text-slate-500 mt-2">{error.message || 'An unexpected error occurred.'}</p>
      <button
        onClick={() => reset()}
        className="mt-4 px-3 py-1.5 bg-amber-500 text-slate-950 font-bold text-xs rounded-lg"
      >
        Try again
      </button>
    </div>
  );
}
