import React, {useMemo, useState} from 'react';
import {Check, Mic, Plus, Square, Trash2} from 'lucide-react';
import type {AppSettings, EnglishWord, StudySession} from '../types';
import type {LocalAudioRecording} from '../services/localAudioStore';
import {addDays, fmtNum} from '../utils/i18n';
import {computeCurrentAreaStreak} from '../utils/scoring';

const SPEAKING_PROMPTS = [
  'Describe a technical problem you solved recently and what you learned.',
  'Explain what cybersecurity means to a friend who does not work in tech.',
  'Talk about your plan for the next 30 days in 5 clear sentences.',
  'Describe your ideal morning routine and why it helps your focus.',
  'Share one habit you are proud of and one habit you want to improve.',
  'Summarize a video, paper, or article you read this week.',
  'Explain why consistent small progress beats intense rare effort.',
];

export const MONTHLY_CHECK_PROMPT =
  'Introduce yourself, your current goal, and one thing you improved over the last month (1–2 minutes).';

interface LearnEnglishPanelProps {
  todayISO: string;
  settings: AppSettings;
  studySessions: StudySession[];
  englishWords: EnglishWord[];
  monthlyRecordings: Array<LocalAudioRecording & {url: string}>;
  isRecordingMonthly: boolean;
  monthlyRecSec: number;
  onStartMonthlyRecording: () => void;
  onStopMonthlyRecording: () => void;
  onDeleteRecording: (id: string) => void;
  onAddEnglishWord: (word: Omit<EnglishWord, 'id' | 'createdAt'>) => void;
  onMarkWordReviewed: (id: string) => void;
  onDeleteEnglishWord: (id: string) => void;
}

