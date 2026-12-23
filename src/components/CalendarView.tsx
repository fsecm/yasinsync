import React, {useEffect, useMemo, useState} from 'react';
import {
  CalendarPlus,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Trash2,
} from 'lucide-react';
import type {
  AppSettings,
  CalendarEvent,
  DayLog,
  ExpenseEntry,
  PlannedTask,
  StudySession,
} from '../types';
import {
  formatBanglaRange,
  getBanglaDate,
  GREGORIAN_MONTHS_BN,
  GREGORIAN_MONTHS_EN,
  WEEKDAYS_SUN_BN,
  WEEKDAYS_SUN_EN,
} from '../utils/banglaDate';
import {AREA_LABELS_BN, fmtBDT, fmtNum, fmtShortDate, parseISO, T, toDateISO} from '../utils/i18n';
import {computeDayScore} from '../utils/scoring';

interface CalendarViewProps {
  todayISO: string;
  settings: AppSettings;
  days: Record<string, DayLog>;
  expenses: ExpenseEntry[];
  studySessions: StudySession[];
  plannedTasks: PlannedTask[];
  events: CalendarEvent[];
  onAddEvent: (event: Omit<CalendarEvent, 'id'>) => void;
  onDeleteEvent: (id: string) => void;
  onOpenDayResult?: (dateISO: string) => void;
  registerSubSheetClose?: (closer: (() => void) | null) => void;
  onPushHistory?: () => void;
}

function diffDaysFromToday(todayISO: string, targetISO: string): number {
  const a = parseISO(todayISO).getTime();
  const b = parseISO(targetISO).getTime();
  return Math.round((b - a) / 86400000);
}

