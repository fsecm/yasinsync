import React, {useState} from 'react';
import {
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Cloud,
  CloudRain,
  Flame,
  ListChecks,
  Minus,
  Plus,
  Sun,
  Sunrise,
} from 'lucide-react';
import type {
  AppSettings,
  DailyHabits,
  DayLog,
  ExpenseEntry,
  PlannedTask,
  StudySession,
  TaskItem,
} from '../types';
import {AREA_LABELS_BN, fmtBDT, fmtNum, fmtShortDate, greeting, T} from '../utils/i18n';
import {computeDayScore, computeOverallStreak, getEffectiveLimit} from '../utils/scoring';

interface TodayViewProps {
  todayISO: string;
  settings: AppSettings;
  day: DayLog | undefined;
  days: Record<string, DayLog>;
  expenses: ExpenseEntry[];
  studySessions: StudySession[];
  plannedTasks: PlannedTask[];
  tasks: TaskItem[];
  onOpenMoney: () => void;
  onOpenLearn: () => void;
  onOpenMorningPlan: () => void;
  onOpenDayResult?: () => void;
  onTogglePlanned: (plannedId: string) => void;
  onBumpPlanned: (plannedId: string, deltaMin: number) => void;
  onToggleHabit: (key: keyof DailyHabits) => void;
  onSetMood: (mood: number) => void;
  onToggleTask: (taskId: string) => void;
}

const MOOD_ICONS = [CloudRain, Cloud, Minus, Sun, Sunrise];
const HABIT_KEYS: Array<keyof DailyHabits> = ['gym', 'sleep', 'water', 'reading'];

