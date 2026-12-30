'use client';

import React from 'react';
import Image from 'next/image';

interface SchoolRideLogoProps {
  variant?: 'full' | 'mark' | 'horizontal' | 'image-full';
  size?: 'sm' | 'md' | 'lg' | 'xl';
  theme?: 'light' | 'dark';
  className?: string;
  showTagline?: boolean;
  animated?: boolean;
}

export function SchoolRideLogo({
  variant = 'horizontal',
  size = 'md',
  theme = 'light',
  className = '',
  showTagline = false,
  animated = true,
}: SchoolRideLogoProps) {
  const iconDimensions = {
    sm: 30,
    md: 36,
    lg: 46,
    xl: 60,
  }[size];

  const isLight = theme === 'light';

  if (variant === 'image-full') {
    return (
      <div className={`relative inline-flex flex-col items-center select-none ${className}`}>
        <div
          className={`relative overflow-hidden rounded-2xl p-2 border ${
            isLight
              ? 'bg-[var(--sr-surface)] border-[var(--sr-border)] shadow-md'
              : 'bg-white/10 backdrop-blur-xl shadow-2xl border-white/20'
          }`}
        >
          <Image
            src="/brand/schoolride-icon.png"
            alt="SCHOOLRIDE — Every Route. Every Fleet. Every Child. Safely Home."
            width={size === 'xl' ? 140 : size === 'lg' ? 110 : 84}
            height={size === 'xl' ? 140 : size === 'lg' ? 110 : 84}
            className="object-contain rounded-xl"
            priority
          />
        </div>
      </div>
    );
  }

  const MarkIcon = (
    <div
      style={{
        width: iconDimensions,
        height: iconDimensions,
        backgroundColor: 'var(--sr-surface)',
        borderColor: 'var(--sr-border)',
      }}
      className={`shrink-0 rounded-xl border flex items-center justify-center shadow-xs overflow-hidden ${
        animated ? 'group-hover:scale-105 transition-transform duration-200' : ''
      }`}
    >
      <Image
        src="/brand/schoolride-icon.png"
        alt="SchoolRide"
        width={iconDimensions}
        height={iconDimensions}
        className="w-full h-full object-cover"
        priority
      />
    </div>
  );

  if (variant === 'mark') {
    return <div className={`inline-flex items-center justify-center ${className}`}>{MarkIcon}</div>;
  }

  return (
    <div className={`inline-flex flex-col group select-none ${className}`}>
      <div className="flex items-center gap-2.5">
        {MarkIcon}

        <div className="flex flex-col justify-center">
          <span
            style={{
              fontFamily: 'var(--sr-font-display), var(--font-display), system-ui, sans-serif',
              color: isLight ? 'var(--sr-text-primary)' : '#FFFFFF',
            }}
            className={`font-black tracking-[0.12em] uppercase transition-colors duration-200 ${
              size === 'sm'
                ? 'text-base'
                : size === 'md'
                ? 'text-xl'
                : size === 'lg'
                ? 'text-2xl'
                : 'text-3xl'
            }`}
          >
            SCHOOLRIDE
          </span>
          {variant === 'horizontal' && (
            <span
              style={{
                fontFamily: 'var(--sr-font-mono), var(--font-mono), monospace',
                color: isLight ? 'var(--sr-text-secondary)' : '#CBD5E1',
              }}
              className="text-[8px] font-semibold tracking-[0.2em] uppercase -mt-0.5"
            >
              SCHOOL SAFETY &amp; MOBILITY
            </span>
          )}
        </div>
      </div>

      {(showTagline || variant === 'full') && (
        <div
          className={`mt-2.5 flex items-center gap-2 w-full pt-1.5 border-t ${
            isLight ? 'border-[var(--sr-border)]' : 'border-white/10'
          }`}
        >
          <span
            style={{ color: isLight ? 'var(--sr-text-secondary)' : '#E2E8F0' }}
            className="text-[9px] font-semibold tracking-[0.18em] uppercase whitespace-nowrap"
          >
            EVERY ROUTE. EVERY FLEET. EVERY CHILD. SAFELY HOME.
          </span>
        </div>
      )}
    </div>
  );
}
