import {Coins, History, Home, Repeat, Settings} from 'lucide-react';
import React from 'react';
import type {TabId} from '../types/market';

interface BottomNavProps {
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
}

const TABS: Array<{id: TabId; label: string; icon: React.ComponentType<{className?: string}>}> = [
  {id: 'dashboard', label: 'الرئيسية', icon: Home},
  {id: 'gold', label: 'الذهب', icon: Coins},
  {id: 'currencies', label: 'العملات', icon: Repeat},
  {id: 'history', label: 'السجل', icon: History},
  {id: 'settings', label: 'الإعدادات', icon: Settings},
];

export const BottomNav: React.FC<BottomNavProps> = ({activeTab, onSelectTab}) => {
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 border-t border-neutral-200/90 bg-white/95 px-safe pb-safe backdrop-blur-md md:hidden dark:border-neutral-800 dark:bg-[#0B0F0E]/95"
      aria-label="التنقل السفلي"
    >
      <div className="grid h-16 grid-cols-5 items-center">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectTab(tab.id)}
              className={`flex min-h-[48px] flex-col items-center justify-center gap-1 transition-colors ${
                isActive
                  ? 'text-[#093326] dark:text-[#E5C158]'
                  : 'text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-100'
              }`}
            >
              <Icon className={`h-5 w-5 ${isActive ? 'stroke-[2.4]' : 'stroke-[1.8]'}`} />
              <span className="text-[11px] font-semibold whitespace-nowrap">{tab.label}</span>
              {isActive && (
                <span className="h-1 w-4 rounded-full bg-[#C59B27]" aria-hidden="true" />
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
};
