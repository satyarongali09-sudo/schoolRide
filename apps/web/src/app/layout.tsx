import type { Metadata } from 'next';
import React from 'react';
import { Plus_Jakarta_Sans, Space_Grotesk, JetBrains_Mono } from 'next/font/google';
import './globals.css';
import { BRAND } from '@/lib/brand.config';

const sansFont = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-sans',
  display: 'swap',
});

const displayFont = Space_Grotesk({
  subsets: ['latin'],
  variable: '--font-display',
  display: 'swap',
});

const monoFont = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'),
  title: `${BRAND.name} — ${BRAND.tagline}`,
  description: BRAND.headline,
  keywords: [
    'School Transportation Management',
    'College Fleet Management',
    'Bus Tracking System',
    'Student Commute Safety',
    'DPDP Act 2023 Child Safety',
    'Transport Operations Control Centre',
    'Fleet Telematics India'
  ],
  authors: [{ name: BRAND.legalEntity }],
  openGraph: {
    title: `${BRAND.name} — ${BRAND.tagline}`,
    description: BRAND.headline,
    type: 'website',
    images: ['/brand/transora-logo.jpg'],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`dark scroll-smooth ${sansFont.variable} ${displayFont.variable} ${monoFont.variable}`}>
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1" />
        <link rel="icon" href="/brand/transora-logo.jpg" />
      </head>
      <body className="min-h-screen bg-[#070A13] font-sans antialiased text-slate-100 selection:bg-amber-400 selection:text-slate-950">
        {children}
      </body>
    </html>
  );
}
