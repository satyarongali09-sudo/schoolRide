'use client';

import React from 'react';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body className="p-8 text-center">
        <h2 className="text-xl font-bold text-rose-600">Global Error</h2>
        <p className="text-xs text-slate-500 mt-2">{error.message}</p>
        <button
          onClick={() => reset()}
          className="mt-4 px-3 py-1.5 bg-amber-500 text-slate-950 font-bold text-xs rounded-lg"
        >
          Try again
        </button>
      </body>
    </html>
  );
}
