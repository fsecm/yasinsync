import type {
  AppSettings,
  DayLog,
  DayScoreBreakdown,
  ExpenseEntry,
  PlannedTask,
  ScoreComponent,
  ScoreWeights,
  StreakResult,
  StudySession,
} from '../types';
import {addDays} from './i18n';

export const DEFAULT_SCORE_WEIGHTS: ScoreWeights = {
  plannedTasks: 35,
  cyber: 20,
  research: 10,
  english: 10,
  gym: 10,
  spending: 10,
  sleep: 5,
};

export function resolveScoreWeights(settings: AppSettings): ScoreWeights {
  return {
    ...DEFAULT_SCORE_WEIGHTS,
    ...(settings.scoreWeights ?? {}),
  };
}

/**
 * Computes effective daily spending limit for a date:
 * 1. Uses the day's saved `budget` override if set, otherwise `settings.dailyLimitBDT`.
 * 2. If `rolloverEnabled` is true, adds yesterday's unspent BDT (capped at 1x default daily limit).
 */
export function getEffectiveLimit(
  dateISO: string,
  settings: AppSettings,
  expenses: ExpenseEntry[],
  days?: Record<string, DayLog>
): {limit: number; baseBudget: number; rolloverDelta: number} {
  const dayBudget = days?.[dateISO]?.budget;
  const baseBudget =
    typeof dayBudget === 'number' && dayBudget > 0 ? dayBudget : settings.dailyLimitBDT;

  if (!settings.rolloverEnabled) {
    return {limit: baseBudget, baseBudget, rolloverDelta: 0};
  }
  const yesterday = addDays(dateISO, -1);
  const yBudget =
    typeof days?.[yesterday]?.budget === 'number' && (days?.[yesterday]?.budget ?? 0) > 0
      ? (days![yesterday].budget as number)
      : settings.dailyLimitBDT;
  const ySpent = expenses
    .filter((e) => e.date === yesterday)
    .reduce((sum, e) => sum + e.amount, 0);
  const diff = Math.max(0, yBudget - ySpent);
  const capped = Math.min(diff, settings.dailyLimitBDT);
  return {limit: baseBudget + capped, baseBudget, rolloverDelta: capped};
}

/**
 * Weighted Day Score (0-100) with fair weight redistribution:
 * Default weights: planned tasks 35%, Cyber 20%, Research 10%, English 10%,
 * Gym/walk 10%, Spending within limit 10%, Sleep 5%.
 * If an area has no target/plan that day, its weight redistributes across active areas.
 */
