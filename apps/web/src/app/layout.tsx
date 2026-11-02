import type { Metadata } from 'next';
import React from 'react';

export const metadata: Metadata = {
  title: 'SchoolRide — Transport Operations Control Centre',
  description: 'Enterprise School Transportation Management and Intelligence Platform',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body style={{ margin: 0, fontFamily: 'system-ui, -apple-system, sans-serif' }}>
        {children}
      </body>
    </html>
  );
}
