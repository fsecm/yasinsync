import React from 'react';
import {BookOpen, Calendar, Home, TrendingUp, Wallet} from 'lucide-react';
import type {Language, TabId} from '../types';
import {T} from '../utils/i18n';

interface BottomTabBarProps {
  active: TabId;
  onSelect: (tab: TabId) => void;
  language: Language;
  visibleTabs: TabId[];
}

const ICONS: Record<TabId, React.ComponentType<{className?: string}>> = {
  today: Home,
  money: Wallet,
  learn: BookOpen,
  growth: TrendingUp,
  calendar: Calendar,
};

export const BottomTabBar: React.FC<BottomTabBarProps> = ({
  active,
  onSelect,
  language,
  visibleTabs,
}) => {
  const labels = T[language].tabs;
  return (
    <nav
      aria-label="Main navigation"
      className="fixed bottom-0 left-0 right-0 z-40 border-t ys-pb-safe"
      style={{
        backgroundColor: 'var(--surface)',
        borderColor: 'var(--border)',
      }}
    >
      <div
        className="max-w-2xl mx-auto grid px-1 pt-1"
        style={{gridTemplateColumns: `repeat(${visibleTabs.length}, minmax(0, 1fr))`}}
      >
        {visibleTabs.map((tab) => {
          const Icon = ICONS[tab];
          const isActive = active === tab;
          return (
            <button
              key={tab}
              type="button"
              onClick={() => onSelect(tab)}
              aria-current={isActive ? 'page' : undefined}
              className="min-h-[54px] flex flex-col items-center justify-center gap-1 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] transition-colors"
              style={{
                color: isActive ? 'var(--primary)' : 'var(--text-muted)',
              }}
            >
              <Icon className="w-5 h-5" />
              <span className={`text-[11px] leading-none whitespace-nowrap ${isActive ? 'font-semibold' : 'font-medium'}`}>
                {labels[tab]}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