export const LearnEnglishPanel: React.FC<LearnEnglishPanelProps> = ({
  todayISO,
  settings,
  studySessions,
  englishWords,
  monthlyRecordings,
  isRecordingMonthly,
  monthlyRecSec,
  onStartMonthlyRecording,
  onStopMonthlyRecording,
  onDeleteRecording,
  onAddEnglishWord,
  onMarkWordReviewed,
  onDeleteEnglishWord,
}) => {
  const isBn = settings.language === 'bn';
  const bn = settings.banglaDigits;

  const [wordText, setWordText] = useState('');
  const [wordMeaning, setWordMeaning] = useState('');
  const [wordExample, setWordExample] = useState('');

  // Deterministic Topic of the Day
  const topicOfDay = useMemo(() => {
    const dayNum = Math.floor(new Date(`${todayISO}T00:00:00`).getTime() / 86400000);
    return SPEAKING_PROMPTS[Math.abs(dayNum) % SPEAKING_PROMPTS.length];
  }, [todayISO]);

  const englishSessions = useMemo(
    () => studySessions.filter((s) => s.area === 'English'),
    [studySessions]
  );

  const weekStartISO = addDays(todayISO, -6);
  const weekMinutes = useMemo(
    () =>
      englishSessions
        .filter((s) => s.date >= weekStartISO && s.date <= todayISO)
        .reduce((a, b) => a + b.minutes, 0),
    [englishSessions, weekStartISO, todayISO]
  );
  const streak = useMemo(
    () => computeCurrentAreaStreak(todayISO, studySessions, 'English'),
    [todayISO, studySessions]
  );

  // Recent sessions with ratings for the line chart (oldest -> newest)
  const ratingSeries = useMemo(() => {
    return englishSessions
      .filter((s) => s.fluency || s.confidence || s.clarity)
      .slice(0, 10)
      .reverse()
      .map((s) => ({
        id: s.id,
        label: s.date.slice(5),
        fluency: s.fluency ?? null,
        confidence: s.confidence ?? null,
        clarity: s.clarity ?? null,
      }));
  }, [englishSessions]);

  const dailyReviewWords = useMemo(() => {
    return englishWords
      .filter((w) => w.lastReviewed !== todayISO)
      .slice(0, 5);
  }, [englishWords, todayISO]);

  const currentMonthKey = todayISO.slice(0, 7);
  const currentMonthRec = monthlyRecordings.find((r) => r.monthKey === currentMonthKey);
  const previousMonthRec = monthlyRecordings.find((r) => r.monthKey && r.monthKey < currentMonthKey);

  const handleAddWord = (e: React.FormEvent) => {
    e.preventDefault();
    if (!wordText.trim() || !wordMeaning.trim()) return;
    onAddEnglishWord({
      word: wordText.trim(),
      meaning: wordMeaning.trim(),
      example: wordExample.trim(),
    });
    setWordText('');
    setWordMeaning('');
    setWordExample('');
  };

  // Build SVG polyline path helper
  const buildPolyline = (key: 'fluency' | 'confidence' | 'clarity', width: number, height: number) => {
    const pts: string[] = [];
    const n = ratingSeries.length;
    if (n === 0) return '';
    ratingSeries.forEach((pt, idx) => {
      const val = pt[key];
      if (val == null) return;
      const x = n === 1 ? width / 2 : (idx / (n - 1)) * (width - 24) + 12;
      const y = height - 10 - ((val - 1) / 4) * (height - 20);
      pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
    });
    return pts.join(' ');
  };

  return (
    <div className="space-y-4">
      {/* Topic of the Day */}
      <section className="ys-card p-4 space-y-2">
        <div className="text-xs font-semibold" style={{color: 'var(--primary)'}}>
          {isBn ? 'আজকের টপিক (১–২ মিনিট বলুন)' : 'Topic of the day (speak 1–2 min)'}
        </div>
        <p className="text-sm leading-relaxed" style={{color: 'var(--text)'}}>
          {topicOfDay}
        </p>
      </section>

      {/* Progress View + Self-Ratings Line Chart */}
      <section className="ys-card p-4 space-y-3">
        <h2 className="text-sm font-semibold" style={{color: 'var(--text)'}}>
          {isBn ? 'ইংরেজি অগ্রগতি' : 'Speaking progress'}
        </h2>
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="ys-surface-subtle p-2.5">
            <div className="text-[10px]" style={{color: 'var(--text-muted)'}}>
              {isBn ? 'এই সপ্তাহ' : 'This week'}
            </div>
            <div className="text-sm font-semibold ys-num mt-0.5" style={{color: 'var(--text)'}}>
              {fmtNum(weekMinutes, bn)}m
            </div>
          </div>
          <div className="ys-surface-subtle p-2.5">
            <div className="text-[10px]" style={{color: 'var(--text-muted)'}}>
              {isBn ? 'শেখা শব্দ' : 'Words learned'}
            </div>
            <div className="text-sm font-semibold ys-num mt-0.5" style={{color: 'var(--success)'}}>
              {fmtNum(englishWords.length, bn)}
            </div>
          </div>
          <div className="ys-surface-subtle p-2.5">
            <div className="text-[10px]" style={{color: 'var(--text-muted)'}}>
              {isBn ? 'স্ট্রিক' : 'Streak'}
            </div>
            <div className="text-sm font-semibold ys-num mt-0.5" style={{color: 'var(--primary)'}}>
              {fmtNum(streak, bn)}d
            </div>
          </div>
        </div>

        {ratingSeries.length >= 2 && (
          <div className="ys-surface-subtle p-3 space-y-2">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-medium" style={{color: 'var(--text)'}}>
                {isBn ? 'সেলফ-রেটিং ট্রেন্ড (১–৫)' : 'Self-rating trend (1–5)'}
              </span>
              <div className="flex items-center gap-2.5 text-[10px]" style={{color: 'var(--text-muted)'}}>
                <span className="flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full" style={{backgroundColor: 'var(--primary)'}} />
                  Fluency
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full" style={{backgroundColor: 'var(--success)'}} />
                  Confidence
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full" style={{backgroundColor: 'var(--warning)'}} />
                  Clarity
                </span>
              </div>
            </div>
            <svg viewBox="0 0 280 96" className="w-full h-24 overflow-visible">
              {[1, 3, 5].map((lv) => {
                const y = 86 - ((lv - 1) / 4) * 76;
                return (
                  <g key={lv}>
                    <line x1="12" x2="268" y1={y} y2={y} stroke="var(--border)" strokeDasharray="3 3" strokeWidth="1" />
                    <text x="0" y={y + 3} fontSize="9" fill="var(--text-muted)">{lv}</text>
                  </g>
                );
              })}
              <polyline fill="none" stroke="var(--primary)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" points={buildPolyline('fluency', 280, 96)} />
              <polyline fill="none" stroke="var(--success)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" points={buildPolyline('confidence', 280, 96)} />
              <polyline fill="none" stroke="var(--warning)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" points={buildPolyline('clarity', 280, 96)} />
            </svg>
          </div>
        )}
      </section>

      {/* Monthly Check (Device-only comparison) */}
      <section className="ys-card p-4 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold" style={{color: 'var(--text)'}}>
              {isBn ? 'মাসিক চেক (ডিভাইসে সংরক্ষিত)' : 'Monthly check (device only)'}
            </h2>
            <p className="text-xs mt-0.5 leading-relaxed" style={{color: 'var(--text-muted)'}}>
              {MONTHLY_CHECK_PROMPT}
            </p>
          </div>
          {isRecordingMonthly && (
            <span className="text-xs font-semibold ys-num shrink-0" style={{color: 'var(--danger)'}}>
              {fmtNum(monthlyRecSec, bn)}s
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={isRecordingMonthly ? onStopMonthlyRecording : onStartMonthlyRecording}
          className={`w-full min-h-[46px] text-xs font-medium inline-flex items-center justify-center gap-2 ${
            isRecordingMonthly ? 'ys-btn-secondary' : 'ys-btn-primary'
          }`}
          style={isRecordingMonthly ? {color: 'var(--danger)', borderColor: 'var(--danger)'} : undefined}
        >
          {isRecordingMonthly ? <Square className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          <span>
            {isRecordingMonthly
              ? isBn ? 'মাসিক রেকর্ডিং থামান' : 'Stop & save monthly check'
              : currentMonthRec
                ? isBn ? 'এই মাসের চেক আবার রেকর্ড করুন' : `Re-record ${currentMonthKey} check`
                : isBn ? `এই মাসের চেক রেকর্ড করুন (${currentMonthKey})` : `Record ${currentMonthKey} check`}
          </span>
        </button>

        {(currentMonthRec || previousMonthRec) && (
          <div className="grid gap-2.5 sm:grid-cols-2 pt-1">
            {previousMonthRec && (
              <div className="ys-surface-subtle p-3 space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold" style={{color: 'var(--text-muted)'}}>
                    {isBn ? 'আগের মাস' : 'Previous'} ({previousMonthRec.monthKey})
                  </span>
                  <span className="ys-num" style={{color: 'var(--text-muted)'}}>{fmtNum(previousMonthRec.durationSec, bn)}s</span>
                </div>
                <audio controls src={previousMonthRec.url} className="w-full h-9" />
              </div>
            )}
            {currentMonthRec && (
              <div className="ys-surface-subtle p-3 space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold" style={{color: 'var(--primary)'}}>
                    {isBn ? 'এই মাস' : 'Current'} ({currentMonthRec.monthKey})
                  </span>
                  <button
                    type="button"
                    onClick={() => onDeleteRecording(currentMonthRec.id)}
                    aria-label="Delete monthly recording"
                    style={{color: 'var(--text-muted)'}}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <audio controls src={currentMonthRec.url} className="w-full h-9" />
              </div>
            )}
          </div>
        )}
      </section>

      {/* Daily Review of 5 Words */}
      {dailyReviewWords.length > 0 && (
        <section className="ys-card p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold" style={{color: 'var(--text)'}}>
              {isBn ? 'আজকের ৫ শব্দ রিভিউ' : 'Daily review (up to 5 words)'}
            </h2>
            <span className="text-xs ys-num" style={{color: 'var(--text-muted)'}}>
              {fmtNum(dailyReviewWords.length, bn)}
            </span>
          </div>
          <div className="divide-y" style={{borderColor: 'var(--border)'}}>
            {dailyReviewWords.map((w) => (
              <div key={w.id} className="py-2 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-sm font-medium" style={{color: 'var(--text)'}}>{w.word}</div>
                  <div className="text-xs" style={{color: 'var(--text-muted)'}}>
                    {w.meaning}{w.example ? ` — "${w.example}"` : ''}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onMarkWordReviewed(w.id)}
                  className="ys-btn-secondary min-h-[36px] px-2.5 text-[11px] font-medium inline-flex items-center gap-1 shrink-0"
                >
                  <Check className="w-3.5 h-3.5" style={{color: 'var(--success)'}} />
                  <span>{isBn ? 'পড়েছি' : 'Done'}</span>
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* New Words & Phrases Log */}
      <section className="ys-card p-4 space-y-3">
        <h2 className="text-sm font-semibold" style={{color: 'var(--text)'}}>
          {isBn ? 'নতুন শব্দ ও ফ্রেজ' : 'New words & phrases'}
        </h2>
        <form onSubmit={handleAddWord} className="space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              value={wordText}
              onChange={(e) => setWordText(e.target.value)}
              maxLength={60}
              placeholder={isBn ? 'শব্দ বা ফ্রেজ' : 'Word or phrase'}
              className="ys-input min-h-[44px] px-3 text-sm"
            />
            <input
              type="text"
              value={wordMeaning}
              onChange={(e) => setWordMeaning(e.target.value)}
              maxLength={100}
              placeholder={isBn ? 'অর্থ' : 'Meaning'}
              className="ys-input min-h-[44px] px-3 text-sm"
            />
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={wordExample}
              onChange={(e) => setWordExample(e.target.value)}
              maxLength={160}
              placeholder={isBn ? 'নিজের উদাহরণ বাক্য (ঐচ্ছিক)' : 'Your example sentence (optional)'}
              className="ys-input flex-1 min-h-[44px] px-3 text-xs"
            />
            <button type="submit" className="ys-btn-primary min-h-[44px] px-4 text-xs font-medium inline-flex items-center gap-1 shrink-0">
              <Plus className="w-4 h-4" />
              <span>{isBn ? 'যোগ' : 'Add'}</span>
            </button>
          </div>
        </form>

        {englishWords.length === 0 ? (
          <p className="text-xs py-1" style={{color: 'var(--text-muted)'}}>
            {isBn ? 'এখনো কোনো শব্দ যোগ করা হয়নি।' : 'No words saved yet.'}
          </p>
        ) : (
          <div className="divide-y" style={{borderColor: 'var(--border)'}}>
            {englishWords.slice(0, 12).map((w) => (
              <div key={w.id} className="py-2 flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-sm font-medium" style={{color: 'var(--text)'}}>
                    {w.word} <span className="font-normal text-xs" style={{color: 'var(--text-muted)'}}>· {w.meaning}</span>
                  </div>
                  {w.example && (
                    <div className="text-xs italic mt-0.5" style={{color: 'var(--text-muted)'}}>
                      "{w.example}"
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => onDeleteEnglishWord(w.id)}
                  aria-label={`Delete ${w.word}`}
                  className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg shrink-0"
                  style={{color: 'var(--text-muted)'}}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
