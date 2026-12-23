import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  Briefcase,
  Check,
  Cloud,
  CloudRain,
  Dumbbell,
  ExternalLink,
  HeartHandshake,
  Minus,
  Moon,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Scissors,
  ShieldCheck,
  Sparkles,
  Sun,
  Sunrise,
  Trash2,
  Droplets,
} from 'lucide-react';
import type {
  AppSettings,
  CareerMilestone,
  DailyHabits,
  DayLog,
  GroomingChecklist,
  JobApplication,
  PortfolioItem,
  UrgeLogEntry,
  WeightEntry,
  WorkoutEntry,
} from '../types';
import {addDays, fmtNum, fmtShortDate, parseISO, T} from '../utils/i18n';

type GrowthSection = 'self' | 'gym' | 'career';

interface GrowthViewProps {
  todayISO: string;
  settings: AppSettings;
  day: DayLog | undefined;
  workouts: WorkoutEntry[];
  weights: WeightEntry[];
  urges: UrgeLogEntry[];
  careerMilestones: CareerMilestone[];
  portfolio: PortfolioItem[];
  applications: JobApplication[];
  jobSkillsText: string;
  onToggleHabit: (key: keyof DailyHabits) => void;
  onSetMood: (mood: number, note?: string) => void;
  onUpdateSleep: (bedTime: string, wakeTime: string) => void;
  onSetWaterGlasses: (glasses: number) => void;
  onToggleGrooming: (key: keyof GroomingChecklist) => void;
  onMarkHaircutToday: () => void;
  onSetWorkoutNote: (note: string) => void;
  onAddWorkout: (entry: Omit<WorkoutEntry, 'id' | 'createdAt'>) => void;
  onDeleteWorkout: (id: string) => void;
  onAddWeight: (date: string, kg: number) => void;
  onLogUrge: (resisted: boolean, action: string) => void;
  onAddCareerMilestone: (title: string, targetDate: string) => void;
  onCycleMilestoneStatus: (id: string) => void;
  onAddPortfolioItem: (item: Omit<PortfolioItem, 'id'>) => void;
  onAddApplication: (app: Omit<JobApplication, 'id'>) => void;
  onSaveJobSkillsText: (text: string) => void;
  registerSubSheetClose?: (closer: (() => void) | null) => void;
  onPushHistory?: () => void;
}

const MOOD_ICONS = [CloudRain, Cloud, Minus, Sun, Sunrise];
const REPLACEMENTS_EN = ['Walk 5 min', 'Drink water', '10 min study'];
const REPLACEMENTS_BN = ['৫ মিনিট হাঁটুন', 'পানি পান করুন', '১০ মিনিট পড়া'];

