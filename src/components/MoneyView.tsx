import React, {useEffect, useMemo, useRef, useState} from 'react';
import {Bell, Check, Plus, Trash2} from 'lucide-react';
import type {AppSettings, DayLog, ExpenseCategory, ExpenseEntry} from '../types';
import {
  addDays,
  CATEGORY_LABELS_BN,
  EXPENSE_CATEGORIES,
  fmtBDT,
  fmtNum,
  T,
  weekdayLabel,
} from '../utils/i18n';
import {getEffectiveLimit} from '../utils/scoring';
import {NumberPad} from './NumberPad';

interface MoneyViewProps {
  todayISO: string;
  settings: AppSettings;
  days: Record<string, DayLog>;
  expenses: ExpenseEntry[];
  showExpenseReminder: boolean;
  onSetDayBudget: (amount: number) => void;
  onAddExpense: (amount: number, category: ExpenseCategory, note?: string) => void;
  onDeleteExpense: (expenseId: string) => void;
  onAddSavings: (amount: number) => void;
}

const SwipeExpenseRow: React.FC<{
  item: ExpenseEntry;
  lang: 'en' | 'bn';
  bnDigits: boolean;
  onDelete: () => void;
}> = ({item, lang, bnDigits, onDelete}) => {
  const startX = useRef<number | null>(null);
  const [dx, setDx] = useState(0);

  return (
    <div className="relative overflow-hidden rounded-xl">
      {dx < 0 && (
        <div
          className="absolute inset-0 flex items-center justify-end px-4 text-xs font-medium rounded-xl"
          style={{backgroundColor: 'var(--danger)', color: '#FFFFFF'}}
        >
          {T[lang].delete}
        </div>
      )}
      <div
        onTouchStart={(e) => {
          startX.current = e.touches[0].clientX;
        }}
        onTouchMove={(e) => {
          if (startX.current === null) return;
          const diff = e.touches[0].clientX - startX.current;
          setDx(Math.max(-96, Math.min(0, diff)));
        }}
        onTouchEnd={() => {
          if (dx < -64) onDelete();
          setDx(0);
          startX.current = null;
        }}
        className="relative flex items-center justify-between gap-3 py-2.5 px-3 transition-transform duration-150"
        style={{
          backgroundColor: 'var(--surface)',
          transform: dx ? `translateX(${dx}px)` : undefined,
        }}
      >
        <div className="min-w-0">
          <div className="text-sm font-medium truncate" style={{color: 'var(--text)'}}>
            {lang === 'bn' ? CATEGORY_LABELS_BN[item.category] : item.category}
          </div>
          {item.note && (
            <div className="text-xs truncate" style={{color: 'var(--text-muted)'}}>
              {item.note}
            </div>
          )}
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <span className="text-sm font-semibold ys-num" style={{color: 'var(--text)'}}>
            {fmtBDT(item.amount, lang, bnDigits)}
          </span>
          <button
            type="button"
            onClick={onDelete}
            aria-label={`Delete ${item.amount} BDT expense`}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg"
            style={{color: 'var(--text-muted)'}}
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};

export const MoneyView: React.FC<MoneyViewProps> = ({
  todayISO,
  settings,
  days,
  expenses,
  showExpenseReminder,
  onSetDayBudget,
  onAddExpense,
  onDeleteExpense,
  onAddSavings,
}) => {
  const {limit: effectiveLimit, baseBudget, rolloverDelta} = getEffectiveLimit(
    todayISO,
    settings,
    expenses,
    days
  );

  const [budgetDraft, setBudgetDraft] = useState(String(baseBudget));
  const [budgetSavedFlash, setBudgetSavedFlash] = useState(false);

  const [amountStr, setAmountStr] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('Food');
  const [note, setNote] = useState('');
  const [period, setPeriod] = useState<'week' | 'month'>('week');
  const [showPad, setShowPad] = useState(true);

  useEffect(() => {
    setBudgetDraft(String(baseBudget));
  }, [baseBudget]);

  const lang = settings.language;
  const bn = settings.banglaDigits;
  const t = T[lang];

  const todayExpenses = expenses.filter((e) => e.date === todayISO);
  const spentToday = todayExpenses.reduce((sum, e) => sum + e.amount, 0);
  const remaining = effectiveLimit - spentToday;
  const ratio = effectiveLimit > 0 ? spentToday / effectiveLimit : 0;

  const barColor =
    ratio > 1 ? 'var(--danger)' : ratio >= 0.8 ? 'var(--warning)' : 'var(--primary)';
  const statusMsg =
    ratio > 1 ? t.gentleOver : ratio >= 0.8 ? t.gentle80 : t.gentleGood;

  const handleSaveBudget = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Math.max(0, Math.round(Number(budgetDraft) || 0));
    onSetDayBudget(num);
    setBudgetSavedFlash(true);
    window.setTimeout(() => setBudgetSavedFlash(false), 1600);
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(amountStr);
    if (!num || num <= 0) return;
    onAddExpense(num, category, note.trim() || undefined);
    setAmountStr('');
    setNote('');
  };

  // Week / Month stats
  const daysCount = period === 'week' ? 7 : 30;
  const rangeStats = useMemo(() => {
    const dates = Array.from({length: daysCount}, (_, i) => addDays(todayISO, -(daysCount - 1 - i)));
    const dailyTotals = dates.map((iso) => {
      const total = expenses.filter((e) => e.date === iso).reduce((s, e) => s + e.amount, 0);
      const dayLim = days[iso]?.budget ?? settings.dailyLimitBDT;
      return {iso, total, dayLim};
    });
    const totalSpent = dailyTotals.reduce((s, d) => s + d.total, 0);
    const avgPerDay = totalSpent / daysCount;
    const daysUnder = dailyTotals.filter((d) => d.total <= d.dayLim).length;
    const maxVal = Math.max(settings.dailyLimitBDT, ...dailyTotals.map((d) => Math.max(d.total, d.dayLim)), 1);

    const byCategory = EXPENSE_CATEGORIES.map((cat) => ({
      cat,
      total: expenses
        .filter((e) => dates.includes(e.date) && e.category === cat)
        .reduce((s, e) => s + e.amount, 0),
    })).filter((x) => x.total > 0).sort((a, b) => b.total - a.total);

    return {dailyTotals, totalSpent, avgPerDay, daysUnder, maxVal, byCategory};
  }, [daysCount, todayISO, expenses, days, settings.dailyLimitBDT]);

  const goal = settings.savingsGoal;
  const goalPct = goal.target > 0 ? Math.min(100, (goal.saved / goal.target) * 100) : 0;

  return (
    <div className="space-y-4 pb-6">
      {/* Optional calm 9:00 PM reminder banner if no expenses logged today */}
      {showExpenseReminder && todayExpenses.length === 0 && (
        <div
          className="rounded-xl border px-3.5 py-2.5 flex items-center gap-2.5 text-xs leading-relaxed"
          style={{
            backgroundColor: 'var(--surface)',
            borderColor: 'var(--warning)',
            color: 'var(--warning)',
          }}
        >
          <Bell className="w-4 h-4 shrink-0" />
          <span>
            {lang === 'bn'
              ? 'আজকের খরচ এখনও লেখা হয়নি — ২ সেকেন্ডে লিখে রাখলে বাজেট পরিষ্কার থাকবে।'
              : 'No expenses logged today yet — a quick note keeps your daily balance accurate.'}
          </span>
        </div>
      )}

      {/* Quick 1-tap Today's Budget Prompt */}
      <form onSubmit={handleSaveBudget} className="ys-card p-3.5 flex items-center justify-between gap-2.5">
        <div className="min-w-0">
          <label htmlFor="todays-budget-input" className="text-xs font-semibold block" style={{color: 'var(--text)'}}>
            {lang === 'bn' ? 'আজকের বাজেট' : "Today's budget"}
          </label>
          <span className="text-[11px] ys-num" style={{color: 'var(--text-muted)'}}>
            {settings.rolloverEnabled && rolloverDelta > 0
              ? lang === 'bn'
                ? `+${fmtNum(rolloverDelta, bn)} রোলওভারসহ`
                : `+${rolloverDelta} BDT rollover`
              : lang === 'bn'
              ? `ডিফল্ট ${fmtNum(settings.dailyLimitBDT, bn)} টাকা`
              : `Default ${settings.dailyLimitBDT} BDT`}
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <input
            id="todays-budget-input"
            type="number"
            inputMode="numeric"
            min="0"
            value={budgetDraft}
            onChange={(e) => setBudgetDraft(e.target.value)}
            className="ys-input w-24 min-h-[44px] px-2.5 text-sm font-semibold text-right ys-num"
          />
          <button
            type="submit"
            className="ys-btn-primary min-h-[44px] px-3.5 text-xs font-medium inline-flex items-center gap-1"
          >
            {budgetSavedFlash ? <Check className="w-4 h-4" /> : null}
            <span>{budgetSavedFlash ? (lang === 'bn' ? 'সেভ' : 'Saved') : t.save}</span>
          </button>
        </div>
      </form>

      {/* Big Live Budget / Spent / Remaining Card */}
      <section className="ys-card p-5 space-y-4">
        <div className="grid grid-cols-3 gap-2">
          <div>
            <div className="text-[11px] font-medium" style={{color: 'var(--text-muted)'}}>
              {lang === 'bn' ? 'বাজেট' : 'Budget'}
            </div>
            <div className="text-xl sm:text-2xl font-semibold ys-num mt-0.5 leading-tight" style={{color: 'var(--text)'}}>
              {fmtNum(effectiveLimit, bn)}
            </div>
          </div>
          <div>
            <div className="text-[11px] font-medium" style={{color: 'var(--text-muted)'}}>
              {lang === 'bn' ? 'খরচ' : 'Spent'}
            </div>
            <div className="text-xl sm:text-2xl font-semibold ys-num mt-0.5 leading-tight" style={{color: 'var(--text)'}}>
              {fmtNum(spentToday, bn)}
            </div>
          </div>
          <div className="text-right">
            <div className="text-[11px] font-medium" style={{color: 'var(--text-muted)'}}>
              {remaining < 0 ? (lang === 'bn' ? 'অতিরিক্ত' : 'Over') : (lang === 'bn' ? 'বাকি' : 'Remaining')}
            </div>
            <div
              className="text-2xl sm:text-3xl font-semibold ys-num mt-0.5 leading-none"
              style={{color: remaining < 0 ? 'var(--danger)' : ratio >= 0.8 ? 'var(--warning)' : 'var(--success)'}}
            >
              {fmtNum(Math.abs(remaining), bn)}
            </div>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="h-2.5 rounded-full overflow-hidden" style={{backgroundColor: 'var(--surface-subtle)'}}>
            <div
              className="h-full rounded-full ys-bar-fill"
              style={{
                width: `${Math.min(100, ratio * 100)}%`,
                backgroundColor: barColor,
              }}
            />
          </div>
          <div className="flex items-center justify-between text-xs ys-num" style={{color: 'var(--text-muted)'}}>
            <span>{fmtNum(Math.round(ratio * 100), bn)}% {lang === 'bn' ? 'ব্যবহৃত' : 'used'}</span>
            <span>{lang === 'bn' ? 'সব হিসাব টাকা (BDT)' : 'Values in BDT'}</span>
          </div>
        </div>

        <p className="text-xs leading-relaxed" style={{color: ratio >= 0.8 ? barColor : 'var(--text-muted)'}}>
          {statusMsg}
        </p>
      </section>

      {/* Quick-add with large amount + number pad + category chips */}
      <section className="ys-card p-4 space-y-3.5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold" style={{color: 'var(--text)'}}>
            {lang === 'bn' ? 'খরচ যোগ করুন' : 'Add expense'}
          </h2>
          <button
            type="button"
            onClick={() => setShowPad((p) => !p)}
            className="text-xs font-medium min-h-[36px] px-2"
            style={{color: 'var(--primary)'}}
          >
            {showPad ? (lang === 'bn' ? 'প্যাড লুকান' : 'Hide pad') : (lang === 'bn' ? 'নাম্বার প্যাড' : 'Show pad')}
          </button>
        </div>

        <form onSubmit={handleAdd} className="space-y-3">
          <div className="ys-surface-subtle px-4 py-3 flex items-baseline justify-between gap-2">
            <span className="text-3xl font-semibold ys-num" style={{color: 'var(--text)'}}>
              {amountStr ? fmtNum(amountStr, bn) : fmtNum('0', bn)}
            </span>
            <span className="text-sm font-medium" style={{color: 'var(--text-muted)'}}>
              {lang === 'bn' ? 'টাকা' : 'BDT'}
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {EXPENSE_CATEGORIES.map((cat) => {
              const active = category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className="min-h-[38px] px-3 rounded-full text-xs font-medium border transition-colors"
                  style={{
                    backgroundColor: active ? 'var(--primary-soft)' : 'var(--surface)',
                    borderColor: active ? 'var(--primary)' : 'var(--border)',
                    color: active ? 'var(--primary)' : 'var(--text-muted)',
                  }}
                >
                  {lang === 'bn' ? CATEGORY_LABELS_BN[cat] : cat}
                </button>
              );
            })}
          </div>

          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={80}
            placeholder={t.noteOptional}
            className="ys-input w-full min-h-[46px] px-3.5 text-sm"
          />

          {showPad && <NumberPad value={amountStr} onChange={setAmountStr} />}

          <button
            type="submit"
            disabled={!Number(amountStr)}
            className="ys-btn-primary w-full min-h-[50px] text-sm font-medium inline-flex items-center justify-center gap-1.5 disabled:opacity-45"
          >
            <Plus className="w-4 h-4" />
            <span>{lang === 'bn' ? 'খরচ লিখুন' : 'Add Expense'}</span>
          </button>
        </form>
      </section>

      {/* Today's Expenses (swipe to delete + Undo) */}
      <section className="ys-card p-4 space-y-2">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold" style={{color: 'var(--text)'}}>
            {lang === 'bn' ? 'আজকের খরচ' : 'Today’s expenses'}
          </h2>
          <span className="text-xs" style={{color: 'var(--text-muted)'}}>
            {lang === 'bn' ? 'বামে স্লাইড করে মুছুন' : 'Swipe left to delete'}
          </span>
        </div>

        {todayExpenses.length === 0 ? (
          <p className="text-sm py-3 text-center" style={{color: 'var(--text-muted)'}}>
            {t.noExpenses}
          </p>
        ) : (
          <div className="divide-y" style={{borderColor: 'var(--border)'}}>
            {todayExpenses.map((item) => (
              <SwipeExpenseRow
                key={item.id}
                item={item}
                lang={lang}
                bnDigits={bn}
                onDelete={() => onDeleteExpense(item.id)}
              />
            ))}
          </div>
        )}
      </section>

      {/* Week & Month Summary */}
      <section className="ys-card p-4 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold" style={{color: 'var(--text)'}}>
            {period === 'week' ? t.week : t.month} summary
          </h2>
          <div
            className="inline-flex p-0.5 rounded-lg border"
            style={{backgroundColor: 'var(--surface-subtle)', borderColor: 'var(--border)'}}
          >
            {(['week', 'month'] as const).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPeriod(p)}
                className="min-h-[34px] px-3 rounded-md text-xs font-medium"
                style={{
                  backgroundColor: period === p ? 'var(--surface)' : 'transparent',
                  color: period === p ? 'var(--text)' : 'var(--text-muted)',
                }}
              >
                {p === 'week' ? t.week : t.month}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <div className="ys-surface-subtle p-3">
            <div className="text-[11px]" style={{color: 'var(--text-muted)'}}>{t.totalSpent}</div>
            <div className="text-sm font-semibold ys-num mt-0.5" style={{color: 'var(--text)'}}>
              {fmtBDT(rangeStats.totalSpent, lang, bn)}
            </div>
          </div>
          <div className="ys-surface-subtle p-3">
            <div className="text-[11px]" style={{color: 'var(--text-muted)'}}>{t.avgPerDay}</div>
            <div className="text-sm font-semibold ys-num mt-0.5" style={{color: 'var(--text)'}}>
              {fmtBDT(rangeStats.avgPerDay, lang, bn)}
            </div>
          </div>
          <div className="ys-surface-subtle p-3">
            <div className="text-[11px]" style={{color: 'var(--text-muted)'}}>{t.daysUnder}</div>
            <div className="text-sm font-semibold ys-num mt-0.5" style={{color: 'var(--success)'}}>
              {fmtNum(rangeStats.daysUnder, bn)}/{fmtNum(daysCount, bn)}
            </div>
          </div>
        </div>

        <div className="flex items-end gap-1 h-28 pt-2">
          {rangeStats.dailyTotals.map((d) => {
            const hPct = Math.max(4, (d.total / rangeStats.maxVal) * 100);
            const over = d.total > d.dayLim;
            return (
              <div key={d.iso} className="flex-1 flex flex-col items-center gap-1 h-full justify-end">
                <div
                  title={`${d.iso}: ${d.total} / ${d.dayLim} BDT`}
                  className="w-full rounded-t-md ys-bar-fill"
                  style={{
                    height: `${d.total === 0 ? 3 : hPct}%`,
                    backgroundColor:
                      d.total === 0 ? 'var(--border)' : over ? 'var(--danger)' : 'var(--primary)',
                  }}
                />
                {period === 'week' && (
                  <span className="text-[10px] ys-num" style={{color: 'var(--text-muted)'}}>
                    {weekdayLabel(d.iso, lang)}
                  </span>
                )}
              </div>
            );
          })}
        </div>

        <div className="pt-2 border-t space-y-2" style={{borderColor: 'var(--border)'}}>
          <div className="text-xs font-medium" style={{color: 'var(--text-muted)'}}>
            {t.categories}
          </div>
          {rangeStats.byCategory.map((c) => {
            const pct = rangeStats.totalSpent > 0 ? Math.round((c.total / rangeStats.totalSpent) * 100) : 0;
            return (
              <div key={c.cat} className="flex items-center justify-between text-sm">
                <span style={{color: 'var(--text)'}}>
                  {lang === 'bn' ? CATEGORY_LABELS_BN[c.cat] : c.cat}
                </span>
                <span className="ys-num text-xs" style={{color: 'var(--text-muted)'}}>
                  <strong className="font-semibold" style={{color: 'var(--text)'}}>
                    {fmtBDT(c.total, lang, bn)}
                  </strong>{' '}
                  · {fmtNum(pct, bn)}%
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Optional Savings Goal */}
      {settings.sections.savingsGoal && goal.enabled && (
        <section className="ys-card p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs" style={{color: 'var(--text-muted)'}}>{t.savingsGoal}</div>
              <div className="text-sm font-semibold mt-0.5" style={{color: 'var(--text)'}}>{goal.name}</div>
            </div>
            <span className="text-xs font-medium ys-num" style={{color: 'var(--success)'}}>
              {fmtNum(Math.round(goalPct), bn)}%
            </span>
          </div>
          <div className="h-2 rounded-full overflow-hidden" style={{backgroundColor: 'var(--surface-subtle)'}}>
            <div
              className="h-full rounded-full ys-bar-fill"
              style={{width: `${goalPct}%`, backgroundColor: 'var(--success)'}}
            />
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs ys-num" style={{color: 'var(--text-muted)'}}>
              {fmtBDT(goal.saved, lang, bn)} / {fmtBDT(goal.target, lang, bn)}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onAddSavings(50)}
                className="ys-btn-secondary min-h-[38px] px-3 text-xs font-medium ys-num"
              >
                +{fmtNum(50, bn)}
              </button>
              <button
                type="button"
                onClick={() => onAddSavings(100)}
                className="ys-btn-secondary min-h-[38px] px-3 text-xs font-medium ys-num"
              >
                +{fmtNum(100, bn)}
              </button>
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
