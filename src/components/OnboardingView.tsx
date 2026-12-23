import React, {useState} from 'react';
import {ArrowRight} from 'lucide-react';
import type {Language} from '../types';

interface OnboardingViewProps {
  defaultName: string;
  defaultDailyLimit: number;
  defaultCyberTarget: number;
  defaultLanguage: Language;
  onComplete: (values: {
    name: string;
    dailyLimitBDT: number;
    cyberTargetMinutes: number;
    language: Language;
  }) => void;
}

export const OnboardingView: React.FC<OnboardingViewProps> = ({
  defaultName,
  defaultDailyLimit,
  defaultCyberTarget,
  defaultLanguage,
  onComplete,
}) => {
  const [name, setName] = useState(defaultName);
  const [dailyLimit, setDailyLimit] = useState(defaultDailyLimit > 0 ? String(defaultDailyLimit) : '');
  const [cyberTarget, setCyberTarget] = useState(defaultCyberTarget > 0 ? String(defaultCyberTarget) : '');
  const [language, setLanguage] = useState<Language>(defaultLanguage);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onComplete({
      name: name.trim() || 'User',
      dailyLimitBDT: Math.max(1, Number(dailyLimit) || 70),
      cyberTargetMinutes: Math.max(5, Number(cyberTarget) || 60),
      language,
    });
  };

  const isBn = language === 'bn';

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-8" style={{backgroundColor: 'var(--bg)'}}>
      <form onSubmit={handleSubmit} className="ys-card w-full max-w-sm p-6 space-y-5">
        <div className="flex items-center gap-3">
          <img src="/icon.svg" alt="YasinSync" className="w-10 h-10 rounded-xl shrink-0" />
          <div>
            <h1 className="text-lg font-semibold" style={{color: 'var(--text)'}}>
              {isBn ? 'YasinSync-এ স্বাগতম' : 'Welcome to YasinSync'}
            </h1>
            <p className="text-xs" style={{color: 'var(--text-muted)'}}>
              {isBn ? 'মাত্র ৪টি সহজ তথ্য দিন' : 'Just 4 quick defaults to get started'}
            </p>
          </div>
        </div>

        {/* 1. Language */}
        <div className="space-y-1.5">
          <span className="text-xs font-medium block" style={{color: 'var(--text-muted)'}}>
            {isBn ? 'ভাষা' : 'Language'}
          </span>
          <div className="grid grid-cols-2 gap-2">
            {([
              {id: 'en', label: 'English'},
              {id: 'bn', label: 'বাংলা'},
            ] as const).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setLanguage(opt.id)}
                className="min-h-[48px] rounded-xl border text-sm font-medium transition-colors"
                style={{
                  backgroundColor: language === opt.id ? 'var(--primary-soft)' : 'var(--surface)',
                  borderColor: language === opt.id ? 'var(--primary)' : 'var(--border)',
                  color: language === opt.id ? 'var(--primary)' : 'var(--text)',
                }}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* 2. Name */}
        <label className="space-y-1.5 block">
          <span className="text-xs font-medium block" style={{color: 'var(--text-muted)'}}>
            {isBn ? 'আপনার নাম' : 'Your name'}
          </span>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={40}
            placeholder={isBn ? 'নাম লিখুন' : 'Enter your name'}
            className="ys-input w-full min-h-[48px] px-3.5 text-base"
          />
        </label>

        {/* 3. Daily Spending Limit */}
        <label className="space-y-1.5 block">
          <span className="text-xs font-medium block" style={{color: 'var(--text-muted)'}}>
            {isBn ? 'দৈনিক খরচের সীমা (টাকা)' : 'Daily spending limit (BDT)'}
          </span>
          <input
            type="number"
            inputMode="numeric"
            min="1"
            value={dailyLimit}
            onChange={(e) => setDailyLimit(e.target.value)}
            placeholder={isBn ? 'যেমন: ৭০' : 'e.g. 70'}
            className="ys-input w-full min-h-[48px] px-3.5 text-base ys-num"
          />
        </label>

        {/* 4. Daily Cyber Study Target */}
        <label className="space-y-1.5 block">
          <span className="text-xs font-medium block" style={{color: 'var(--text-muted)'}}>
            {isBn ? 'দৈনিক সাইবার স্টাডি লক্ষ্য (মিনিট)' : 'Daily cyber study target (minutes)'}
          </span>
          <input
            type="number"
            inputMode="numeric"
            min="5"
            value={cyberTarget}
            onChange={(e) => setCyberTarget(e.target.value)}
            placeholder={isBn ? 'যেমন: ৬০' : 'e.g. 60'}
            className="ys-input w-full min-h-[48px] px-3.5 text-base ys-num"
          />
        </label>

        <button
          type="submit"
          className="ys-btn-primary w-full min-h-[50px] text-sm font-medium inline-flex items-center justify-center gap-2 mt-2"
        >
          <span>{isBn ? 'শুরু করুন' : 'Start using YasinSync'}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
};