export const TodayView: React.FC<TodayViewProps> = ({
  todayISO,
  settings,
  day,
  days,
  expenses,
  studySessions,
  plannedTasks,
  tasks,
  onOpenMoney,
  onOpenLearn,
  onOpenMorningPlan,
  onOpenDayResult,
  onTogglePlanned,
  onBumpPlanned,
  onToggleHabit,
  onSetMood,
  onToggleTask,
}) => {
  const [showScoreMath, setShowScoreMath] = useState(false);

  const lang = settings.language;
  const bn = settings.banglaDigits;
  const t = T[lang];

  const score = computeDayScore(todayISO, day, expenses, studySessions, settings, plannedTasks, days);
  const streak = computeOverallStreak(todayISO, days, expenses, studySessions, settings, plannedTasks);
  const {limit: effectiveLimit} = getEffectiveLimit(todayISO, settings, expenses, days);
  const leftToday = effectiveLimit - score.spent;
  const spendRatio = effectiveLimit > 0 ? score.spent / effectiveLimit : 0;

  const budgetColor =
    spendRatio > 1 ? 'var(--danger)' : spendRatio >= 0.8 ? 'var(--warning)' : 'var(--success)';

  const todayPlans = plannedTasks.filter((p) => p.date === todayISO);
  const groupedPlans = Array.from(new Set(todayPlans.map((p) => p.area))).map((area) => ({
    area,
    items: todayPlans.filter((p) => p.area === area),
  }));
  const habits = day?.habits ?? {gym: false, sleep: false, water: false, reading: false};
  const topTasks = tasks.filter((x) => x.date === todayISO && x.isTop).slice(0, 3);
  const displayTasks = topTasks.length > 0 ? topTasks : tasks.filter((x) => x.date === todayISO).slice(0, 3);

  const learnToday = (area: 'Cyber' | 'Research' | 'English') =>
    studySessions
      .filter((s) => s.date === todayISO && s.area === area)
      .reduce((sum, s) => sum + s.minutes, 0);

  const cyberMin = learnToday('Cyber');
  const researchMin = learnToday('Research');
  const englishMin = learnToday('English');

  const miniRingSize = 44;
  const miniStroke = 4.5;
  const miniR = (miniRingSize - miniStroke) / 2;
  const miniCirc = 2 * Math.PI * miniR;
  const miniOffset = miniCirc - (Math.min(100, Math.max(0, score.total)) / 100) * miniCirc;
  const scoreColor =
    score.total >= 80
      ? 'var(--success)'
      : score.total >= 60
        ? 'var(--primary)'
        : score.total >= 40
          ? 'var(--warning)'
          : 'var(--text-muted)';

  return (
    <div className="space-y-4 pb-6">
      {/* Greeting, live score ring & Streak */}
      <div className="flex items-center justify-between gap-2 pt-1">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold tracking-tight truncate" style={{color: 'var(--text)'}}>
            {greeting(lang, settings.name)}
          </h1>
          <p className="text-xs mt-0.5 ys-num" style={{color: 'var(--text-muted)'}}>
            {fmtShortDate(todayISO, lang, bn)}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onOpenDayResult?.()}
            aria-label={lang === 'bn' ? 'আজকের ফলাফল দেখুন' : 'See day result'}
            className="ys-surface-subtle p-1 pr-2.5 flex items-center gap-1.5 transition-colors hover:border-[var(--primary)]"
          >
            <div className="relative flex items-center justify-center" style={{width: miniRingSize, height: miniRingSize}}>
              <svg width={miniRingSize} height={miniRingSize} className="-rotate-90">
                <circle
                  cx={miniRingSize / 2}
                  cy={miniRingSize / 2}
                  r={miniR}
                  fill="none"
                  stroke="var(--border)"
                  strokeWidth={miniStroke}
                />
                <circle
                  cx={miniRingSize / 2}
                  cy={miniRingSize / 2}
                  r={miniR}
                  fill="none"
                  stroke={scoreColor}
                  strokeWidth={miniStroke}
                  strokeLinecap="round"
                  strokeDasharray={miniCirc}
                  strokeDashoffset={miniOffset}
                />
              </svg>
              <span className="absolute text-[11px] font-semibold ys-num" style={{color: 'var(--text)'}}>
                {fmtNum(score.total, bn)}
              </span>
            </div>
            <span className="text-[11px] font-medium hidden sm:inline" style={{color: 'var(--text-muted)'}}>
              {lang === 'bn' ? score.labelBn : score.labelEn}
            </span>
          </button>

          <div className="ys-surface-subtle px-3 py-2.5 flex items-center gap-1.5 shrink-0">
            <Flame className="w-4 h-4" style={{color: streak.status === 'grace' ? 'var(--warning)' : 'var(--primary)'}} />
            <span className="text-sm font-semibold ys-num" style={{color: 'var(--text)'}}>
              {fmtNum(streak.current, bn)} {t.days}
            </span>
          </div>
        </div>
      </div>

      {/* Core morning flow CTA */}
      <button
        type="button"
        onClick={onOpenMorningPlan}
        className={`w-full min-h-[50px] px-4 rounded-xl text-sm font-medium inline-flex items-center justify-center gap-2 ${
          day?.planSaved ? 'ys-btn-secondary' : 'ys-btn-primary'
        }`}
      >
        <ListChecks className="w-4 h-4" />
        <span>{day?.planSaved ? t.editPlan : t.planMyDay}</span>
      </button>

      {streak.status === 'grace' && (
        <div
          className="rounded-xl border px-3.5 py-2.5 text-xs leading-relaxed"
          style={{
            backgroundColor: 'var(--surface)',
            borderColor: 'var(--warning)',
            color: 'var(--warning)',
          }}
        >
          {t.graceMsg}
        </div>
      )}

      {/* Main summary row: Money left + Learn today (Cyber / Research / English) */}
      <div className="grid gap-3 sm:grid-cols-2">
        <button
          type="button"
          onClick={onOpenMoney}
          className="ys-card p-4 text-left space-y-3 transition-colors hover:border-[var(--primary)]"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium" style={{color: 'var(--text-muted)'}}>
              {leftToday < 0 ? t.overLimit : t.leftToday}
            </span>
            <ChevronRight className="w-4 h-4" style={{color: 'var(--text-muted)'}} />
          </div>
          <div
            className="text-3xl font-semibold tracking-tight ys-num leading-none"
            style={{color: leftToday < 0 ? 'var(--danger)' : 'var(--text)'}}
          >
            {fmtBDT(Math.abs(leftToday), lang, bn)}
          </div>
          <div className="space-y-1.5">
            <div className="h-2 rounded-full overflow-hidden" style={{backgroundColor: 'var(--surface-subtle)'}}>
              <div
                className="h-full rounded-full ys-bar-fill"
                style={{width: `${Math.min(100, spendRatio * 100)}%`, backgroundColor: budgetColor}}
              />
            </div>
            <div className="text-xs ys-num" style={{color: 'var(--text-muted)'}}>
              {fmtBDT(score.spent, lang, bn)} / {fmtBDT(effectiveLimit, lang, bn)}
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={onOpenLearn}
          className="ys-card p-4 text-left space-y-2.5 transition-colors hover:border-[var(--primary)]"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium" style={{color: 'var(--text-muted)'}}>
              {t.learnToday}
            </span>
            <ChevronRight className="w-4 h-4" style={{color: 'var(--text-muted)'}} />
          </div>
          {[
            {area: 'Cyber' as const, val: cyberMin, goal: settings.cyberTargetMinutes},
            {area: 'Research' as const, val: researchMin, goal: settings.researchTargetMinutes},
            {area: 'English' as const, val: englishMin, goal: settings.englishTargetMinutes},
          ].map((row) => {
            const p = row.goal > 0 ? Math.min(100, (row.val / row.goal) * 100) : 0;
            return (
              <div key={row.area} className="space-y-1">
                <div className="flex justify-between text-xs ys-num">
                  <span className="font-medium" style={{color: 'var(--text)'}}>
                    {lang === 'bn' ? AREA_LABELS_BN[row.area] : row.area}
                  </span>
                  <span style={{color: 'var(--text-muted)'}}>
                    {fmtNum(row.val, bn)}/{fmtNum(row.goal, bn)}m
                  </span>
                </div>
                <div className="h-1.5 rounded-full overflow-hidden" style={{backgroundColor: 'var(--surface-subtle)'}}>
                  <div
                    className="h-full rounded-full ys-bar-fill"
                    style={{width: `${p}%`, backgroundColor: row.val >= row.goal ? 'var(--success)' : 'var(--primary)'}}
                  />
                </div>
              </div>
            );
          })}
        </button>
      </div>

      {/* Today's Morning Plan Checklist grouped by area */}
      {todayPlans.length > 0 && (
        <section className="ys-card p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold" style={{color: 'var(--text)'}}>
              {t.todaysPlan}
            </h2>
            <span className="text-xs ys-num" style={{color: 'var(--text-muted)'}}>
              {fmtNum(todayPlans.filter((p) => p.completed).length, bn)}/{fmtNum(todayPlans.length, bn)}
            </span>
          </div>
          <div className="space-y-3">
            {groupedPlans.map((group) => (
              <div key={group.area} className="space-y-1">
                <div className="text-[11px] font-semibold" style={{color: 'var(--text-muted)'}}>
                  {lang === 'bn' ? AREA_LABELS_BN[group.area] : group.area}
                </div>
                <div className="divide-y" style={{borderColor: 'var(--border)'}}>
                  {group.items.map((p) => (
                    <div key={p.id} className="py-1.5 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onTogglePlanned(p.id)}
                        className="flex-1 min-w-0 min-h-[44px] flex items-center gap-3 text-left"
                      >
                        <span
                          className="w-5 h-5 rounded-full border flex items-center justify-center shrink-0"
                          style={{
                            backgroundColor: p.completed ? 'var(--success)' : 'transparent',
                            borderColor: p.completed ? 'var(--success)' : 'var(--border)',
                            color: '#FFFFFF',
                          }}
                        >
                          {p.completed && <Check className="w-3.5 h-3.5" strokeWidth={2.75} />}
                        </span>
                        <div className="min-w-0">
                          <div
                            className={`text-sm font-medium truncate ${p.completed ? 'line-through opacity-55' : ''}`}
                            style={{color: 'var(--text)'}}
                          >
                            {p.name}
                          </div>
                          {p.unit === 'min' && (
                            <div className="text-[11px] ys-num" style={{color: 'var(--text-muted)'}}>
                              {fmtNum(p.progress, bn)}/{fmtNum(p.target, bn)} min
                            </div>
                          )}
                        </div>
                      </button>
                      {p.unit === 'min' && (
                        <button
                          type="button"
                          onClick={() => onBumpPlanned(p.id, 15)}
                          className="ys-btn-secondary min-h-[38px] px-2.5 text-xs font-medium ys-num inline-flex items-center gap-1 shrink-0"
                        >
                          <Plus className="w-3 h-3" />
                          {fmtNum(15, bn)}m
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Habits checklist */}
      <section className="ys-card p-4 space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold" style={{color: 'var(--text)'}}>
            {t.habits}
          </h2>
          <span className="text-xs ys-num" style={{color: 'var(--text-muted)'}}>
            {fmtNum(score.habitsDone, bn)}/{fmtNum(score.habitsTotal, bn)}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {HABIT_KEYS.map((key) => {
            const done = habits[key];
            return (
              <button
                key={key}
                type="button"
                onClick={() => onToggleHabit(key)}
                aria-pressed={done}
                className="min-h-[48px] px-3 rounded-xl border flex items-center justify-between gap-2 text-sm font-medium transition-colors"
                style={{
                  backgroundColor: done ? 'var(--primary-soft)' : 'var(--surface)',
                  borderColor: done ? 'var(--primary)' : 'var(--border)',
                  color: done ? 'var(--primary)' : 'var(--text)',
                }}
              >
                <span className="truncate">{t.habitNames[key]}</span>
                <span
                  className="w-5 h-5 rounded-full flex items-center justify-center border shrink-0"
                  style={{
                    backgroundColor: done ? 'var(--primary)' : 'transparent',
                    borderColor: done ? 'var(--primary)' : 'var(--border)',
                    color: '#FFFFFF',
                  }}
                >
                  {done && <Check className="w-3.5 h-3.5" strokeWidth={2.75} />}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Mood quick-pick */}
      <section className="ys-card p-4 space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold" style={{color: 'var(--text)'}}>
            {t.mood}
          </h2>
          {day?.mood && (
            <span className="text-xs" style={{color: 'var(--text-muted)'}}>
              {fmtNum(day.mood, bn)} · {t.moodLabels[day.mood - 1]}
            </span>
          )}
        </div>
        <div className="grid grid-cols-5 gap-2">
          {MOOD_ICONS.map((Icon, idx) => {
            const val = idx + 1;
            const active = day?.mood === val;
            return (
              <button
                key={val}
                type="button"
                onClick={() => onSetMood(val)}
                aria-label={`Mood ${val}: ${t.moodLabels[idx]}`}
                className="min-h-[48px] rounded-xl border flex flex-col items-center justify-center gap-0.5 transition-colors"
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
      </section>

      {/* Top 3 tasks */}
      <section className="ys-card p-4 space-y-2">
        <h2 className="text-sm font-semibold" style={{color: 'var(--text)'}}>
          {t.topTasks}
        </h2>
        {displayTasks.length === 0 ? (
          <p className="text-sm py-2" style={{color: 'var(--text-muted)'}}>
            {t.noTasks}
          </p>
        ) : (
          <div className="divide-y" style={{borderColor: 'var(--border)'}}>
            {displayTasks.map((task) => (
              <button
                key={task.id}
                type="button"
                onClick={() => onToggleTask(task.id)}
                className="w-full min-h-[48px] py-2 flex items-center gap-3 text-left"
              >
                <span
                  className="w-5 h-5 rounded-full border flex items-center justify-center shrink-0"
                  style={{
                    backgroundColor: task.completed ? 'var(--success)' : 'transparent',
                    borderColor: task.completed ? 'var(--success)' : 'var(--border)',
                    color: '#FFFFFF',
                  }}
                >
                  {task.completed && <Check className="w-3.5 h-3.5" strokeWidth={2.75} />}
                </span>
                <span
                  className={`text-sm font-medium ${task.completed ? 'line-through opacity-55' : ''}`}
                  style={{color: 'var(--text)'}}
                >
                  {task.title}
                </span>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* End-of-day Result Card */}
      <section className="ys-card p-4 space-y-3">
        <button
          type="button"
          onClick={() => setShowScoreMath((v) => !v)}
          className="w-full min-h-[40px] flex items-center justify-between gap-2 text-left"
        >
          <div>
            <div className="text-sm font-semibold" style={{color: 'var(--text)'}}>
              {t.dayScore}:{' '}
              <span className="ys-num" style={{color: 'var(--primary)'}}>
                {fmtNum(score.total, bn)} / {fmtNum(100, bn)}
              </span>{' '}
              <span className="text-xs font-medium" style={{color: scoreColor}}>
                · {lang === 'bn' ? score.labelBn : score.labelEn}
              </span>
            </div>
            <p className="text-xs mt-0.5" style={{color: 'var(--text-muted)'}}>
              {lang === 'bn' ? score.feedbackBn : score.feedbackEn}
            </p>
          </div>
          {showScoreMath ? (
            <ChevronUp className="w-4 h-4 shrink-0" style={{color: 'var(--text-muted)'}} />
          ) : (
            <ChevronDown className="w-4 h-4 shrink-0" style={{color: 'var(--text-muted)'}} />
          )}
        </button>

        {showScoreMath && (
          <div className="pt-3 border-t space-y-2 text-xs ys-num" style={{borderColor: 'var(--border)', color: 'var(--text-muted)'}}>
            {score.components.filter((c) => c.active).map((c) => (
              <div key={c.key} className="flex justify-between">
                <span>
                  {lang === 'bn' ? c.labelBn : c.labelEn} ({fmtNum(c.weight, bn)}%)
                </span>
                <span style={{color: 'var(--text)'}}>{c.actualText} / {c.targetText}</span>
              </div>
            ))}
          </div>
        )}

        {onOpenDayResult && (
          <button
            type="button"
            onClick={onOpenDayResult}
            className="ys-btn-primary w-full min-h-[46px] text-sm font-medium inline-flex items-center justify-center gap-1.5"
          >
            <span>{lang === 'bn' ? 'দিনের সম্পূর্ণ ফলাফল দেখুন' : 'See day result'}</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        )}
      </section>
    </div>
  );
};