function computeSleepDuration(bed: string, wake: string): string {
  if (!bed || !wake) return '—';
  const [bh, bm] = bed.split(':').map(Number);
  const [wh, wm] = wake.split(':').map(Number);
  if ([bh, bm, wh, wm].some((n) => Number.isNaN(n))) return '—';
  let mins = wh * 60 + wm - (bh * 60 + bm);
  if (mins <= 0) mins += 1440;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${h}h ${m}m`;
}

function daysBetweenISO(fromISO: string, toISO: string): number {
  const a = parseISO(fromISO).getTime();
  const b = parseISO(toISO).getTime();
  return Math.floor((b - a) / 86400000);
}

function safeExternalUrl(raw: string): string | null {
  try {
    const u = new URL(raw.trim());
    if (u.protocol === 'https:' || u.protocol === 'http:') return u.toString();
    return null;
  } catch {
    return null;
  }
}

export const GrowthView: React.FC<GrowthViewProps> = ({
  todayISO,
  settings,
  day,
  workouts,
  weights,
  urges,
  careerMilestones,
  portfolio,
  applications,
  jobSkillsText,
  onToggleHabit,
  onSetMood,
  onUpdateSleep,
  onSetWaterGlasses,
  onToggleGrooming,
  onMarkHaircutToday,
  onSetWorkoutNote,
  onAddWorkout,
  onDeleteWorkout,
  onAddWeight,
  onLogUrge,
  onAddCareerMilestone,
  onCycleMilestoneStatus,
  onAddPortfolioItem,
  onAddApplication,
  onSaveJobSkillsText,
  registerSubSheetClose,
  onPushHistory,
}) => {
  const {language: lang, banglaDigits: bn} = settings;
  const t = T[lang];

  const [section, setSection] = useState<GrowthSection>('self');

  // Self state
  const [bedTime, setBedTime] = useState(day?.bedTime ?? '23:30');
  const [wakeTime, setWakeTime] = useState(day?.wakeTime ?? '07:00');
  const [sleepSaved, setSleepSaved] = useState(false);
  const [moodNote, setMoodNote] = useState(day?.note ?? '');
  const [moodNoteSaved, setMoodNoteSaved] = useState(false);

  // Urge timer sheet & breathing sheet
  const [urgeOpen, setUrgeOpen] = useState(false);
  const [urgeSeconds, setUrgeSeconds] = useState(600);
  const [urgeRunning, setUrgeRunning] = useState(false);
  const [urgeAction, setUrgeAction] = useState(REPLACEMENTS_EN[1]);
  const [breathOpen, setBreathOpen] = useState(false);
  const [breathPhase, setBreathPhase] = useState<'inhale' | 'hold' | 'exhale'>('inhale');

  // Gym state
  const [workoutNote, setWorkoutNote] = useState(day?.workoutNote ?? '');
  const [workoutNoteSaved, setWorkoutNoteSaved] = useState(false);
  const [exercise, setExercise] = useState('');
  const [sets, setSets] = useState('3');
  const [reps, setReps] = useState('12');
  const [weightKg, setWeightKg] = useState('0');
  const [bodyWeightInput, setBodyWeightInput] = useState(
    weights.length > 0 ? String(weights[weights.length - 1].kg) : ''
  );

  // Career state
  const [msTitle, setMsTitle] = useState('');
  const [msDate, setMsDate] = useState(addDays(todayISO, 30));
  const [pfTitle, setPfTitle] = useState('');
  const [pfType, setPfType] = useState<PortfolioItem['type']>('GitHub');
  const [pfUrl, setPfUrl] = useState('');
  const [pfError, setPfError] = useState('');
  const [appCompany, setAppCompany] = useState('');
  const [appRole, setAppRole] = useState('');
  const [appStatus, setAppStatus] = useState<JobApplication['status']>('Applied');
  const [appFollowUp, setAppFollowUp] = useState('');
  const [skillsDraft, setSkillsDraft] = useState(jobSkillsText);
  const [skillsSaved, setSkillsSaved] = useState(false);

  const urgeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setBedTime(day?.bedTime ?? '23:30');
    setWakeTime(day?.wakeTime ?? '07:00');
    setMoodNote(day?.note ?? '');
    setWorkoutNote(day?.workoutNote ?? '');
  }, [day?.bedTime, day?.wakeTime, day?.note, day?.workoutNote]);

  useEffect(() => {
    setSkillsDraft(jobSkillsText);
  }, [jobSkillsText]);

  // Register sub-sheet close handler for Android hardware/gesture Back button
  useEffect(() => {
    if (!registerSubSheetClose) return;
    if (urgeOpen) {
      registerSubSheetClose(() => {
        setUrgeRunning(false);
        setUrgeOpen(false);
      });
    } else if (breathOpen) {
      registerSubSheetClose(() => setBreathOpen(false));
    } else {
      registerSubSheetClose(null);
    }
    return () => {
      registerSubSheetClose(null);
    };
  }, [urgeOpen, breathOpen, registerSubSheetClose]);

  // 10-min urge countdown
  useEffect(() => {
    if (!urgeRunning || urgeSeconds <= 0) {
      if (urgeTimerRef.current) window.clearInterval(urgeTimerRef.current);
      if (urgeSeconds <= 0) setUrgeRunning(false);
      return;
    }
    urgeTimerRef.current = window.setInterval(() => {
      setUrgeSeconds((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => {
      if (urgeTimerRef.current) window.clearInterval(urgeTimerRef.current);
    };
  }, [urgeRunning, urgeSeconds]);

  // Calm 4-4-4 breathing phase cycle when support sheet is open
  useEffect(() => {
    if (!breathOpen) return;
    const seq: Array<'inhale' | 'hold' | 'exhale'> = ['inhale', 'hold', 'exhale'];
    let idx = 0;
    setBreathPhase('inhale');
    const id = window.setInterval(() => {
      idx = (idx + 1) % 3;
      setBreathPhase(seq[idx]);
    }, 4000);
    return () => window.clearInterval(id);
  }, [breathOpen]);

  const waterGlasses = day?.waterGlasses ?? 0;
  const waterPct = Math.min(100, Math.round((waterGlasses / 8) * 100));
  const grooming: GroomingChecklist = day?.grooming ?? {
    shower: false,
    skincare: false,
    cleanClothes: false,
  };
  const haircutDays = settings.lastHaircutDate
    ? Math.max(0, daysBetweenISO(settings.lastHaircutDate, todayISO))
    : null;

  // Weekly urge summary (last 7 days, factual counts only)
  const weeklyUrges = useMemo(() => {
    const cutoff = addDays(todayISO, -6);
    const list = urges.filter((u) => u.date >= cutoff && u.date <= todayISO);
    return {
      resisted: list.filter((u) => u.resisted).length,
      gaveIn: list.filter((u) => !u.resisted).length,
    };
  }, [urges, todayISO]);

  // Weight chart scaling
  const recentWeights = weights.slice(-7);
  const weightRange = useMemo(() => {
    if (recentWeights.length === 0) return {min: 60, max: 70};
    const vals = recentWeights.map((w) => w.kg);
    const min = Math.floor(Math.min(...vals) - 1);
    const max = Math.ceil(Math.max(...vals) + 1);
    return {min, max: Math.max(min + 1, max)};
  }, [recentWeights]);

  // Top skills parsed from pasted job posts
  const topSkills = useMemo(() => {
    const counts = new Map<string, {label: string; count: number}>();
    skillsDraft
      .split(/[\n,;]+/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 2 && s.length <= 36)
      .forEach((raw) => {
        const key = raw.toLowerCase();
        const prev = counts.get(key);
        if (prev) prev.count += 1;
        else counts.set(key, {label: raw, count: 1});
      });
    return Array.from(counts.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);
  }, [skillsDraft]);
  const maxSkillCount = topSkills[0]?.count ?? 1;

  const openUrgeModal = () => {
    onPushHistory?.();
    setUrgeSeconds(600);
    setUrgeRunning(false);
    setUrgeOpen(true);
  };

  const openBreathModal = () => {
    onPushHistory?.();
    setBreathOpen(true);
  };

  const handleSaveSleep = () => {
    onUpdateSleep(bedTime, wakeTime);
    setSleepSaved(true);
    window.setTimeout(() => setSleepSaved(false), 1800);
  };

  const handleSaveMoodNote = () => {
    onSetMood(day?.mood ?? 3, moodNote.trim());
    setMoodNoteSaved(true);
    window.setTimeout(() => setMoodNoteSaved(false), 1800);
  };

  const handleSaveWorkoutNote = () => {
    onSetWorkoutNote(workoutNote.trim());
    setWorkoutNoteSaved(true);
    window.setTimeout(() => setWorkoutNoteSaved(false), 1800);
  };

  const handleAddWorkoutSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = exercise.trim();
    if (!clean) return;
    onAddWorkout({
      date: todayISO,
      exercise: clean,
      sets: Math.max(1, Number(sets) || 1),
      reps: Math.max(1, Number(reps) || 1),
      weightKg: Math.max(0, Number(weightKg) || 0),
    });
    setExercise('');
  };

  const handleAddWeightSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const kg = Number(bodyWeightInput);
    if (!Number.isFinite(kg) || kg < 20 || kg > 250) return;
    onAddWeight(todayISO, kg);
  };

  const handleAddMilestone = (e: React.FormEvent) => {
    e.preventDefault();
    if (!msTitle.trim() || !msDate) return;
    onAddCareerMilestone(msTitle.trim(), msDate);
    setMsTitle('');
  };

  const handleAddPortfolio = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pfTitle.trim()) return;
    const valid = safeExternalUrl(pfUrl);
    if (!valid) {
      setPfError(lang === 'bn' ? 'সঠিক https:// লিংক দিন।' : 'Enter a valid http(s) URL.');
      return;
    }
    setPfError('');
    onAddPortfolioItem({title: pfTitle.trim(), type: pfType, url: valid});
    setPfTitle('');
    setPfUrl('');
  };

  const handleAddApp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!appCompany.trim() || !appRole.trim()) return;
    onAddApplication({
      company: appCompany.trim(),
      role: appRole.trim(),
      date: todayISO,
      status: appStatus,
      followUp: appFollowUp || undefined,
    });
    setAppCompany('');
    setAppRole('');
    setAppFollowUp('');
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${fmtNum(String(m).padStart(2, '0'), bn)}:${fmtNum(String(s).padStart(2, '0'), bn)}`;
  };

  const statusMeta = (status: CareerMilestone['status']) => {
    if (status === 'done') {
      return {
        label: lang === 'bn' ? 'সম্পন্ন' : 'Done',
        color: 'var(--success)',
      };
    }
    if (status === 'in_progress') {
      return {
        label: lang === 'bn' ? 'চলমান' : 'In progress',
        color: 'var(--primary)',
      };
    }
    return {
      label: lang === 'bn' ? 'শুরু হয়নি' : 'Not started',
      color: 'var(--text-muted)',
    };
  };

  const breathLabel =
    breathPhase === 'inhale'
      ? lang === 'bn'
        ? 'ধীরে শ্বাস নিন (৪ সেকেন্ড)'
        : 'Breathe in slowly (4s)'
      : breathPhase === 'hold'
        ? lang === 'bn'
          ? 'হালকা ধরে রাখুন (৪ সেকেন্ড)'
          : 'Hold gently (4s)'
        : lang === 'bn'
          ? 'ধীরে শ্বাস ছাড়ুন (৪ সেকেন্ড)'
          : 'Exhale slowly (4s)';

  const replacementChoices = lang === 'bn' ? REPLACEMENTS_BN : REPLACEMENTS_EN;

  return (
    <div className="space-y-4">
      {/* Top segmented control: Self | Gym | Career */}
      <div
        role="tablist"
        aria-label={lang === 'bn' ? 'গ্রোথ বিভাগ' : 'Growth sections'}
        className="grid grid-cols-3 gap-1 p-1 rounded-2xl border"
        style={{backgroundColor: 'var(--surface)', borderColor: 'var(--border)'}}
      >
        {(
          [
            {id: 'self', label: lang === 'bn' ? 'নিজেকে গড়া' : 'Self', Icon: Sparkles},
            {id: 'gym', label: lang === 'bn' ? 'জিম' : 'Gym', Icon: Dumbbell},
            {id: 'career', label: lang === 'bn' ? 'ক্যারিয়ার' : 'Career', Icon: Briefcase},
          ] as Array<{id: GrowthSection; label: string; Icon: React.ComponentType<{className?: string}>}>
        ).map(({id, label, Icon}) => {
          const active = section === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSection(id)}
              className="min-h-[44px] rounded-xl flex items-center justify-center gap-1.5 text-sm font-medium transition-colors"
              style={{
                backgroundColor: active ? 'var(--primary-soft)' : 'transparent',
                color: active ? 'var(--primary)' : 'var(--text-muted)',
              }}
            >
              <Icon className="w-4 h-4" />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      {/* ========================= SELF ========================= */}
      {section === 'self' && (
        <div className="space-y-4">
          {/* Sleep */}
          <section className="ys-card p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Moon className="w-4 h-4" style={{color: 'var(--primary)'}} />
                <h2 className="text-sm font-semibold" style={{color: 'var(--text)'}}>
                  {lang === 'bn' ? 'ঘুমের সময়' : 'Sleep'}
                </h2>
              </div>
              <span className="text-sm font-semibold ys-num" style={{color: 'var(--primary)'}}>
                {fmtNum(computeSleepDuration(bedTime, wakeTime), bn)}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1">
                <span className="text-xs" style={{color: 'var(--text-muted)'}}>
                  {lang === 'bn' ? 'ঘুমানোর সময়' : 'Bed time'}
                </span>
                <input
                  type="time"
                  value={bedTime}
                  onChange={(e) => setBedTime(e.target.value)}
                  className="ys-input ys-num w-full min-h-[48px] px-3 text-sm"
                />
              </label>
              <label className="space-y-1">
                <span className="text-xs" style={{color: 'var(--text-muted)'}}>
                  {lang === 'bn' ? 'ওঠার সময়' : 'Wake time'}
                </span>
                <input
                  type="time"
                  value={wakeTime}
                  onChange={(e) => setWakeTime(e.target.value)}
                  className="ys-input ys-num w-full min-h-[48px] px-3 text-sm"
                />
              </label>
            </div>
            <button
              type="button"
              onClick={handleSaveSleep}
              className="ys-btn-primary w-full min-h-[48px] text-sm font-medium flex items-center justify-center gap-2"
            >
              {sleepSaved && <Check className="w-4 h-4" />}
              <span>
                {sleepSaved
                  ? lang === 'bn'
                    ? 'সংরক্ষিত হয়েছে'
                    : 'Sleep saved'
                  : lang === 'bn'
                    ? 'ঘুম সংরক্ষণ করুন'
                    : 'Save sleep'}
              </span>
            </button>
          </section>

          {/* Water */}
          <section className="ys-card p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Droplets className="w-4 h-4" style={{color: 'var(--primary)'}} />
                <h2 className="text-sm font-semibold" style={{color: 'var(--text)'}}>
                  {lang === 'bn' ? 'পানি' : 'Water'}
                </h2>
              </div>
              <span className="text-sm font-semibold ys-num" style={{color: 'var(--text)'}}>
                {fmtNum(waterGlasses, bn)} / {fmtNum(8, bn)}{' '}
                <span className="font-normal" style={{color: 'var(--text-muted)'}}>
                  {lang === 'bn' ? 'গ্লাস' : 'glasses'}
                </span>
              </span>
            </div>
            <div className="h-2 w-full rounded-full overflow-hidden" style={{backgroundColor: 'var(--surface-subtle)'}}>
              <div
                className="h-full rounded-full ys-bar-fill"
                style={{
                  width: `${waterPct}%`,
                  backgroundColor: waterGlasses >= 8 ? 'var(--success)' : 'var(--primary)',
                }}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => onSetWaterGlasses(waterGlasses - 1)}
                aria-label={lang === 'bn' ? 'এক গ্লাস কমান' : 'Remove one glass'}
                className="ys-btn-secondary min-h-[48px] flex items-center justify-center gap-1.5 text-sm font-medium"
              >
                <Minus className="w-4 h-4" />
                <span>{fmtNum(1, bn)}</span>
              </button>
              <button
                type="button"
                onClick={() => onSetWaterGlasses(waterGlasses + 1)}
                aria-label={lang === 'bn' ? 'এক গ্লাস বাড়ান' : 'Add one glass'}
                className="ys-btn-primary min-h-[48px] flex items-center justify-center gap-1.5 text-sm font-medium"
              >
                <Plus className="w-4 h-4" />
                <span>{fmtNum(1, bn)}</span>
              </button>
            </div>
          </section>

          {/* Grooming checklist */}
          <section className="ys-card p-4 space-y-3">
            <h2 className="text-sm font-semibold" style={{color: 'var(--text)'}}>
              {lang === 'bn' ? 'গ্রুমিং ও পরিচ্ছন্নতা' : 'Grooming checklist'}
            </h2>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  {key: 'shower', label: lang === 'bn' ? 'গোসল' : 'Shower'},
                  {key: 'skincare', label: lang === 'bn' ? 'স্কিনকেয়ার' : 'Skincare'},
                  {key: 'cleanClothes', label: lang === 'bn' ? 'পরিষ্কার পোশাক' : 'Clean clothes'},
                ] as Array<{key: keyof GroomingChecklist; label: string}>
              ).map((item) => {
                const done = grooming[item.key];
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => onToggleGrooming(item.key)}
                    aria-pressed={done}
                    className="min-h-[54px] px-2 py-2 rounded-xl border text-xs font-medium flex flex-col items-center justify-center gap-1 transition-colors"
                    style={{
                      backgroundColor: done ? 'var(--primary-soft)' : 'var(--surface-subtle)',
                      borderColor: done ? 'var(--primary)' : 'var(--border)',
                      color: done ? 'var(--primary)' : 'var(--text)',
                    }}
                  >
                    <Check className={`w-4 h-4 ${done ? 'opacity-100' : 'opacity-25'}`} />
                    <span className="text-center leading-tight">{item.label}</span>
                  </button>
                );
              })}
            </div>
            <div
              className="ys-surface-subtle p-3 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Scissors className="w-4 h-4 shrink-0" style={{color: 'var(--text-muted)'}} />
                <div className="min-w-0">
                  <p className="text-sm font-medium" style={{color: 'var(--text)'}}>
                    {haircutDays === null
                      ? lang === 'bn'
                        ? 'চুল কাটার হিসাব শুরু হয়নি'
                        : 'Haircut not logged yet'
                      : lang === 'bn'
                        ? `শেষ চুল কাটা: ${fmtNum(haircutDays, bn)} দিন আগে`
                        : `Last haircut: ${haircutDays} days ago`}
                  </p>
                  <p className="text-xs" style={{color: haircutDays !== null && haircutDays >= 21 ? 'var(--warning)' : 'var(--text-muted)'}}>
                    {haircutDays !== null && haircutDays >= 21
                      ? lang === 'bn'
                        ? '৩–৪ সপ্তাহ হয়ে গেছে — সময় পেলে কাটতে পারেন।'
                        : 'Around 3–4 weeks — good time for a trim.'
                      : lang === 'bn'
                        ? 'প্রতি ৩–৪ সপ্তাহে ট্রিমের লক্ষ্য'
                        : 'Suggested every 3–4 weeks'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onMarkHaircutToday}
                className="ys-btn-secondary shrink-0 min-h-[44px] px-3 text-xs font-medium"
              >
                {lang === 'bn' ? 'আজ কেটেছি' : 'Done today'}
              </button>
            </div>
          </section>

          {/* Mood 1-5 + note */}
          <section className="ys-card p-4 space-y-3">
            <h2 className="text-sm font-semibold" style={{color: 'var(--text)'}}>
              {t.mood}
            </h2>
            <div className="grid grid-cols-5 gap-2">
              {MOOD_ICONS.map((Icon, idx) => {
                const value = idx + 1;
                const active = day?.mood === value;
                return (
                  <button
                    key={value}
                    type="button"
                    onClick={() => onSetMood(value, moodNote.trim() || undefined)}
                    aria-pressed={active}
                    className="min-h-[56px] rounded-xl border flex flex-col items-center justify-center gap-1 transition-colors"
                    style={{
                      backgroundColor: active ? 'var(--primary-soft)' : 'var(--surface-subtle)',
                      borderColor: active ? 'var(--primary)' : 'var(--border)',
                      color: active ? 'var(--primary)' : 'var(--text-muted)',
                    }}
                  >
                    <Icon className="w-4 h-4" />
                    <span className="text-[11px] font-medium leading-none">
                      {t.moodLabels[idx]}
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={moodNote}
                onChange={(e) => setMoodNote(e.target.value)}
                placeholder={lang === 'bn' ? 'এক লাইনে আজকের অনুভূতি...' : 'One-line note about today...'}
                className="ys-input flex-1 min-h-[48px] px-3 text-sm"
              />
              <button
                type="button"
                onClick={handleSaveMoodNote}
                className="ys-btn-secondary min-h-[48px] px-4 text-sm font-medium shrink-0"
              >
                {moodNoteSaved ? <Check className="w-4 h-4" /> : t.save}
              </button>
            </div>
          </section>

          {/* 10-min Urge Timer */}
          <section className="ys-card p-4 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4" style={{color: 'var(--primary)'}} />
                <h2 className="text-sm font-semibold" style={{color: 'var(--text)'}}>
                  {lang === 'bn' ? '১০ মিনিটের আর্জ টাইমার' : '10-minute urge timer'}
                </h2>
              </div>
              <span className="text-xs ys-num" style={{color: 'var(--text-muted)'}}>
                {lang === 'bn' ? 'গত ৭ দিন' : 'Last 7 days'}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="ys-surface-subtle p-3">
                <p className="text-xs" style={{color: 'var(--text-muted)'}}>
                  {lang === 'bn' ? 'সামলে নিয়েছেন' : 'Resisted'}
                </p>
                <p className="text-xl font-semibold ys-num mt-0.5" style={{color: 'var(--success)'}}>
                  {fmtNum(weeklyUrges.resisted, bn)}
                </p>
              </div>
              <div className="ys-surface-subtle p-3">
                <p className="text-xs" style={{color: 'var(--text-muted)'}}>
                  {lang === 'bn' ? 'হয়ে গেছে' : 'Logged'}
                </p>
                <p className="text-xl font-semibold ys-num mt-0.5" style={{color: 'var(--text)'}}>
                  {fmtNum(weeklyUrges.gaveIn, bn)}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={openUrgeModal}
              className="ys-btn-primary w-full min-h-[48px] text-sm font-medium"
            >
              {lang === 'bn' ? '১০ মিনিট অপেক্ষা শুরু করুন' : 'Start 10-minute pause'}
            </button>
            <div className="pt-1 flex justify-center">
              <button
                type="button"
                onClick={openBreathModal}
                className="min-h-[40px] px-3 text-xs font-medium underline underline-offset-4 flex items-center gap-1.5"
                style={{color: 'var(--text-muted)'}}
              >
                <HeartHandshake className="w-3.5 h-3.5" />
                <span>{lang === 'bn' ? 'মন ভালো লাগছে না?' : 'Not doing well?'}</span>
              </button>
            </div>
          </section>
        </div>
      )}

      {/* ========================= GYM ========================= */}
      {section === 'gym' && (
        <div className="space-y-4">
          {/* Daily check-in + note */}
          <section className="ys-card p-4 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold" style={{color: 'var(--text)'}}>
                  {lang === 'bn' ? 'আজ কি জিম / ব্যায়াম করেছেন?' : 'Did I go today?'}
                </h2>
                <p className="text-xs mt-0.5" style={{color: 'var(--text-muted)'}}>
                  {day?.habits?.gym
                    ? lang === 'bn'
                      ? 'আজকের চেক-ইন সম্পন্ন হয়েছে।'
                      : 'Checked in for today.'
                    : lang === 'bn'
                      ? 'ছোট্ট হাঁটাও গণনা হয়।'
                      : 'Even a short walk counts.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onToggleHabit('gym')}
                aria-pressed={Boolean(day?.habits?.gym)}
                className={`min-h-[48px] px-4 rounded-xl text-sm font-medium flex items-center gap-2 shrink-0 ${
                  day?.habits?.gym ? 'ys-btn-primary' : 'ys-btn-secondary'
                }`}
              >
                <Check className="w-4 h-4" />
                <span>
                  {day?.habits?.gym
                    ? lang === 'bn'
                      ? 'হ্যাঁ'
                      : 'Done'
                    : lang === 'bn'
                      ? 'মার্ক করুন'
                      : 'Check in'}
                </span>
              </button>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={workoutNote}
                onChange={(e) => setWorkoutNote(e.target.value)}
                placeholder={lang === 'bn' ? 'আজকের ওয়ার্কআউট নোট...' : 'Workout note (e.g. felt energetic)...'}
                className="ys-input flex-1 min-h-[48px] px-3 text-sm"
              />
              <button
                type="button"
                onClick={handleSaveWorkoutNote}
                className="ys-btn-secondary min-h-[48px] px-4 text-sm font-medium shrink-0"
              >
                {workoutNoteSaved ? <Check className="w-4 h-4" /> : t.save}
              </button>
            </div>
          </section>

          {/* Log workout */}
          <section className="ys-card p-4 space-y-3">
            <h2 className="text-sm font-semibold" style={{color: 'var(--text)'}}>
              {lang === 'bn' ? 'ওয়ার্কআউট লগ' : 'Workout log'}
            </h2>
            <form onSubmit={handleAddWorkoutSubmit} className="space-y-3">
              <input
                type="text"
                value={exercise}
                onChange={(e) => setExercise(e.target.value)}
                placeholder={lang === 'bn' ? 'ব্যায়ামের নাম (যেমন: পুশ-আপ)' : 'Exercise (e.g. Push-ups)'}
                className="ys-input w-full min-h-[48px] px-3 text-sm"
                required
              />
              <div className="grid grid-cols-3 gap-2">
                <label className="space-y-1">
                  <span className="text-xs" style={{color: 'var(--text-muted)'}}>
                    {lang === 'bn' ? 'সেট' : 'Sets'}
                  </span>
                  <input
                    type="number"
                    min="1"
                    value={sets}
                    onChange={(e) => setSets(e.target.value)}
                    className="ys-input ys-num w-full min-h-[48px] px-3 text-sm"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs" style={{color: 'var(--text-muted)'}}>
                    {lang === 'bn' ? 'রেপস' : 'Reps'}
                  </span>
                  <input
                    type="number"
                    min="1"
                    value={reps}
                    onChange={(e) => setReps(e.target.value)}
                    className="ys-input ys-num w-full min-h-[48px] px-3 text-sm"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs" style={{color: 'var(--text-muted)'}}>
                    {lang === 'bn' ? 'ওজন (কেজি)' : 'Kg'}
                  </span>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    value={weightKg}
                    onChange={(e) => setWeightKg(e.target.value)}
                    className="ys-input ys-num w-full min-h-[48px] px-3 text-sm"
                  />
                </label>
              </div>
              <button
                type="submit"
                className="ys-btn-primary w-full min-h-[48px] text-sm font-medium flex items-center justify-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                <span>{lang === 'bn' ? 'ব্যায়াম যোগ করুন' : 'Add exercise'}</span>
              </button>
            </form>

            <div className="pt-1 divide-y" style={{borderColor: 'var(--border)'}}>
              {workouts.length === 0 ? (
                <p className="text-sm py-3 text-center" style={{color: 'var(--text-muted)'}}>
                  {lang === 'bn' ? 'এখনো কোনো ওয়ার্কআউট নেই।' : 'No workouts logged yet.'}
                </p>
              ) : (
                workouts.slice(0, 8).map((w) => (
                  <div key={w.id} className="py-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate" style={{color: 'var(--text)'}}>
                        {w.exercise}
                      </p>
                      <p className="text-xs ys-num" style={{color: 'var(--text-muted)'}}>
                        {fmtShortDate(w.date, lang, bn)} · {fmtNum(w.sets, bn)}×{fmtNum(w.reps, bn)}
                        {w.weightKg > 0 ? ` · ${fmtNum(w.weightKg, bn)} kg` : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteWorkout(w.id)}
                      aria-label={t.delete}
                      className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl shrink-0"
                      style={{color: 'var(--text-muted)'}}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </section>

          {/* Weight tracker + bar chart */}
          <section className="ys-card p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold" style={{color: 'var(--text)'}}>
                {lang === 'bn' ? 'শরীরের ওজন' : 'Body weight'}
              </h2>
              {recentWeights.length > 0 && (
                <span className="text-sm font-semibold ys-num" style={{color: 'var(--primary)'}}>
                  {fmtNum(recentWeights[recentWeights.length - 1].kg.toFixed(1), bn)} kg
                </span>
              )}
            </div>
            <form onSubmit={handleAddWeightSubmit} className="flex gap-2">
              <input
                type="number"
                step="0.1"
                min="20"
                max="250"
                value={bodyWeightInput}
                onChange={(e) => setBodyWeightInput(e.target.value)}
                placeholder={lang === 'bn' ? 'যেমন: ৬৭.২' : 'e.g. 67.2'}
                className="ys-input ys-num flex-1 min-h-[48px] px-3 text-sm"
              />
              <button
                type="submit"
                className="ys-btn-primary min-h-[48px] px-5 text-sm font-medium shrink-0"
              >
                {t.save}
              </button>
            </form>
            {recentWeights.length > 0 && (
              <div className="pt-2">
                <div className="h-28 flex items-end justify-between gap-2">
                  {recentWeights.map((w) => {
                    const pct = Math.max(
                      18,
                      Math.round(((w.kg - weightRange.min) / (weightRange.max - weightRange.min)) * 100)
                    );
                    return (
                      <div key={w.id} className="flex-1 flex flex-col items-center gap-1 h-full justify-end">
                        <span className="text-[11px] ys-num" style={{color: 'var(--text-muted)'}}>
                          {fmtNum(w.kg.toFixed(1), bn)}
                        </span>
                        <div
                          className="w-full max-w-[34px] rounded-t-lg ys-bar-fill"
                          style={{height: `${pct}%`, backgroundColor: 'var(--primary)'}}
                        />
                        <span className="text-[10px] ys-num" style={{color: 'var(--text-muted)'}}>
                          {fmtNum(w.date.slice(5), bn)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </section>
        </div>
      )}

      {/* ========================= CAREER ========================= */}
      {section === 'career' && (
        <div className="space-y-4">
          {/* Roadmap milestones */}
          <section className="ys-card p-4 space-y-3">
            <div>
              <h2 className="text-sm font-semibold" style={{color: 'var(--text)'}}>
                {lang === 'bn' ? 'ক্যারিয়ার রোডম্যাপ' : 'Career roadmap'}
              </h2>
              <p className="text-xs mt-0.5" style={{color: 'var(--text-muted)'}}>
                {lang === 'bn'
                  ? 'স্ট্যাটাস বদলাতে যেকোনো মাইলস্টোনে ট্যাপ করুন।'
                  : 'Tap any milestone to update its status.'}
              </p>
            </div>
            <div className="space-y-2">
              {careerMilestones.map((m) => {
                const st = statusMeta(m.status);
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onCycleMilestoneStatus(m.id)}
                    className="w-full text-left p-3 rounded-xl border min-h-[52px] flex items-center justify-between gap-3 transition-colors"
                    style={{
                      backgroundColor: 'var(--surface-subtle)',
                      borderColor: m.status === 'done' ? 'var(--success)' : 'var(--border)',
                    }}
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium" style={{color: 'var(--text)'}}>
                        {m.title}
                      </p>
                      <p className="text-xs ys-num mt-0.5" style={{color: 'var(--text-muted)'}}>
                        {fmtShortDate(m.targetDate, lang, bn)}
                      </p>
                    </div>
                    <span className="text-xs font-semibold shrink-0" style={{color: st.color}}>
                      {st.label}
                    </span>
                  </button>
                );
              })}
            </div>
            <form onSubmit={handleAddMilestone} className="space-y-2 pt-1">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={msTitle}
                  onChange={(e) => setMsTitle(e.target.value)}
                  placeholder={lang === 'bn' ? 'নতুন লক্ষ্য...' : 'New milestone...'}
                  className="ys-input flex-1 min-h-[48px] px-3 text-sm"
                />
                <input
                  type="date"
                  value={msDate}
                  onChange={(e) => setMsDate(e.target.value)}
                  className="ys-input ys-num min-h-[48px] px-2 text-xs shrink-0"
                />
              </div>
              <button
                type="submit"
                className="ys-btn-secondary w-full min-h-[44px] text-sm font-medium flex items-center justify-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                <span>{lang === 'bn' ? 'মাইলস্টোন যোগ করুন' : 'Add milestone'}</span>
              </button>
            </form>
          </section>

          {/* Portfolio log */}
          <section className="ys-card p-4 space-y-3">
            <h2 className="text-sm font-semibold" style={{color: 'var(--text)'}}>
              {lang === 'bn' ? 'পোর্টফোলিও লগ' : 'Portfolio log'}
            </h2>
            <div className="divide-y" style={{borderColor: 'var(--border)'}}>
              {portfolio.map((item) => {
                const href = safeExternalUrl(item.url);
                return (
                  <div key={item.id} className="py-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate" style={{color: 'var(--text)'}}>
                        {item.title}
                      </p>
                      <p className="text-xs" style={{color: 'var(--text-muted)'}}>
                        {item.type}
                      </p>
                    </div>
                    {href && (
                      <a
                        href={href}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={item.title}
                        className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl shrink-0"
                        style={{color: 'var(--primary)'}}
                      >
                        <ExternalLink className="w-4 h-4" />
                      </a>
                    )}
                  </div>
                );
              })}
            </div>
            <form onSubmit={handleAddPortfolio} className="space-y-2 pt-1">
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="text"
                  value={pfTitle}
                  onChange={(e) => setPfTitle(e.target.value)}
                  placeholder={lang === 'bn' ? 'শিরোনাম' : 'Title'}
                  className="ys-input col-span-2 min-h-[48px] px-3 text-sm"
                />
                <select
                  value={pfType}
                  onChange={(e) => setPfType(e.target.value as PortfolioItem['type'])}
                  className="ys-input min-h-[48px] px-2 text-xs"
                >
                  <option value="GitHub">GitHub</option>
                  <option value="Writeup">Writeup</option>
                  <option value="Certificate">Certificate</option>
                </select>
              </div>
              <input
                type="url"
                value={pfUrl}
                onChange={(e) => setPfUrl(e.target.value)}
                placeholder="https://github.com/..."
                className="ys-input w-full min-h-[48px] px-3 text-sm"
              />
              {pfError && (
                <p className="text-xs" style={{color: 'var(--danger)'}}>
                  {pfError}
                </p>
              )}
              <button
                type="submit"
                className="ys-btn-secondary w-full min-h-[44px] text-sm font-medium flex items-center justify-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                <span>{lang === 'bn' ? 'পোর্টফোলিও যোগ করুন' : 'Add portfolio link'}</span>
              </button>
            </form>
          </section>

          {/* Job applications */}
          <section className="ys-card p-4 space-y-3">
            <h2 className="text-sm font-semibold" style={{color: 'var(--text)'}}>
              {lang === 'bn' ? 'চাকরি ও ইন্টার্নশিপ আবেদন' : 'Job application tracker'}
            </h2>
            <div className="divide-y" style={{borderColor: 'var(--border)'}}>
              {applications.length === 0 ? (
                <p className="text-sm py-3 text-center" style={{color: 'var(--text-muted)'}}>
                  {lang === 'bn' ? 'এখনো কোনো আবেদন নেই।' : 'No applications tracked yet.'}
                </p>
              ) : (
                applications.map((a) => (
                  <div key={a.id} className="py-2.5 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate" style={{color: 'var(--text)'}}>
                        {a.company} — {a.role}
                      </p>
                      <p className="text-xs ys-num mt-0.5" style={{color: 'var(--text-muted)'}}>
                        {fmtShortDate(a.date, lang, bn)}
                        {a.followUp
                          ? ` · ${lang === 'bn' ? 'ফলো-আপ' : 'Follow-up'}: ${fmtShortDate(a.followUp, lang, bn)}`
                          : ''}
                      </p>
                    </div>
                    <span
                      className="text-xs font-semibold shrink-0"
                      style={{
                        color:
                          a.status === 'Offer'
                            ? 'var(--success)'
                            : a.status === 'Interview'
                              ? 'var(--primary)'
                              : a.status === 'Closed'
                                ? 'var(--text-muted)'
                                : 'var(--warning)',
                      }}
                    >
                      {a.status}
                    </span>
                  </div>
                ))
              )}
            </div>
            <form onSubmit={handleAddApp} className="space-y-2 pt-1">
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={appCompany}
                  onChange={(e) => setAppCompany(e.target.value)}
                  placeholder={lang === 'bn' ? 'প্রতিষ্ঠান' : 'Company'}
                  className="ys-input min-h-[48px] px-3 text-sm"
                />
                <input
                  type="text"
                  value={appRole}
                  onChange={(e) => setAppRole(e.target.value)}
                  placeholder={lang === 'bn' ? 'পদ' : 'Role'}
                  className="ys-input min-h-[48px] px-3 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={appStatus}
                  onChange={(e) => setAppStatus(e.target.value as JobApplication['status'])}
                  className="ys-input min-h-[48px] px-3 text-sm"
                >
                  <option value="Applied">Applied</option>
                  <option value="Interview">Interview</option>
                  <option value="Offer">Offer</option>
                  <option value="Closed">Closed</option>
                </select>
                <input
                  type="date"
                  value={appFollowUp}
                  onChange={(e) => setAppFollowUp(e.target.value)}
                  aria-label={lang === 'bn' ? 'ফলো-আপ তারিখ' : 'Follow-up date'}
                  className="ys-input ys-num min-h-[48px] px-2 text-xs"
                />
              </div>
              <button
                type="submit"
                className="ys-btn-secondary w-full min-h-[44px] text-sm font-medium flex items-center justify-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                <span>{lang === 'bn' ? 'আবেদন যোগ করুন' : 'Add application'}</span>
              </button>
            </form>
          </section>

          {/* Skill frequency counter */}
          <section className="ys-card p-4 space-y-3">
            <div>
              <h2 className="text-sm font-semibold" style={{color: 'var(--text)'}}>
                {lang === 'bn' ? 'জব পোস্ট স্কিল কাউন্টার' : 'Job skill counter'}
              </h2>
              <p className="text-xs mt-0.5" style={{color: 'var(--text-muted)'}}>
                {lang === 'bn'
                  ? 'জব পোস্টের স্কিল কমা বা নতুন লাইনে পেস্ট করুন।'
                  : 'Paste skills from job posts separated by commas or new lines.'}
              </p>
            </div>
            <textarea
              rows={3}
              value={skillsDraft}
              onChange={(e) => setSkillsDraft(e.target.value)}
              placeholder="Linux, Networking, SIEM, Python, TCP/IP..."
              className="ys-input w-full p-3 text-sm"
            />
            <button
              type="button"
              onClick={() => {
                onSaveJobSkillsText(skillsDraft);
                setSkillsSaved(true);
                window.setTimeout(() => setSkillsSaved(false), 1800);
              }}
              className="ys-btn-secondary w-full min-h-[44px] text-sm font-medium flex items-center justify-center gap-1.5"
            >
              {skillsSaved && <Check className="w-4 h-4" />}
              <span>{skillsSaved ? (lang === 'bn' ? 'সংরক্ষিত' : 'Saved') : t.save}</span>
            </button>
            {topSkills.length > 0 && (
              <div className="space-y-2 pt-1">
                {topSkills.map((sk) => (
                  <div key={sk.label} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium" style={{color: 'var(--text)'}}>
                        {sk.label}
                      </span>
                      <span className="ys-num" style={{color: 'var(--text-muted)'}}>
                        {fmtNum(sk.count, bn)}×
                      </span>
                    </div>
                    <div
                      className="h-1.5 rounded-full overflow-hidden"
                      style={{backgroundColor: 'var(--surface-subtle)'}}
                    >
                      <div
                        className="h-full rounded-full ys-bar-fill"
                        style={{
                          width: `${Math.round((sk.count / maxSkillCount) * 100)}%`,
                          backgroundColor: 'var(--primary)',
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* ========================= URGE TIMER SHEET ========================= */}
      {urgeOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:p-4"
          style={{backgroundColor: 'rgba(15, 23, 42, 0.45)'}}
          onClick={() => {
            setUrgeRunning(false);
            setUrgeOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={lang === 'bn' ? '১০ মিনিটের আর্জ টাইমার' : '10-minute urge timer'}
            className="ys-sheet-enter w-full max-w-md rounded-t-3xl sm:rounded-3xl p-5 space-y-4 border"
            style={{backgroundColor: 'var(--surface)', borderColor: 'var(--border)'}}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1 rounded-full mx-auto" style={{backgroundColor: 'var(--border)'}} />
            <div className="text-center space-y-1">
              <h3 className="text-base font-semibold" style={{color: 'var(--text)'}}>
                {lang === 'bn' ? '১০ মিনিট অপেক্ষা করুন' : 'Pause for 10 minutes'}
              </h3>
              <p className="text-xs" style={{color: 'var(--text-muted)'}}>
                {lang === 'bn'
                  ? 'আবেগ ঢেউয়ের মতো আসে ও যায়। কোনো তাড়া নেই।'
                  : 'Urges rise and fade like a wave. Take one calm step first.'}
              </p>
            </div>

            <div className="ys-surface-subtle py-6 text-center">
              <p className="text-4xl font-semibold ys-num tracking-tight" style={{color: 'var(--primary)'}}>
                {formatTimer(urgeSeconds)}
              </p>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setUrgeRunning((r) => !r)}
                className="ys-btn-primary flex-1 min-h-[48px] text-sm font-medium flex items-center justify-center gap-2"
              >
                {urgeRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                <span>
                  {urgeRunning
                    ? lang === 'bn'
                      ? 'থামান'
                      : 'Pause'
                    : lang === 'bn'
                      ? 'শুরু করুন'
                      : 'Start'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setUrgeRunning(false);
                  setUrgeSeconds(600);
                }}
                aria-label={lang === 'bn' ? 'রিসেট' : 'Reset'}
                className="ys-btn-secondary min-w-[48px] min-h-[48px] flex items-center justify-center"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-medium" style={{color: 'var(--text-muted)'}}>
                {lang === 'bn' ? 'বিকল্প কাজ বেছে নিন' : 'Pick a calm replacement'}
              </p>
              <div className="grid grid-cols-3 gap-2">
                {replacementChoices.map((choice) => {
                  const active = urgeAction === choice;
                  return (
                    <button
                      key={choice}
                      type="button"
                      onClick={() => setUrgeAction(choice)}
                      className="min-h-[44px] px-2 rounded-xl border text-xs font-medium transition-colors"
                      style={{
                        backgroundColor: active ? 'var(--primary-soft)' : 'var(--surface-subtle)',
                        borderColor: active ? 'var(--primary)' : 'var(--border)',
                        color: active ? 'var(--primary)' : 'var(--text)',
                      }}
                    >
                      {choice}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  onLogUrge(true, urgeAction);
                  setUrgeRunning(false);
                  setUrgeOpen(false);
                }}
                className="ys-btn-primary min-h-[48px] text-sm font-medium"
              >
                {lang === 'bn' ? 'সামলে নিয়েছি' : 'Resisted'}
              </button>
              <button
                type="button"
                onClick={() => {
                  onLogUrge(false, urgeAction);
                  setUrgeRunning(false);
                  setUrgeOpen(false);
                }}
                className="ys-btn-secondary min-h-[48px] text-sm font-medium"
              >
                {lang === 'bn' ? 'হয়ে গেছে' : 'Gave in'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================= BREATHING / SUPPORT SHEET ========================= */}
      {breathOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:p-4"
          style={{backgroundColor: 'rgba(15, 23, 42, 0.45)'}}
          onClick={() => setBreathOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={lang === 'bn' ? 'মন ভালো লাগছে না' : 'Not doing well'}
            className="ys-sheet-enter w-full max-w-md rounded-t-3xl sm:rounded-3xl p-5 space-y-4 border"
            style={{backgroundColor: 'var(--surface)', borderColor: 'var(--border)'}}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1 rounded-full mx-auto" style={{backgroundColor: 'var(--border)'}} />
            <div className="text-center space-y-1">
              <h3 className="text-base font-semibold" style={{color: 'var(--text)'}}>
                {lang === 'bn' ? 'একটু থামুন, শ্বাস নিন' : 'Take a quiet breath'}
              </h3>
              <p className="text-xs leading-relaxed" style={{color: 'var(--text-muted)'}}>
                {lang === 'bn'
                  ? 'কঠিন দিন যাওয়া স্বাভাবিক। আজ নিজেকে একা সামলাতে হবে না।'
                  : 'Hard days happen. You do not have to carry everything alone.'}
              </p>
            </div>

            <div className="ys-surface-subtle p-6 flex flex-col items-center gap-3">
              <div
                className="w-24 h-24 rounded-full border-2 flex items-center justify-center transition-transform duration-[4000ms] ease-in-out motion-reduce:transition-none"
                style={{
                  borderColor: 'var(--primary)',
                  backgroundColor: 'var(--primary-soft)',
                  transform: breathPhase === 'exhale' ? 'scale(0.86)' : 'scale(1.06)',
                }}
              >
                <span className="text-xs font-semibold" style={{color: 'var(--primary)'}}>
                  4–4–4
                </span>
              </div>
              <p className="text-sm font-medium" style={{color: 'var(--text)'}}>
                {breathLabel}
              </p>
            </div>

            <div className="ys-surface-subtle p-3.5 text-sm leading-relaxed" style={{color: 'var(--text)'}}>
              {lang === 'bn'
                ? 'মন ভারী লাগলে বিশ্বস্ত কোনো বন্ধু, পরিবারের সদস্য, অথবা আপনার বিশ্ববিদ্যালয়ের কাউন্সেলরের সাথে একটু কথা বলুন।'
                : 'If things feel heavy, consider talking to a trusted friend, a family member, or your university counselor.'}
            </div>

            <button
              type="button"
              onClick={() => setBreathOpen(false)}
              className="ys-btn-primary w-full min-h-[48px] text-sm font-medium"
            >
              {lang === 'bn' ? 'ঠিক আছে' : 'Close'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
