import {RefreshCw, Wifi, WifiOff} from 'lucide-react';
import React from 'react';
import type {TabId} from '../types/market';
import {BrandLogo} from './BrandLogo';

interface TopBarProps {
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  onRefresh: () => void;
  isRefreshing: boolean;
  isOnline?: boolean;
}

const NAV_ITEMS: Array<{id: TabId; label: string}> = [
  {id: 'dashboard', label: 'الرئيسية'},
  {id: 'gold', label: 'الذهب'},
  {id: 'currencies', label: 'العملات'},
  {id: 'history', label: 'السجل'},
  {id: 'settings', label: 'الإعدادات'},
];

export const TopBar: React.FC<TopBarProps> = ({
  activeTab,
  onSelectTab,
  onRefresh,
  isRefreshing,
  isOnline = true,
}) => {
  return (
    <header className="sticky top-0 z-30 border-b border-neutral-200/80 bg-white/90 pt-safe px-safe backdrop-blur-md dark:border-neutral-800/80 dark:bg-[#0B0F0E]/90">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 px-4 sm:h-16 sm:gap-6 sm:px-6">
        <button
          type="button"
          onClick={() => onSelectTab('dashboard')}
          className="flex min-h-[44px] min-w-0 items-center gap-2.5 text-right focus-visible:outline-2 focus-visible:outline-[#C59B27]"
        >
          <BrandLogo size={34} />
          <span className="truncate font-display text-sm font-bold tracking-tight text-[#093326] dark:text-[#F4E3A1] sm:text-base">
            أسعار الذهب والعملات السعودية
          </span>
        </button>

        <nav className="hidden items-center gap-6 md:flex" aria-label="التنقل الرئيسي">
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`relative py-2 text-sm font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  isActive
                    ? 'text-[#093326] dark:text-[#E5C158]'
                    : 'text-neutral-600 hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-white'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    className="absolute inset-x-0 -bottom-[17px] h-0.5 bg-[#C59B27]"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-2.5 shrink-0">
          <span
            title={isOnline ? 'متصل بالإنترنت' : 'غير متصل بالإنترنت'}
            aria-label={isOnline ? 'متصل بالإنترنت' : 'غير متصل بالإنترنت'}
            className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
              isOnline
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-amber-700 dark:text-amber-400'
            }`}
          >
            {isOnline ? <Wifi className="h-4 w-4 shrink-0" /> : <WifiOff className="h-4 w-4 shrink-0" />}
            <span className="hidden sm:inline">{isOnline ? 'متصل' : 'غير متصل'}</span>
          </span>

          <button
            type="button"
            onClick={onRefresh}
            disabled={isRefreshing}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[#093326] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#0E4A38] disabled:opacity-60 sm:px-4 sm:text-sm dark:bg-[#C59B27] dark:text-[#0B0F0E] dark:hover:bg-[#D4AF37]"
          >
            <RefreshCw className={`h-4 w-4 shrink-0 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span className="whitespace-nowrap">تحديث الأسعار</span>
          </button>
        </div>
      </div>
    </header>
  );
};
