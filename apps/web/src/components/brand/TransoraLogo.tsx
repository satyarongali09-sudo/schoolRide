'use client';

import React from 'react';
import Image from 'next/image';

interface TransoraLogoProps {
  variant?: 'full' | 'mark' | 'horizontal' | 'image-full';
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
  showTagline?: boolean;
  animated?: boolean;
}

export function TransoraLogo({
  variant = 'horizontal',
  size = 'md',
  className = '',
  showTagline = false,
  animated = true,
}: TransoraLogoProps) {
  // Dimensions map
  const markDimensions = {
    sm: { w: 26, h: 20 },
    md: { w: 34, h: 26 },
    lg: { w: 48, h: 36 },
    xl: { w: 68, h: 52 },
  }[size];

  // If user requested image-full, render the official high-res uploaded logo
  if (variant === 'image-full') {
    return (
      <div className={`relative inline-flex flex-col items-center select-none ${className}`}>
        <div className="relative overflow-hidden rounded-2xl bg-white/10 backdrop-blur-xl p-3 shadow-2xl border border-white/20">
          <Image
            src="/brand/transora-logo.jpg"
            alt="TRANSORA - Every Route. Every Fleet. Every Journey. Under Control."
            width={size === 'xl' ? 360 : size === 'lg' ? 280 : 200}
            height={size === 'xl' ? 180 : size === 'lg' ? 140 : 100}
            className="object-contain"
            priority
          />
        </div>
      </div>
    );
  }

  // Pure Vector Highway T Mark with Navix-style Electric Cyan & Crisp White
  const MarkIcon = (
    <svg
      width={markDimensions.w}
      height={markDimensions.h}
      viewBox="0 0 120 95"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 ${animated ? 'group-hover:scale-105 transition-transform duration-300' : ''}`}
    >
      <defs>
        <linearGradient id="navixCyanGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#0284C7" />
        </linearGradient>

        <linearGradient id="pureWhite" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#E2E8F0" />
        </linearGradient>
      </defs>

      {/* 3 Left Speed Streaks in Electric Cyan */}
      <path
        d="M 32 23 L 5 23 C 3 23 2 21 3 19 C 4 18 5 18 7 18 L 42 18 Z"
        fill="url(#navixCyanGrad)"
        fillOpacity="0.8"
      />
      <path
        d="M 28 31 L 0 31 C -1 31 -1 29 0 28 C 1 27 2 27 3 27 L 44 27 Z"
        fill="url(#navixCyanGrad)"
        fillOpacity="0.95"
      />
      <path
        d="M 22 40 L 8 40 C 6 40 5 38 6 36 C 7 35 8 35 10 35 L 36 35 Z"
        fill="url(#navixCyanGrad)"
        fillOpacity="0.6"
      />

      {/* Top Crossbar of T with forward italic slant */}
      <path
        d="M 42 18 L 86 18 L 82 32 L 50 32 Z"
        fill="url(#pureWhite)"
      />
      <path
        d="M 68 18 L 118 18 L 96 32 L 64 32 Z"
        fill="url(#pureWhite)"
      />

      {/* Highway Stem with Perspective Cutout */}
      <path
        d="M 44 48 L 54 30 L 66 30 L 40 92 L 28 92 Z"
        fill="url(#pureWhite)"
      />

      {/* Right curved highway border curving upward right */}
      <path
        d="M 72 32 C 82 32 94 28 104 22 C 88 38 82 58 84 92 L 68 92 C 64 68 70 48 62 38 Z"
        fill="url(#pureWhite)"
      />

      {/* Dashed Road Markings running up the central highway */}
      <g>
        <polygon points="46,88 56,88 54,76 46,76" fill="#38BDF8" />
        <polygon points="53,70 60,70 59,58 53,58" fill="#38BDF8" />
        <polygon points="60,52 65,52 64,43 60,43" fill="#38BDF8" />
        <polygon points="66,39 70,39 69,33 66,33" fill="#38BDF8" />
      </g>
    </svg>
  );

  if (variant === 'mark') {
    return <div className={`inline-flex items-center justify-center ${className}`}>{MarkIcon}</div>;
  }

  return (
    <div className={`inline-flex flex-col group select-none ${className}`}>
      <div className="flex items-center gap-2.5">
        {/* Mark */}
        {MarkIcon}

        {/* Wordmark */}
        <div className="flex flex-col justify-center">
          <span
            className={`font-black tracking-[0.16em] uppercase text-white transition-colors duration-200 group-hover:text-sky-300 ${
              size === 'sm'
                ? 'text-base'
                : size === 'md'
                ? 'text-xl'
                : size === 'lg'
                ? 'text-2xl'
                : 'text-3xl'
            }`}
            style={{
              fontFamily: 'var(--font-sans), system-ui, sans-serif',
              letterSpacing: '0.18em',
            }}
          >
            TRANSORA
          </span>
          {variant === 'horizontal' && (
            <span className="text-[8px] font-mono font-medium tracking-[0.25em] text-slate-400 uppercase -mt-0.5">
              MOBILITY INTELLIGENCE
            </span>
          )}
        </div>
      </div>

      {/* Official Tagline */}
      {(showTagline || variant === 'full') && (
        <div className="mt-2.5 flex items-center gap-2 w-full pt-1.5 border-t border-white/10">
          <div className="h-[1px] flex-1 bg-gradient-to-r from-transparent via-white/20 to-white/40" />
          <span className="text-[9px] font-semibold tracking-[0.2em] text-slate-300 uppercase whitespace-nowrap">
            EVERY ROUTE. EVERY FLEET. EVERY JOURNEY. UNDER CONTROL.
          </span>
          <div className="h-[1px] flex-1 bg-gradient-to-l from-transparent via-white/20 to-white/40" />
        </div>
      )}
    </div>
  );
}
