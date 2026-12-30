import React from 'react';
import { Sidebar } from '@/components/layout/Sidebar';
import { TopReleaseBar } from '@/components/layout/TopReleaseBar';

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col h-screen bg-[var(--sr-bg)] overflow-hidden">
      <TopReleaseBar variant="portal" />
      <div className="flex-1 flex min-h-0 overflow-hidden">
        <Sidebar />
        <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
          <main className="flex-1 overflow-y-auto">{children}</main>
        </div>
      </div>
    </div>
  );
}
