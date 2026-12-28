import {ArrowDown, ArrowUp, Minus} from 'lucide-react';
import React from 'react';
import type {TrendDirection} from '../types/market';
import {formatPercent, formatSignedChange} from '../utils/formatters';

interface TrendIndicatorProps {
  direction: TrendDirection;
  changeAmount: number;
  changePercent: number;
  decimals?: number;
  unit?: string;
  compact?: boolean;
}

export const TrendIndicator: React.FC<TrendIndicatorProps> = ({
  direction,
  changeAmount,
  changePercent,
  decimals = 2,
  unit = 'ر.س',
  compact = false,
}) => {
  const colorClass =
    direction === 'up'
      ? 'text-emerald-700 dark:text-emerald-400'
      : direction === 'down'
        ? 'text-rose-700 dark:text-rose-400'
        : 'text-neutral-500 dark:text-neutral-400';

  const Icon = direction === 'up' ? ArrowUp : direction === 'down' ? ArrowDown : Minus;

  return (
    <div className={`inline-flex items-center gap-1.5 font-mono-num text-xs font-semibold ${colorClass}`}>
      <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={2.5} aria-hidden="true" />
      <span dir="ltr">{formatPercent(changePercent)}</span>
      {!compact && (
        <>
          <span className="opacity-45" aria-hidden="true">
            ·
          </span>
          <span dir="ltr">
            {formatSignedChange(changeAmount, decimals)} {unit}
          </span>
        </>
      )}
    </div>
  );
};
