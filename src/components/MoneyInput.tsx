import React from 'react';
import { formatMoneyString } from '../utils/ledger';

interface MoneyInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'> {
  value: string;
  onValueChange: (formatted: string) => void;
}

export function MoneyInput({ value, onValueChange, className = '', ...rest }: MoneyInputProps) {
  return (
    <input
      type="text"
      inputMode="decimal"
      autoComplete="off"
      value={value}
      onChange={(e) => onValueChange(formatMoneyString(e.target.value))}
      className={`w-full min-h-[40px] rounded-xl border border-[#e2e8f0] bg-white px-3 py-2 text-sm text-[#0f172a] font-mono-num focus:border-[#2563eb] focus:outline-none ${className}`}
      {...rest}
    />
  );
}
