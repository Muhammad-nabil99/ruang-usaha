import React from 'react';

interface BrandIconProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<BrandIconProps['size']>, string> = {
  sm: 'h-7 w-7 rounded-lg p-0.5',
  md: 'h-10 w-10 rounded-xl p-1',
  lg: 'h-12 w-12 rounded-xl p-1.5',
};

export function BrandIcon({ size = 'md', className = '' }: BrandIconProps) {
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden bg-white border border-[#2563eb]/15 shadow-xs ${SIZE_CLASSES[size]} ${className}`}
    >
      <img
        src="/pwa-192x192.png"
        alt="Ikon Kura Flow-In"
        className="h-full w-full object-contain select-none pointer-events-none"
      />
    </span>
  );
}
