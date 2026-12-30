'use client';

import React, { useEffect } from 'react';
import { CheckCircle2, AlertTriangle, Info, X } from 'lucide-react';

export interface ToastState {
  type: 'success' | 'error' | 'info';
  message: string;
}

interface ToastBannerProps {
  toast: ToastState | null;
  onDismiss: () => void;
  autoHideMs?: number;
}

export function ToastBanner({ toast, onDismiss, autoHideMs = 4500 }: ToastBannerProps) {
  useEffect(() => {
    if (!toast || autoHideMs <= 0) return;
    const timer = setTimeout(onDismiss, autoHideMs);
    return () => clearTimeout(timer);
  }, [toast, autoHideMs, onDismiss]);

  if (!toast) return null;

  const styles =
    toast.type === 'success'
      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
      : toast.type === 'error'
      ? 'bg-rose-50 border-rose-200 text-rose-900'
      : 'bg-amber-50 border-amber-200 text-amber-900';

  const Icon =
    toast.type === 'success'
      ? CheckCircle2
      : toast.type === 'error'
      ? AlertTriangle
      : Info;

  const iconColor =
    toast.type === 'success'
      ? 'text-emerald-600'
      : toast.type === 'error'
      ? 'text-rose-600'
      : 'text-amber-600';

  return (
    <div
      role="status"
      className={`rounded-xl border px-4 py-3 text-xs flex items-center justify-between gap-3 shadow-sm ${styles}`}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <Icon className={`w-4 h-4 shrink-0 ${iconColor}`} />
        <span className="font-medium leading-relaxed">{toast.message}</span>
      </div>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss notification"
        className="p-1 rounded-md opacity-70 hover:opacity-100 transition-opacity shrink-0"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
