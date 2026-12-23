import React, {useEffect, useMemo, useState} from 'react';
import {
  ArrowDown,
  ArrowUp,
  CalendarDays,
  Check,
  Cloud,
  CloudRain,
  ListChecks,
  Minus,
  Sun,
  Sunrise,
  X,
} from 'lucide-react';
import type {
  AppSettings,
  DayLog,
  ExpenseEntry,
  PlannedTask,
  ScoreWeights,
  StudySession,
} from '../types';
import {addDays, fmtNum, fmtShortDate, parseISO, T} from '../utils/i18n';
import {computeDayScore} from '../utils/scoring';

interface DayResultSheetProps {
  open: boolean;
  onClose: () => void;
  dateISO: string;
  todayISO: string;
  settings: AppSettings;
  days: Record<string, DayLog>;
  expenses: ExpenseEntry[];
  studySessions: StudySession[];
  plannedTasks: PlannedTask[];
  onSaveReflection: (dateISO: string, mood: number, note: string) => void;
  onPlanTomorrow: () => void;
}

const MOOD_ICONS = [CloudRain, Cloud, Minus, Sun, Sunrise];

export const DayResultSheet: React.FC<DayResultSheetProps> = ({
  open,
  onClose,
  dateISO,
  todayISO,
  settings,
  days,
  expenses,
  studySessions,
  plannedTasks,
  onSaveReflection,
  onPlanTomorrow,
}) => {
  const lang = settings.language;
  const bn = settings.banglaDigits;
  const isBn = lang === 'bn';
  const t = T[lang];

  const dayLog = days[dateISO];
  const [mood, setMood] = useState<number>(dayLog?.mood ?? 3);
  const [note, setNote] = useState<string>(dayLog?.note ?? '');
  const [savedNotice, setSavedNotice] = useState(false);
  const [viewMode, setViewMode] = useState<'day' | 'week'>('day');

  useEffect(() => {
    if (!open) return;
    setMood(days[dateISO]?.mood ?? 3);
    setNote(days[dateISO]?.note ?? '');
    setSavedNotice(false);
    setViewMode('day');
  }, [open, dateISO, days]);

  const score = useMemo(
    () => computeDayScore(dateISO, days[dateISO], expenses, studySessions, settings, plannedTasks, days),
    [dateISO, days, expenses, studySessions, settings, plannedTasks]
  );

  const yesterdayISO = addDays(dateISO, -1);
  const yesterdayScore = useMemo(
    () =>
      computeDayScore(
        yesterdayISO,
        days[yesterdayISO],
        expenses,
        studySessions,
        settings,
        plannedTasks,
        days
      ),
    [yesterdayISO, days, expenses, studySessions, settings, plannedTasks]
  );

  // Past 7 days (excluding current date) for avg comparison
  const prev7Scores = useMemo(() => {
    const arr: number[] = [];
    for (let i = 1; i <= 7; i++) {
      const iso = addDays(dateISO, -i);
      const hasAny =
        Boolean(days[iso]) ||
        expenses.some((e) => e.date === iso) ||
        studySessions.some((s) => s.date === iso) ||
        plannedTasks.some((p) => p.date === iso);
      if (!hasAny) continue;
      arr.push(
        computeDayScore(iso, days[iso], expenses, studySessions, settings, plannedTasks, days).total
      );
    }
    return arr;
  }, [dateISO, days, expenses, studySessions, settings, plannedTasks]);

  const avg7 = useMemo(() => {
    if (prev7Scores.length === 0) return null;
    return Math.round(prev7Scores.reduce((a, b) => a + b, 0) / prev7Scores.length);
  }, [prev7Scores]);

  // Rolling 7-day weekly summary (ending on dateISO)
  const weeklyData = useMemo(() => {
    const items: Array<{
      iso: string;
      shortDay: string;
      score: ReturnType<typeof computeDayScore>;
    }> = [];
    for (let i = 6; i >= 0; i--) {
      const iso = addDays(dateISO, -i);
      const sc = computeDayScore(
        iso,
        days[iso],
        expenses,
        studySessions,
        settings,
        plannedTasks,
        days
      );
      items.push({
        iso,
        shortDay: parseISO(iso).toLocaleDateString(isBn ? 'bn-BD' : 'en-US', {weekday: 'short'}),
        score: sc,
      });
    }
    const active = items.filter((d) => d.score.total > 0);
    const avg = active.length > 0 ? Math.round(active.reduce((s, d) => s + d.score.total, 0) / active.length) : 0;
    const best = active.length > 0 ? [...active].sort((a, b) => b.score.total - a.score.total)[0] : null;

    // Area averages across first half vs second half for "improved most" / "needs attention"
    const keys: Array<keyof ScoreWeights> = [
      'plannedTasks',
      'cyber',
      'research',
      'english',
      'gym',
      'spending',
      'sleep',
    ];
    const areaStats = keys.map((key) => {
      const early = items.slice(0, 3).map((d) => d.score.components.find((c) => c.key === key)).filter((c) => c?.active);
      const late = items.slice(3).map((d) => d.score.components.find((c) => c.key === key)).filter((c) => c?.active);
      const all = [...early, ...late];
      const earlyAvg = early.length ? early.reduce((s, c) => s + (c?.ratio ?? 0), 0) / early.length : 0;
      const lateAvg = late.length ? late.reduce((s, c) => s + (c?.ratio ?? 0), 0) / late.length : 0;
      const totalAvg = all.length ? all.reduce((s, c) => s + (c?.ratio ?? 0), 0) / all.length : 1;
      const sample = all[0];
      return {
        key,
        labelEn: sample?.labelEn ?? key,
        labelBn: sample?.labelBn ?? key,
        hasData: all.length > 0,
        delta: lateAvg - earlyAvg,
        avgPct: Math.round(totalAvg * 100),
      };
    }).filter((x) => x.hasData);

    const mostImproved =
      areaStats.length > 0 ? [...areaStats].sort((a, b) => b.delta - a.delta)[0] : null;
    const needsAttention =
      areaStats.length > 0 ? [...areaStats].sort((a, b) => a.avgPct - b.avgPct)[0] : null;

    return {items, avg, best, mostImproved, needsAttention, hasData: active.length > 0};
  }, [dateISO, days, expenses, studySessions, settings, plannedTasks, isBn]);

  if (!open) return null;

  const isSunday = parseISO(dateISO).getDay() === 0;
  const activeComponents = score.components.filter((c) => c.active);

  const ringSize = 148;
  const stroke = 11;
  const radius = (ringSize - stroke) / 2;
  const circ = 2 * Math.PI * radius;
  const dashOffset = circ - (Math.min(100, Math.max(0, score.total)) / 100) * circ;
  const ringColor =
    score.total >= 80
      ? 'var(--success)'
      : score.total >= 60
        ? 'var(--primary)'
        : score.total >= 40
          ? 'var(--warning)'
          : 'var(--danger)';

  const renderDelta = (current: number, baseline: number | null, label: string) => {
    if (baseline === null) {
      return (
        <div className="ys-surface-subtle p-2.5 text-center">
          <div className="text-[11px]" style={{color: 'var(--text-muted)'}}>
            {label}
          </div>
          <div className="text-xs font-medium mt-1" style={{color: 'var(--text-muted)'}}>
            —
          </div>
        </div>
      );
    }
    const diff = current - baseline;
    const color = diff > 0 ? 'var(--success)' : diff < 0 ? 'var(--warning)' : 'var(--text-muted)';
    return (
      <div className="ys-surface-subtle p-2.5 text-center">
        <div className="text-[11px]" style={{color: 'var(--text-muted)'}}>
          {label}
        </div>
        <div className="mt-1 inline-flex items-center justify-center gap-1 text-sm font-semibold ys-num" style={{color}}>
          {diff > 0 ? <ArrowUp className="w-3.5 h-3.5" /> : diff < 0 ? <ArrowDown className="w-3.5 h-3.5" /> : <Minus className="w-3.5 h-3.5" />}
          <span>
            {diff > 0 ? `+${fmtNum(diff, bn)}` : fmtNum(diff, bn)}
          </span>
        </div>
        <div className="text-[10px] ys-num" style={{color: 'var(--text-muted)'}}>
          {isBn ? `আগে: ${fmtNum(baseline, bn)}` : `was ${baseline}`}
        </div>
      </div>
    );
  };

  const handleSave = () => {
    onSaveReflection(dateISO, mood, note.trim());
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 1800);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={isBn ? 'দিনের ফলাফল' : 'Day result'}
        className="ys-sheet-enter w-full max-w-lg max-h-[92vh] flex flex-col rounded-t-2xl sm:rounded-2xl border overflow-hidden"
        style={{backgroundColor: 'var(--surface)', borderColor: 'var(--border)'}}
      >
        {/* Header */}
        <div className="px-4 py-3 border-b flex items-center justify-between" style={{borderColor: 'var(--border)'}}>
          <div>
            <h2 className="text-base font-semibold" style={{color: 'var(--text)'}}>
              {viewMode === 'week'
                ? isBn
                  ? isSunday
                    ? 'সাপ্তাহিক সারসংক্ষেপ (রবিবার)'
                    : 'সাপ্তাহিক সারসংক্ষেপ'
                  : isSunday
                    ? 'Sunday Weekly Summary'
                    : 'Weekly Summary'
                : isBn
                  ? 'দিনের ফলাফল'
                  : 'Day Result'}
            </h2>
            <p className="text-xs ys-num" style={{color: 'var(--text-muted)'}}>
              {fmtShortDate(dateISO, lang, bn)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close day result"
            className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center rounded-xl"
            style={{color: 'var(--text-muted)'}}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Switcher: Day Result | Weekly Summary */}
        <div className="px-4 pt-3">
          <div
            className="grid grid-cols-2 p-1 rounded-xl border"
            style={{backgroundColor: 'var(--surface-subtle)', borderColor: 'var(--border)'}}
          >
            <button
              type="button"
              onClick={() => setViewMode('day')}
              className="min-h-[40px] rounded-lg text-xs font-medium transition-colors"
              style={{
                backgroundColor: viewMode === 'day' ? 'var(--surface)' : 'transparent',
                color: viewMode === 'day' ? 'var(--text)' : 'var(--text-muted)',
              }}
            >
              {isBn ? 'আজকের ফলাফল' : 'Day result'}
            </button>
            <button
              type="button"
              onClick={() => setViewMode('week')}
              className="min-h-[40px] rounded-lg text-xs font-medium transition-colors inline-flex items-center justify-center gap-1.5"
              style={{
                backgroundColor: viewMode === 'week' ? 'var(--surface)' : 'transparent',
                color: viewMode === 'week' ? 'var(--text)' : 'var(--text-muted)',
              }}
            >
              <CalendarDays className="w-3.5 h-3.5" />
              <span>{isBn ? '৭ দিনের সামারি' : 'Weekly summary'}</span>
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-4 space-y-4 overflow-y-auto flex-1">
          {viewMode === 'day' ? (
            <>
              {/* Big score ring */}
              <div className="flex flex-col items-center py-2">
                <div className="relative" style={{width: ringSize, height: ringSize}}>
                  <svg width={ringSize} height={ringSize} className="-rotate-90">
                    <circle
                      cx={ringSize / 2}
                      cy={ringSize / 2}
                      r={radius}
                      fill="none"
                      stroke="var(--surface-subtle)"
                      strokeWidth={stroke}
                    />
                    <circle
                      cx={ringSize / 2}
                      cy={ringSize / 2}
                      r={radius}
                      fill="none"
                      stroke={ringColor}
                      strokeWidth={stroke}
                      strokeLinecap="round"
                      strokeDasharray={circ}
                      strokeDashoffset={dashOffset}
                      className="ys-bar-fill"
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-4xl font-semibold ys-num leading-none" style={{color: 'var(--text)'}}>
                      {fmtNum(score.total, bn)}
                    </span>
                    <span className="text-xs ys-num mt-1" style={{color: 'var(--text-muted)'}}>
                      / {fmtNum(100, bn)}
                    </span>
                  </div>
                </div>
                <div className="mt-3 text-base font-semibold" style={{color: ringColor}}>
                  {isBn ? score.labelBn : score.labelEn}
                </div>
                <p className="text-xs text-center mt-0.5 max-w-xs" style={{color: 'var(--text-muted)'}}>
                  {isBn ? score.feedbackBn : score.feedbackEn}
                </p>
              </div>

              {/* Comparison vs yesterday & 7-day average */}
              <div className="grid grid-cols-2 gap-2.5">
                {renderDelta(
                  score.total,
                  yesterdayScore.total > 0 || Boolean(days[yesterdayISO]) ? yesterdayScore.total : null,
                  isBn ? 'গতকালের তুলনায়' : 'Vs yesterday'
                )}
                {renderDelta(score.total, avg7, isBn ? '৭ দিনের গড়ের তুলনায়' : 'Vs 7-day avg')}
              </div>

              {/* Area breakdown */}
              <section className="ys-surface-subtle p-3.5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold" style={{color: 'var(--text)'}}>
                    {isBn ? 'এলাকাভিত্তিক হিসাব' : 'Breakdown by area'}
                  </h3>
                  <span className="text-[11px]" style={{color: 'var(--text-muted)'}}>
                    {isBn ? 'লক্ষ্য বনাম অর্জন' : 'Actual vs target'}
                  </span>
                </div>
                <div className="space-y-2.5">
                  {activeComponents.map((c) => {
                    const pct = Math.round(Math.max(0, Math.min(1, c.ratio)) * 100);
                    const barColor =
                      c.ratio >= 0.85
                        ? 'var(--success)'
                        : c.ratio >= 0.5
                          ? 'var(--primary)'
                          : 'var(--warning)';
                    return (
                      <div key={c.key} className="space-y-1">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-medium truncate" style={{color: 'var(--text)'}}>
                            {isBn ? c.labelBn : c.labelEn}{' '}
                            <span className="text-[10px] ys-num" style={{color: 'var(--text-muted)'}}>
                              ({fmtNum(c.weight, bn)}%)
                            </span>
                          </span>
                          <span className="ys-num shrink-0" style={{color: 'var(--text-muted)'}}>
                            {c.actualText} / {c.targetText}
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full overflow-hidden" style={{backgroundColor: 'var(--surface)'}}>
                          <div
                            className="h-full rounded-full ys-bar-fill"
                            style={{width: `${pct}%`, backgroundColor: barColor}}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Kind rule-based feedback */}
              <section className="ys-surface-subtle p-3.5 space-y-2.5 text-xs leading-relaxed">
                <div>
                  <span className="font-semibold" style={{color: 'var(--success)'}}>
                    {isBn ? 'যা ভালো হয়েছে: ' : 'Went well: '}
                  </span>
                  <span style={{color: 'var(--text)'}}>
                    {isBn ? score.wentWellBn : score.wentWellEn}
                  </span>
                </div>
                <div>
                  <span className="font-semibold" style={{color: 'var(--primary)'}}>
                    {isBn ? 'কাল যা উন্নত করা যায়: ' : 'Tomorrow focus: '}
                  </span>
                  <span style={{color: 'var(--text)'}}>
                    {isBn ? score.improveBn : score.improveEn}
                  </span>
                </div>
              </section>

              {/* Mood 1-5 & 1-line note */}
              <section className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold" style={{color: 'var(--text)'}}>
                    {isBn ? 'আজকে কেমন লাগছে?' : 'How did today feel?'}
                  </span>
                  <span className="text-xs" style={{color: 'var(--text-muted)'}}>
                    {t.moodLabels[mood - 1]}
                  </span>
                </div>
                <div className="grid grid-cols-5 gap-2">
                  {MOOD_ICONS.map((Icon, idx) => {
                    const val = idx + 1;
                    const active = mood === val;
                    return (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setMood(val)}
                        aria-label={`Mood ${val}: ${t.moodLabels[idx]}`}
                        className="min-h-[46px] rounded-xl border flex flex-col items-center justify-center gap-0.5 transition-colors"
                        style={{
                          backgroundColor: active ? 'var(--primary-soft)' : 'var(--surface)',
                          borderColor: active ? 'var(--primary)' : 'var(--border)',
                          color: active ? 'var(--primary)' : 'var(--text-muted)',
                        }}
                      >
                        <Icon className="w-4 h-4" />
                        <span className="text-[10px] ys-num font-medium">{fmtNum(val, bn)}</span>
                      </button>
                    );
                  })}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    maxLength={140}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder={isBn ? 'আজকের এক লাইন নোট (ঐচ্ছিক)' : 'One-line note about today (optional)'}
                    className="ys-input flex-1 min-h-[46px] px-3 text-sm"
                  />
                  <button
                    type="button"
                    onClick={handleSave}
                    className="ys-btn-secondary min-h-[46px] px-4 text-xs font-medium inline-flex items-center gap-1.5 shrink-0"
                  >
                    {savedNotice ? <Check className="w-4 h-4" style={{color: 'var(--success)'}} /> : null}
                    <span>{savedNotice ? (isBn ? 'সেভ হয়েছে' : 'Saved') : t.save}</span>
                  </button>
                </div>
              </section>
            </>
          ) : (
            /* Weekly Summary View */
            <div className="space-y-4">
              {!weeklyData.hasData ? (
                <div className="ys-surface-subtle p-6 text-center text-sm" style={{color: 'var(--text-muted)'}}>
                  {isBn
                    ? 'গত ৭ দিনের কোনো স্কোর ডেটা এখনো নেই। প্রতিদিন পরিকল্পনা ও লগ করলেই এখানে চার্ট দেখা যাবে।'
                    : 'No scored days in the past 7 days yet. Log a day to see your weekly chart.'}
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="ys-surface-subtle p-3.5">
                      <div className="text-[11px]" style={{color: 'var(--text-muted)'}}>
                        {isBn ? 'গড় স্কোর' : 'Average score'}
                      </div>
                      <div className="text-2xl font-semibold ys-num mt-0.5" style={{color: 'var(--text)'}}>
                        {fmtNum(weeklyData.avg, bn)}
                        <span className="text-xs font-normal" style={{color: 'var(--text-muted)'}}> / {fmtNum(100, bn)}</span>
                      </div>
                    </div>
                    <div className="ys-surface-subtle p-3.5">
                      <div className="text-[11px]" style={{color: 'var(--text-muted)'}}>
                        {isBn ? 'সেরা দিন' : 'Best day'}
                      </div>
                      <div className="text-sm font-semibold mt-1 ys-num" style={{color: 'var(--success)'}}>
                        {weeklyData.best
                          ? `${weeklyData.best.shortDay} · ${fmtNum(weeklyData.best.score.total, bn)}`
                          : '—'}
                      </div>
                    </div>
                  </div>

                  {/* 7-day bar chart */}
                  <div className="ys-surface-subtle p-4 space-y-3">
                    <div className="text-xs font-semibold" style={{color: 'var(--text)'}}>
                      {isBn ? '৭ দিনের স্কোর' : '7-day scores'}
                    </div>
                    <div className="grid grid-cols-7 gap-2 items-end h-32 pt-4">
                      {weeklyData.items.map((item) => {
                        const hPct = Math.max(4, Math.min(100, item.score.total));
                        const barColor =
                          item.score.total === 0
                            ? 'var(--border)'
                            : item.score.total >= 80
                              ? 'var(--success)'
                              : item.score.total >= 60
                                ? 'var(--primary)'
                                : 'var(--warning)';
                        return (
                          <div key={item.iso} className="flex flex-col items-center justify-end h-full gap-1">
                            <span className="text-[10px] ys-num" style={{color: 'var(--text-muted)'}}>
                              {item.score.total > 0 ? fmtNum(item.score.total, bn) : ''}
                            </span>
                            <div className="w-full max-w-[26px] flex-1 flex items-end">
                              <div
                                className="w-full rounded-t-md ys-bar-fill"
                                style={{height: `${hPct}%`, backgroundColor: barColor}}
                              />
                            </div>
                            <span className="text-[10px]" style={{color: 'var(--text-muted)'}}>
                              {item.shortDay}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-2">
                    {weeklyData.mostImproved && (
                      <div className="ys-surface-subtle p-3 flex items-center justify-between gap-2 text-xs">
                        <span style={{color: 'var(--text-muted)'}}>
                          {isBn ? 'সবচেয়ে বেশি উন্নতি' : 'Improved most'}
                        </span>
                        <span className="font-semibold" style={{color: 'var(--success)'}}>
                          {isBn ? weeklyData.mostImproved.labelBn : weeklyData.mostImproved.labelEn}
                        </span>
                      </div>
                    )}
                    {weeklyData.needsAttention && (
                      <div className="ys-surface-subtle p-3 flex items-center justify-between gap-2 text-xs">
                        <span style={{color: 'var(--text-muted)'}}>
                          {isBn ? 'বেশি মনোযোগ দরকার' : 'Needs attention'}
                        </span>
                        <span className="font-semibold" style={{color: 'var(--warning)'}}>
                          {isBn ? weeklyData.needsAttention.labelBn : weeklyData.needsAttention.labelEn} ({fmtNum(weeklyData.needsAttention.avgPct, bn)}%)
                        </span>
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        {/* Footer CTA: Plan tomorrow */}
        {dateISO === todayISO && (
          <div className="p-4 border-t ys-pb-safe" style={{borderColor: 'var(--border)'}}>
            <button
              type="button"
              onClick={() => {
                onClose();
                onPlanTomorrow();
              }}
              className="ys-btn-primary w-full min-h-[50px] text-sm font-medium inline-flex items-center justify-center gap-2"
            >
              <ListChecks className="w-4 h-4" />
              <span>{isBn ? 'আগামীকালের পরিকল্পনা করুন' : 'Plan tomorrow'}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
