import type { Metadata } from 'next';
import React from 'react';
import { Plus_Jakarta_Sans, Space_Grotesk, JetBrains_Mono } from 'next/font/google';
import './globals.css';
import { BRAND } from '@/lib/brand.config';
import { buildSchoolRideCssVariables, SCHOOLRIDE_COLORS } from '@schoolride/types';
import { SchoolRideThemeSync } from '@/components/theme/SchoolRideThemeSync';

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
  manifest: '/manifest.webmanifest',
  keywords: [
    'SchoolRide',
    'School Transportation Management',
    'College Fleet Management',
    'Bus Tracking System',
    'Student Commute Safety',
    'DPDP Act 2023 Child Safety',
    'SchoolRide Control Centre',
  ],
  authors: [{ name: BRAND.legalEntity }],
  openGraph: {
    title: `${BRAND.name} — ${BRAND.tagline}`,
    description: BRAND.headline,
    type: 'website',
    images: ['/brand/schoolride-icon.png'],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const themeVars = buildSchoolRideCssVariables() as React.CSSProperties;

  return (
    <html
      lang="en"
      style={themeVars}
      className={`scroll-smooth ${sansFont.variable} ${displayFont.variable} ${monoFont.variable}`}
    >
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="theme-color" content={SCHOOLRIDE_COLORS.primary} />
        <link rel="icon" href="/brand/schoolride-icon.png" />
        <link rel="manifest" href="/manifest.webmanifest" />
      </head>
      <body className="min-h-screen bg-[var(--sr-bg)] font-sans antialiased text-[var(--sr-text-primary)] selection:bg-[var(--sr-primary-soft)] selection:text-[var(--sr-primary-ink)]">
        <SchoolRideThemeSync />
        {children}
      </body>
    </html>
  );
}