export function computeDayScore(
  dateISO: string,
  day: DayLog | undefined,
  expenses: ExpenseEntry[],
  studySessions: StudySession[],
  settings: AppSettings,
  plannedTasks: PlannedTask[] = [],
  allDays?: Record<string, DayLog>
): DayScoreBreakdown {
  const weights = resolveScoreWeights(settings);
  const habits = day?.habits ?? {gym: false, sleep: false, water: false, reading: false};
  const habitsTotal = 4;
  const habitsDone = [habits.gym, habits.sleep, habits.water, habits.reading].filter(Boolean).length;

  const dayPlans = plannedTasks.filter((p) => p.date === dateISO);
  const planTotal = dayPlans.length;
  const planDone = dayPlans.filter((p) => p.completed).length;

  const areaMinutes = (area: 'Cyber' | 'Research' | 'English') =>
    studySessions
      .filter((s) => s.date === dateISO && s.area === area)
      .reduce((sum, s) => sum + s.minutes, 0);

  const cyberMin = areaMinutes('Cyber');
  const researchMin = areaMinutes('Research');
  const englishMin = areaMinutes('English');
  const studyMinutes = cyberMin + researchMin + englishMin;

  const cyberTarget = settings.cyberTargetMinutes ?? 0;
  const researchTarget = settings.researchTargetMinutes ?? 0;
  const englishTarget = settings.englishTargetMinutes ?? 0;
  const studyTarget = cyberTarget + researchTarget + englishTarget;

  const spent = expenses
    .filter((e) => e.date === dateISO)
    .reduce((sum, e) => sum + e.amount, 0);
  const daysMap = allDays ?? (day ? {[dateISO]: day} : undefined);
  const {limit: effectiveLimit} = getEffectiveLimit(dateISO, settings, expenses, daysMap);

  const spendRatio =
    effectiveLimit <= 0
      ? 1
      : spent <= effectiveLimit
        ? 1
        : Math.max(0, 1 - Math.min(1, (spent - effectiveLimit) / effectiveLimit));

  const sleepDone = habits.sleep || Boolean(day?.bedTime && day?.wakeTime);

  const rawItems: Array<{
    key: keyof ScoreWeights;
    labelEn: string;
    labelBn: string;
    active: boolean;
    baseWeight: number;
    ratio: number;
    actualText: string;
    targetText: string;
  }> = [
    {
      key: 'plannedTasks',
      labelEn: 'Planned tasks',
      labelBn: 'পরিকল্পিত কাজ',
      active: planTotal > 0,
      baseWeight: Math.max(0, weights.plannedTasks),
      ratio: planTotal > 0 ? planDone / planTotal : 0,
      actualText: `${planDone}`,
      targetText: `${planTotal}`,
    },
    {
      key: 'cyber',
      labelEn: 'Cyber',
      labelBn: 'সাইবার',
      active: cyberTarget > 0 || cyberMin > 0,
      baseWeight: Math.max(0, weights.cyber),
      ratio: cyberTarget > 0 ? Math.min(1, cyberMin / cyberTarget) : cyberMin > 0 ? 1 : 0,
      actualText: `${cyberMin}m`,
      targetText: `${cyberTarget}m`,
    },
    {
      key: 'research',
      labelEn: 'Research',
      labelBn: 'রিসার্চ',
      active: researchTarget > 0 || researchMin > 0,
      baseWeight: Math.max(0, weights.research),
      ratio: researchTarget > 0 ? Math.min(1, researchMin / researchTarget) : researchMin > 0 ? 1 : 0,
      actualText: `${researchMin}m`,
      targetText: `${researchTarget}m`,
    },
    {
      key: 'english',
      labelEn: 'English',
      labelBn: 'ইংরেজি',
      active: englishTarget > 0 || englishMin > 0,
      baseWeight: Math.max(0, weights.english),
      ratio: englishTarget > 0 ? Math.min(1, englishMin / englishTarget) : englishMin > 0 ? 1 : 0,
      actualText: `${englishMin}m`,
      targetText: `${englishTarget}m`,
    },
    {
      key: 'gym',
      labelEn: 'Gym / walk',
      labelBn: 'জিম / হাঁটা',
      active: true,
      baseWeight: Math.max(0, weights.gym),
      ratio: habits.gym ? 1 : 0,
      actualText: habits.gym ? 'Done' : 'Not yet',
      targetText: '1',
    },
    {
      key: 'spending',
      labelEn: 'Spending',
      labelBn: 'খরচ',
      active: effectiveLimit > 0 || spent > 0,
      baseWeight: Math.max(0, weights.spending),
      ratio: spendRatio,
      actualText: `${Math.round(spent)}`,
      targetText: `${Math.round(effectiveLimit)}`,
    },
    {
      key: 'sleep',
      labelEn: 'Sleep',
      labelBn: 'ঘুম',
      active: true,
      baseWeight: Math.max(0, weights.sleep),
      ratio: sleepDone ? 1 : 0,
      actualText: sleepDone ? 'Logged' : 'Not yet',
      targetText: '1',
    },
  ];

  const activeWeightSum = rawItems
    .filter((i) => i.active)
    .reduce((sum, i) => sum + i.baseWeight, 0);

  const hasAnySignal =
    planTotal > 0 ||
    studyMinutes > 0 ||
    spent > 0 ||
    habitsDone > 0 ||
    Boolean(day?.bedTime && day?.wakeTime);

  const components: ScoreComponent[] = rawItems.map((i) => {
    const redistributed =
      i.active && activeWeightSum > 0 ? (i.baseWeight / activeWeightSum) * 100 : 0;
    return {
      key: i.key,
      labelEn: i.labelEn,
      labelBn: i.labelBn,
      active: i.active,
      weight: Math.round(redistributed),
      ratio: i.ratio,
      actualText: i.actualText,
      targetText: i.targetText,
    };
  });

  const total = !hasAnySignal || activeWeightSum <= 0
    ? 0
    : Math.max(
        0,
        Math.min(
          100,
          Math.round(
            rawItems
              .filter((i) => i.active)
              .reduce((sum, i) => sum + i.ratio * ((i.baseWeight / activeWeightSum) * 100), 0)
          )
        )
      );

  const labelEn: DayScoreBreakdown['labelEn'] =
    total >= 80 ? 'Excellent' : total >= 60 ? 'Good' : total >= 40 ? 'Okay' : 'Rough day';
  const labelBn =
    total >= 80 ? 'চমৎকার' : total >= 60 ? 'ভালো' : total >= 40 ? 'মোটামুটি' : 'কঠিন দিন';

  const activeComps = components.filter((c) => c.active);
  const best = [...activeComps].sort((a, b) => b.ratio - a.ratio)[0];
  const weakest = [...activeComps].sort((a, b) => a.ratio - b.ratio)[0];

  const wentWellEn =
    best && best.ratio >= 0.6
      ? `${best.labelEn} went well (${best.actualText} / ${best.targetText}).`
      : 'You showed up today and checked in with yourself.';
  const wentWellBn =
    best && best.ratio >= 0.6
      ? `${best.labelBn} সুন্দর হয়েছে (${best.actualText} / ${best.targetText})।`
      : 'আজ আপনি নিজের খোঁজ নিয়েছেন — এটাই ভালো শুরু।';

  const improveEn =
    weakest && weakest.ratio < 0.8
      ? `Tomorrow, give one focused push to ${weakest.labelEn.toLowerCase()} (${weakest.actualText} vs ${weakest.targetText}).`
      : 'Keep the same calm pace tomorrow.';
  const improveBn =
    weakest && weakest.ratio < 0.8
      ? `কাল ${weakest.labelBn}-এ একটু মনোযোগ দিন (${weakest.actualText} / ${weakest.targetText})।`
      : 'কালও একই শান্ত ছন্দ ধরে রাখুন।';

  const feedbackEn =
    total >= 80
      ? 'Strong, calm day. Your plan came together well.'
      : total >= 60
        ? 'Solid progress today. Rest well and keep tomorrow simple.'
        : total >= 40
          ? 'A steady start. One small win tomorrow lifts the week.'
          : 'A lighter day, and that is okay. Tomorrow is a fresh reset.';
  const feedbackBn =
    total >= 80
      ? 'শান্ত ও দারুণ একটি দিন। পরিকল্পনা সুন্দরভাবে সম্পন্ন হয়েছে।'
      : total >= 60
        ? 'ভালো অগ্রগতি হয়েছে। ভালো বিশ্রাম নিন, কাল সহজভাবে শুরু করুন।'
        : total >= 40
          ? 'ভালো শুরু হয়েছে। কাল একটি ছোট লক্ষ্য পুরো সপ্তাহ ভালো করবে।'
          : 'আজ একটু হালকা গেছে, সমস্যা নেই। কাল নতুন করে শুরু।';

  // Legacy-friendly sub-points for compact summary display
  const habitsPts = Math.round((habitsDone / habitsTotal) * 40);
  const studyPts = studyTarget > 0 ? Math.round(Math.min(1, studyMinutes / studyTarget) * 35) : 0;
  const spendingPts = Math.round(spendRatio * 25);

  return {
    habitsDone,
    habitsTotal,
    habitsPts,
    studyMinutes,
    studyTarget,
    studyPts,
    spent,
    effectiveLimit,
    spendingPts,
    planDone,
    planTotal,
    total,
    labelEn,
    labelBn,
    feedbackEn,
    feedbackBn,
    wentWellEn,
    wentWellBn,
    improveEn,
    improveBn,
    components,
  };
}