export const CalendarView: React.FC<CalendarViewProps> = ({
  todayISO,
  settings,
  days,
  expenses,
  studySessions,
  plannedTasks,
  events,
  onAddEvent,
  onDeleteEvent,
  onOpenDayResult,
  registerSubSheetClose,
  onPushHistory,
}) => {
  const {language: lang, banglaDigits: bn} = settings;
  const t = T[lang];

  const todayDate = useMemo(() => parseISO(todayISO), [todayISO]);
  const [viewYear, setViewYear] = useState(todayDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(todayDate.getMonth());
  const [selectedISO, setSelectedISO] = useState(todayISO);

  // Add event sheet
  const [addOpen, setAddOpen] = useState(false);
  const [evTitle, setEvTitle] = useState('');
  const [evDate, setEvDate] = useState(todayISO);
  const [evType, setEvType] = useState<CalendarEvent['type']>('event');
  const [evNote, setEvNote] = useState('');

  useEffect(() => {
    if (!registerSubSheetClose) return;
    if (addOpen) {
      registerSubSheetClose(() => setAddOpen(false));
    } else {
      registerSubSheetClose(null);
    }
    return () => registerSubSheetClose(null);
  }, [addOpen, registerSubSheetClose]);

  const weekdays = lang === 'bn' ? WEEKDAYS_SUN_BN : WEEKDAYS_SUN_EN;
  const monthNames = lang === 'bn' ? GREGORIAN_MONTHS_BN : GREGORIAN_MONTHS_EN;

  const eventsByDate = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    events.forEach((ev) => {
      const arr = map.get(ev.date) ?? [];
      arr.push(ev);
      map.set(ev.date, arr);
    });
    return map;
  }, [events]);

  // Grid cells starting Sunday
  const calendarCells = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1).getDay(); // 0 = Sun
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: Array<{iso: string; dayNum: number; bnDay: number; col: number} | null> = [];
    for (let i = 0; i < firstDay; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      const dt = new Date(viewYear, viewMonth, d);
      const iso = toDateISO(dt);
      const bnDate = getBanglaDate(dt);
      cells.push({iso, dayNum: d, bnDay: bnDate.day, col: dt.getDay()});
    }
    return cells;
  }, [viewYear, viewMonth]);

  const scoreForDate = (iso: string) => {
    const hasActivity =
      Boolean(days[iso]) ||
      expenses.some((e) => e.date === iso) ||
      studySessions.some((s) => s.date === iso);
    if (!hasActivity) return null;
    return computeDayScore(iso, days[iso], expenses, studySessions, settings, plannedTasks, days);
  };

  const selectedDateObj = parseISO(selectedISO);
  const selectedBn = getBanglaDate(selectedDateObj);
  const selectedScore = computeDayScore(
    selectedISO,
    days[selectedISO],
    expenses,
    studySessions,
    settings,
    plannedTasks,
    days
  );
  const selectedDayLog = days[selectedISO];
  const selectedEvents = eventsByDate.get(selectedISO) ?? [];
  const selectedPlans = plannedTasks.filter((p) => p.date === selectedISO);
  const studyByArea = useMemo(() => {
    const totals = {Cyber: 0, Research: 0, English: 0};
    studySessions
      .filter((s) => s.date === selectedISO)
      .forEach((s) => {
        totals[s.area] += s.minutes;
      });
    return totals;
  }, [studySessions, selectedISO]);

  const upcomingExams = useMemo(() => {
    return events
      .filter((ev) => ev.type === 'exam' && ev.date >= todayISO)
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [events, todayISO]);

  const prevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const jumpToYear = (year: number, month = 0) => {
    setViewYear(year);
    setViewMonth(month);
  };

  const openAddSheet = (defaultDate: string) => {
    onPushHistory?.();
    setEvDate(defaultDate);
    setEvTitle('');
    setEvType('event');
    setEvNote('');
    setAddOpen(true);
  };

  const handleSaveEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!evTitle.trim() || !evDate) return;
    onAddEvent({
      title: evTitle.trim(),
      date: evDate,
      type: evType,
      note: evNote.trim() || undefined,
    });
    setSelectedISO(evDate);
    const parsed = parseISO(evDate);
    setViewYear(parsed.getFullYear());
    setViewMonth(parsed.getMonth());
    setAddOpen(false);
  };

  const typeLabel = (type: CalendarEvent['type']) => {
    if (type === 'holiday') return lang === 'bn' ? 'ছুটি' : 'Holiday';
    if (type === 'exam') return lang === 'bn' ? 'পরীক্ষা' : 'Exam';
    return lang === 'bn' ? 'ইভেন্ট' : 'Event';
  };

  const typeColor = (type: CalendarEvent['type']) => {
    if (type === 'holiday') return 'var(--success)';
    if (type === 'exam') return 'var(--danger)';
    return 'var(--primary)';
  };

  const isViewingTodayMonth =
    viewYear === todayDate.getFullYear() && viewMonth === todayDate.getMonth();

  return (
    <div className="space-y-4">
      {/* Month calendar card */}
      <section className="ys-card p-4 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h1 className="text-base font-semibold" style={{color: 'var(--text)'}}>
              {monthNames[viewMonth]} {fmtNum(viewYear, bn)}
            </h1>
            <p className="text-xs mt-0.5" style={{color: 'var(--text-muted)'}}>
              {formatBanglaRange(viewYear, viewMonth, lang, bn)}
            </p>
          </div>
          <div className="flex items-center gap-1">
            {viewYear !== 2027 && (
              <button
                type="button"
                onClick={() => jumpToYear(2027, 0)}
                className="ys-btn-secondary min-h-[40px] px-2.5 text-xs font-medium ys-num"
              >
                {fmtNum(2027, bn)}
              </button>
            )}
            {!isViewingTodayMonth && (
              <button
                type="button"
                onClick={() => {
                  setViewYear(todayDate.getFullYear());
                  setViewMonth(todayDate.getMonth());
                  setSelectedISO(todayISO);
                }}
                className="ys-btn-secondary min-h-[40px] px-2.5 text-xs font-medium"
              >
                {lang === 'bn' ? 'আজ' : 'Today'}
              </button>
            )}
            <button
              type="button"
              onClick={prevMonth}
              aria-label={lang === 'bn' ? 'আগের মাস' : 'Previous month'}
              className="ys-btn-secondary min-w-[40px] min-h-[40px] flex items-center justify-center"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={nextMonth}
              aria-label={lang === 'bn' ? 'পরের মাস' : 'Next month'}
              className="ys-btn-secondary min-w-[40px] min-h-[40px] flex items-center justify-center"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Weekday header (Sunday start; Fri–Sat highlighted as weekend) */}
        <div className="grid grid-cols-7 gap-1 text-center pt-1">
          {weekdays.map((wd, idx) => {
            const isWeekend = idx === 5 || idx === 6;
            return (
              <span
                key={wd}
                className="text-[11px] font-medium py-1"
                style={{color: isWeekend ? 'var(--danger)' : 'var(--text-muted)'}}
              >
                {wd}
              </span>
            );
          })}
        </div>

        {/* Day grid */}
        <div className="grid grid-cols-7 gap-1">
          {calendarCells.map((cell, idx) => {
            if (!cell) return <div key={`empty-${idx}`} className="min-h-[48px]" />;
            const isToday = cell.iso === todayISO;
            const isSelected = cell.iso === selectedISO;
            const isWeekend = cell.col === 5 || cell.col === 6;
            const sc = scoreForDate(cell.iso);
            const hasEvents = eventsByDate.has(cell.iso);
            const dotColor =
              sc === null
                ? null
                : sc.total >= 80
                  ? 'var(--success)'
                  : sc.total >= 50
                    ? 'var(--primary)'
                    : 'var(--warning)';

            return (
              <button
                key={cell.iso}
                type="button"
                onClick={() => setSelectedISO(cell.iso)}
                className="min-h-[48px] rounded-xl border flex flex-col items-center justify-center gap-0.5 transition-colors"
                style={{
                  backgroundColor: isSelected
                    ? 'var(--primary-soft)'
                    : isWeekend
                      ? 'var(--surface-subtle)'
                      : 'transparent',
                  borderColor: isSelected
                    ? 'var(--primary)'
                    : isToday
                      ? 'var(--text-muted)'
                      : 'transparent',
                }}
              >
                <span
                  className="text-xs font-semibold ys-num leading-none"
                  style={{
                    color: isSelected
                      ? 'var(--primary)'
                      : isWeekend
                        ? 'var(--danger)'
                        : 'var(--text)',
                  }}
                >
                  {fmtNum(cell.dayNum, bn)}
                </span>
                <span
                  className="text-[9px] ys-num leading-none"
                  style={{color: 'var(--text-muted)'}}
                >
                  {fmtNum(cell.bnDay, bn)}
                </span>
                <div className="h-1.5 flex items-center gap-0.5">
                  {dotColor && (
                    <span
                      className="w-1.5 h-1.5 rounded-full"
                      style={{backgroundColor: dotColor}}
                    />
                  )}
                  {hasEvents && (
                    <span
                      className="w-1.5 h-1.5 rounded-[2px]"
                      style={{backgroundColor: 'var(--danger)'}}
                    />
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {/* Minimal legend */}
        <div
          className="pt-2 border-t flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px]"
          style={{borderColor: 'var(--border)', color: 'var(--text-muted)'}}
        >
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full" style={{backgroundColor: 'var(--success)'}} />
            {lang === 'bn' ? '৮০+' : '80+'}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full" style={{backgroundColor: 'var(--primary)'}} />
            {lang === 'bn' ? '৫০–৭৯' : '50–79'}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full" style={{backgroundColor: 'var(--warning)'}} />
            {lang === 'bn' ? '<৫০' : '<50'}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-[2px]" style={{backgroundColor: 'var(--danger)'}} />
            {lang === 'bn' ? 'ইভেন্ট / পরীক্ষা' : 'Event / Exam'}
          </span>
        </div>
      </section>

      {/* Selected day details */}
      <section className="ys-card p-4 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold" style={{color: 'var(--text)'}}>
              {fmtShortDate(selectedISO, lang, bn)}, {fmtNum(selectedDateObj.getFullYear(), bn)}
            </h2>
            <p className="text-xs mt-0.5" style={{color: 'var(--text-muted)'}}>
              {fmtNum(selectedBn.day, bn)} {lang === 'bn' ? selectedBn.monthBn : selectedBn.monthEn}{' '}
              {fmtNum(selectedBn.year, bn)}
            </p>
          </div>
          <div className="text-right shrink-0">
            <span className="text-sm font-semibold ys-num block" style={{color: 'var(--primary)'}}>
              {fmtNum(selectedScore.total, bn)} / {fmtNum(100, bn)}
            </span>
            <span
              className="text-[11px] font-medium block"
              style={{
                color:
                  selectedScore.total >= 80
                    ? 'var(--success)'
                    : selectedScore.total >= 60
                      ? 'var(--primary)'
                      : selectedScore.total >= 40
                        ? 'var(--warning)'
                        : 'var(--text-muted)',
              }}
            >
              {lang === 'bn' ? selectedScore.labelBn : selectedScore.labelEn}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div className="ys-surface-subtle p-3">
            <p className="text-[11px]" style={{color: 'var(--text-muted)'}}>
              {lang === 'bn' ? 'খরচ / বাজেট' : 'Spent / Budget'}
            </p>
            <p className="text-sm font-semibold ys-num mt-0.5" style={{color: 'var(--text)'}}>
              {fmtBDT(selectedScore.spent, lang, bn)} / {fmtBDT(selectedScore.effectiveLimit, lang, bn)}
            </p>
          </div>
          <div className="ys-surface-subtle p-3">
            <p className="text-[11px]" style={{color: 'var(--text-muted)'}}>
              {lang === 'bn' ? 'দৈনিক অভ্যাস' : 'Habits done'}
            </p>
            <p className="text-sm font-semibold ys-num mt-0.5" style={{color: 'var(--text)'}}>
              {fmtNum(selectedScore.habitsDone, bn)} / {fmtNum(selectedScore.habitsTotal, bn)}
            </p>
          </div>
        </div>

        <div className="ys-surface-subtle p-3">
          <p className="text-[11px] mb-1" style={{color: 'var(--text-muted)'}}>
            {lang === 'bn' ? 'শেখার সময় (মিনিট)' : 'Study minutes'}
          </p>
          <div className="grid grid-cols-3 gap-2 text-xs ys-num">
            <div>
              <span style={{color: 'var(--text-muted)'}}>Cyber: </span>
              <span className="font-semibold" style={{color: 'var(--text)'}}>
                {fmtNum(studyByArea.Cyber, bn)}m
              </span>
            </div>
            <div>
              <span style={{color: 'var(--text-muted)'}}>Research: </span>
              <span className="font-semibold" style={{color: 'var(--text)'}}>
                {fmtNum(studyByArea.Research, bn)}m
              </span>
            </div>
            <div>
              <span style={{color: 'var(--text-muted)'}}>English: </span>
              <span className="font-semibold" style={{color: 'var(--text)'}}>
                {fmtNum(studyByArea.English, bn)}m
              </span>
            </div>
          </div>
        </div>

        {selectedPlans.length > 0 && (
          <div className="ys-surface-subtle p-3 space-y-1.5">
            <p className="text-[11px] font-medium" style={{color: 'var(--text-muted)'}}>
              {lang === 'bn' ? 'পরিকল্পনার কাজ' : 'Plan items'} ({fmtNum(selectedPlans.filter((p) => p.completed).length, bn)}/{fmtNum(selectedPlans.length, bn)})
            </p>
            <div className="space-y-1">
              {selectedPlans.map((p) => (
                <div key={p.id} className="flex items-center gap-2 text-xs">
                  <span
                    className="w-4 h-4 rounded-full border flex items-center justify-center shrink-0"
                    style={{
                      backgroundColor: p.completed ? 'var(--success)' : 'transparent',
                      borderColor: p.completed ? 'var(--success)' : 'var(--border)',
                      color: '#FFFFFF',
                    }}
                  >
                    {p.completed && <Check className="w-2.5 h-2.5" strokeWidth={3} />}
                  </span>
                  <span
                    className={`truncate flex-1 ${p.completed ? 'line-through opacity-60' : ''}`}
                    style={{color: 'var(--text)'}}
                  >
                    {p.name}
                  </span>
                  <span className="text-[10px] ys-num shrink-0" style={{color: 'var(--text-muted)'}}>
                    {lang === 'bn' ? AREA_LABELS_BN[p.area] : p.area}
                    {p.unit === 'min' ? ` · ${fmtNum(p.progress, bn)}/${fmtNum(p.target, bn)}m` : ''}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {(selectedDayLog?.mood || selectedDayLog?.note) && (
          <div className="ys-surface-subtle p-3">
            <p className="text-[11px]" style={{color: 'var(--text-muted)'}}>
              {t.mood}
            </p>
            <p className="text-sm mt-0.5" style={{color: 'var(--text)'}}>
              {selectedDayLog?.mood ? t.moodLabels[selectedDayLog.mood - 1] : ''}
              {selectedDayLog?.mood && selectedDayLog?.note ? ' — ' : ''}
              {selectedDayLog?.note ?? ''}
            </p>
          </div>
        )}

        {onOpenDayResult && (
          <button
            type="button"
            onClick={() => onOpenDayResult(selectedISO)}
            className="ys-btn-secondary w-full min-h-[42px] text-xs font-medium"
          >
            {lang === 'bn' ? 'এই দিনের ফলাফল ও সাপ্তাহিক সামারি' : 'Open day result & weekly summary'}
          </button>
        )}

        {selectedEvents.length > 0 && (
          <div className="space-y-1.5">
            {selectedEvents.map((ev) => (
              <div
                key={ev.id}
                className="p-2.5 rounded-xl border flex items-center justify-between gap-2"
                style={{borderColor: 'var(--border)'}}
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium truncate" style={{color: 'var(--text)'}}>
                    {ev.title}
                  </p>
                  <p className="text-xs" style={{color: typeColor(ev.type)}}>
                    {typeLabel(ev.type)}
                    {ev.note ? ` · ${ev.note}` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onDeleteEvent(ev.id)}
                  aria-label={t.delete}
                  className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl shrink-0"
                  style={{color: 'var(--text-muted)'}}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}

        <button
          type="button"
          onClick={() => openAddSheet(selectedISO)}
          className="ys-btn-secondary w-full min-h-[44px] text-sm font-medium flex items-center justify-center gap-2"
        >
          <CalendarPlus className="w-4 h-4" />
          <span>{lang === 'bn' ? 'এই দিনে ইভেন্ট / পরীক্ষা যোগ করুন' : 'Add event or exam'}</span>
        </button>
      </section>

      {/* Upcoming exams countdown */}
      {upcomingExams.length > 0 && (
        <section className="ys-card p-4 space-y-2.5">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4" style={{color: 'var(--danger)'}} />
            <h2 className="text-sm font-semibold" style={{color: 'var(--text)'}}>
              {lang === 'bn' ? 'আসন্ন পরীক্ষা' : 'Upcoming exams'}
            </h2>
          </div>
          <div className="divide-y" style={{borderColor: 'var(--border)'}}>
            {upcomingExams.map((ex) => {
              const left = diffDaysFromToday(todayISO, ex.date);
              return (
                <div key={ex.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate" style={{color: 'var(--text)'}}>
                      {ex.title}
                    </p>
                    <p className="text-xs ys-num" style={{color: 'var(--text-muted)'}}>
                      {fmtShortDate(ex.date, lang, bn)}, {fmtNum(parseISO(ex.date).getFullYear(), bn)}
                    </p>
                  </div>
                  <span className="text-xs font-semibold ys-num shrink-0" style={{color: 'var(--danger)'}}>
                    {left === 0
                      ? lang === 'bn'
                        ? 'আজ'
                        : 'Today'
                      : lang === 'bn'
                        ? `${fmtNum(left, bn)} দিন বাকি`
                        : `${left}d left`}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Holidays & Events editable list */}
      <section className="ys-card p-4 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold" style={{color: 'var(--text)'}}>
            {lang === 'bn' ? 'ছুটি ও গুরুত্বপূর্ণ তারিখ' : 'Holidays & events'}
          </h2>
          <button
            type="button"
            onClick={() => openAddSheet(selectedISO)}
            className="ys-btn-secondary min-h-[38px] px-3 text-xs font-medium flex items-center gap-1"
          >
            <CalendarPlus className="w-3.5 h-3.5" />
            <span>{lang === 'bn' ? 'যোগ' : 'Add'}</span>
          </button>
        </div>
        {events.length === 0 ? (
          <p className="text-sm py-3 text-center" style={{color: 'var(--text-muted)'}}>
            {lang === 'bn' ? 'কোনো তারিখ যোগ করা হয়নি।' : 'No events saved yet.'}
          </p>
        ) : (
          <div className="divide-y" style={{borderColor: 'var(--border)'}}>
            {events.map((ev) => (
              <div key={ev.id} className="py-2 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedISO(ev.date);
                    const d = parseISO(ev.date);
                    setViewYear(d.getFullYear());
                    setViewMonth(d.getMonth());
                  }}
                  className="text-left min-w-0 flex-1 py-1"
                >
                  <p className="text-sm font-medium truncate" style={{color: 'var(--text)'}}>
                    {ev.title}
                  </p>
                  <p className="text-xs ys-num" style={{color: 'var(--text-muted)'}}>
                    {fmtShortDate(ev.date, lang, bn)}, {fmtNum(parseISO(ev.date).getFullYear(), bn)} ·{' '}
                    <span style={{color: typeColor(ev.type)}}>{typeLabel(ev.type)}</span>
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteEvent(ev.id)}
                  aria-label={t.delete}
                  className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl shrink-0"
                  style={{color: 'var(--text-muted)'}}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Add Event Sheet */}
      {addOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:p-4"
          style={{backgroundColor: 'rgba(15, 23, 42, 0.45)'}}
          onClick={() => setAddOpen(false)}
        >
          <form
            role="dialog"
            aria-modal="true"
            aria-label={lang === 'bn' ? 'নতুন ইভেন্ট' : 'Add calendar event'}
            onSubmit={handleSaveEvent}
            className="ys-sheet-enter w-full max-w-md rounded-t-3xl sm:rounded-3xl p-5 space-y-3 border"
            style={{backgroundColor: 'var(--surface)', borderColor: 'var(--border)'}}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1 rounded-full mx-auto" style={{backgroundColor: 'var(--border)'}} />
            <h3 className="text-base font-semibold" style={{color: 'var(--text)'}}>
              {lang === 'bn' ? 'ইভেন্ট / ছুটি / পরীক্ষা যোগ' : 'Add holiday, exam or event'}
            </h3>
            <input
              type="text"
              value={evTitle}
              onChange={(e) => setEvTitle(e.target.value)}
              placeholder={lang === 'bn' ? 'নাম (যেমন: মিডটার্ম পরীক্ষা)' : 'Title (e.g. Networks Midterm)'}
              className="ys-input w-full min-h-[48px] px-3 text-sm"
              required
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="date"
                value={evDate}
                onChange={(e) => setEvDate(e.target.value)}
                className="ys-input ys-num min-h-[48px] px-3 text-sm"
                required
              />
              <select
                value={evType}
                onChange={(e) => setEvType(e.target.value as CalendarEvent['type'])}
                className="ys-input min-h-[48px] px-3 text-sm"
              >
                <option value="event">{lang === 'bn' ? 'ইভেন্ট' : 'Event'}</option>
                <option value="exam">{lang === 'bn' ? 'পরীক্ষা' : 'Exam'}</option>
                <option value="holiday">{lang === 'bn' ? 'ছুটি' : 'Holiday'}</option>
              </select>
            </div>
            <input
              type="text"
              value={evNote}
              onChange={(e) => setEvNote(e.target.value)}
              placeholder={t.noteOptional}
              className="ys-input w-full min-h-[48px] px-3 text-sm"
            />
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => setAddOpen(false)}
                className="ys-btn-secondary min-h-[48px] text-sm font-medium"
              >
                {lang === 'bn' ? 'বাতিল' : 'Cancel'}
              </button>
              <button type="submit" className="ys-btn-primary min-h-[48px] text-sm font-medium">
                {t.save}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