/**
 * "Never miss twice" streak: a day counts if score > 50.
 */
export function computeOverallStreak(
  todayISO: string,
  days: Record<string, DayLog>,
  expenses: ExpenseEntry[],
  studySessions: StudySession[],
  settings: AppSettings,
  plannedTasks: PlannedTask[] = [],
  lookback = 30
): StreakResult {
  const isGood = (iso: string) =>
    computeDayScore(iso, days[iso], expenses, studySessions, settings, plannedTasks, days).total > 50;

  let best = 0;
  let running = 0;
  let missed = 0;
  for (let i = lookback; i >= 0; i--) {
    const iso = addDays(todayISO, -i);
    if (isGood(iso)) {
      running++;
      missed = 0;
      if (running > best) best = running;
    } else if (running > 0) {
      missed++;
      if (missed >= 2) {
        running = 0;
        missed = 0;
      }
    }
  }

  const goodToday = isGood(todayISO);
  let current = goodToday ? 1 : 0;
  let backMisses = 0;
  let missedYesterday = false;

  for (let i = 1; i <= lookback; i++) {
    const iso = addDays(todayISO, -i);
    if (isGood(iso)) {
      current++;
      backMisses = 0;
    } else {
      backMisses++;
      if (i === 1) missedYesterday = true;
      if (backMisses >= 2) break;
    }
  }

  let status: StreakResult['status'] = 'active';
  if (!goodToday && current > 0 && missedYesterday) status = 'grace';
  else if (current === 0) status = 'reset';

  return {current, best: Math.max(best, current), status};
}

export function computeAreaStreak(
  todayISO: string,
  studySessions: StudySession[],
  area: 'Research' | 'English',
  lookback = 90
): number {
  const activeDates = new Set(
    studySessions.filter((s) => s.area === area && s.minutes > 0).map((s) => s.date)
  );
  let longest = 0;
  let cur = 0;
  for (let i = lookback; i >= 0; i--) {
    const iso = addDays(todayISO, -i);
    if (activeDates.has(iso)) {
      cur++;
      if (cur > longest) longest = cur;
    } else {
      cur = 0;
    }
  }
  return longest;
}

export function computeCurrentAreaStreak(
  todayISO: string,
  studySessions: StudySession[],
  area: 'Research' | 'English'
): number {
  const activeDates = new Set(
    studySessions.filter((s) => s.area === area && s.minutes > 0).map((s) => s.date)
  );
  let streak = 0;
  let start = activeDates.has(todayISO) ? 0 : 1;
  for (let i = start; i < 90; i++) {
    const iso = addDays(todayISO, -i);
    if (activeDates.has(iso)) streak++;
    else break;
  }
  return streak;
}
