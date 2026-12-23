import React, {useEffect, useMemo, useRef, useState} from 'react';
import {Mic, Pause, Play, Plus, RotateCcw, Square, Trash2} from 'lucide-react';
import type {
  AppSettings,
  EnglishActivityType,
  EnglishWord,
  LearnArea,
  ReadingListItem,
  ResearchActivityType,
  ResearchNote,
  ResearchTopic,
  StudySession,
} from '../types';
import {
  deleteLocalRecording,
  listLocalRecordings,
  saveLocalRecording,
  type LocalAudioRecording,
} from '../services/localAudioStore';
import {addDays, AREA_LABELS_BN, fmtNum, weekdayLabel} from '../utils/i18n';
import {LearnEnglishPanel, MONTHLY_CHECK_PROMPT} from './LearnEnglishPanel';
import {LearnResearchPanel} from './LearnResearchPanel';

interface LearnViewProps {
  todayISO: string;
  settings: AppSettings;
  studySessions: StudySession[];
  topics: string[];
  researchTopics: ResearchTopic[];
  readingList: ReadingListItem[];
  researchNotes: ResearchNote[];
  englishWords: EnglishWord[];
  onAddSession: (session: Omit<StudySession, 'id' | 'createdAt'>) => void;
  onAddTopic: (topic: string) => void;
  onAddResearchTopic: (title: string, goal: string) => void;
  onUpdateResearchTopic: (id: string, patch: Partial<Pick<ResearchTopic, 'title' | 'goal' | 'archived'>>) => void;
  onAddReadingItem: (item: Omit<ReadingListItem, 'id' | 'createdAt'>) => void;
  onCycleReadingStatus: (id: string) => void;
  onDeleteReadingItem: (id: string) => void;
  onAddResearchNote: (note: Omit<ResearchNote, 'id' | 'createdAt'>) => void;
  onDeleteResearchNote: (id: string) => void;
  onAddEnglishWord: (word: Omit<EnglishWord, 'id' | 'createdAt'>) => void;
  onMarkWordReviewed: (id: string) => void;
  onDeleteEnglishWord: (id: string) => void;
}

const AREAS: LearnArea[] = ['Cyber', 'Research', 'English'];

const RESEARCH_ACTIVITIES: ResearchActivityType[] = [
  'Reading paper',
  'Reading article',
  'Experiment/Lab',
  'Note-taking',
  'Writing',
];

const ENGLISH_ACTIVITIES: EnglishActivityType[] = [
  'Speaking aloud',
  'Shadowing',
  'Recording myself',
  'Conversation with a friend',
  'Listening practice',
  'Vocabulary',
  'Writing a short paragraph',
];

export const LearnView: React.FC<LearnViewProps> = ({
  todayISO,
  settings,
  studySessions,
  topics,
  researchTopics,
  readingList,
  researchNotes,
  englishWords,
  onAddSession,
  onAddTopic,
  onAddResearchTopic,
  onUpdateResearchTopic,
  onAddReadingItem,
  onCycleReadingStatus,
  onDeleteReadingItem,
  onAddResearchNote,
  onDeleteResearchNote,
  onAddEnglishWord,
  onMarkWordReviewed,
  onDeleteEnglishWord,
}) => {
  const [area, setArea] = useState<LearnArea>('Cyber');
  const [seconds, setSeconds] = useState(0);
  const [running, setRunning] = useState(false);
  const startRef = useRef<number | null>(null);

  const [manualMin, setManualMin] = useState('25');
  const [topic, setTopic] = useState(topics[0] ?? 'Networking');
  const [note, setNote] = useState('');
  const [researchActivity, setResearchActivity] = useState<ResearchActivityType>('Reading paper');
  const [englishActivity, setEnglishActivity] = useState<EnglishActivityType>('Speaking aloud');
  const [fluency, setFluency] = useState(4);
  const [confidence, setConfidence] = useState(4);
  const [clarity, setClarity] = useState(4);
  const [hardNote, setHardNote] = useState('');
  const [newTopic, setNewTopic] = useState('');

  // Strictly local English speaking audio recordings (IndexedDB only)
  const [recordings, setRecordings] = useState<Array<LocalAudioRecording & {url: string}>>([]);
  const [isRecording, setIsRecording] = useState(false);
  const [recKind, setRecKind] = useState<'practice' | 'monthlyCheck'>('practice');
  const [recSec, setRecSec] = useState(0);
  const [recError, setRecError] = useState<string | null>(null);
  const mediaRecRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recStartRef = useRef<number>(0);

  const isBn = settings.language === 'bn';
  const bn = settings.banglaDigits;

  const activeResearchTopics = useMemo(
    () => researchTopics.filter((t) => !t.archived),
    [researchTopics]
  );

  useEffect(() => {
    if (area === 'Cyber') setTopic(topics[0] ?? 'Networking');
    else if (area === 'Research') setTopic(activeResearchTopics[0]?.title ?? '');
    else setTopic('Speaking practice');
  }, [area, topics, activeResearchTopics]);

  useEffect(() => {
    if (!running) {
      startRef.current = null;
      return;
    }
    if (!startRef.current) startRef.current = Date.now() - seconds * 1000;
    const id = window.setInterval(() => {
      if (!startRef.current) return;
      setSeconds(Math.floor((Date.now() - startRef.current) / 1000));
    }, 500);
    return () => window.clearInterval(id);
  }, [running, seconds]);

  useEffect(() => {
    if (area !== 'English') return;
    let active = true;
    listLocalRecordings()
      .then((rows) => {
        if (!active) return;
        setRecordings((prev) => {
          prev.forEach((p) => URL.revokeObjectURL(p.url));
          return rows.map((r) => ({...r, url: URL.createObjectURL(r.blob)}));
        });
      })
      .catch(() => {
        // Ignore IndexedDB unavailable errors silently
      });
    return () => {
      active = false;
    };
  }, [area]);

  useEffect(() => {
    if (!isRecording) return;
    const id = window.setInterval(() => {
      setRecSec(Math.floor((Date.now() - recStartRef.current) / 1000));
    }, 500);
    return () => window.clearInterval(id);
  }, [isRecording]);

  useEffect(() => {
    return () => {
      recordings.forEach((r) => URL.revokeObjectURL(r.url));
    };
  }, [recordings]);

  const startRecording = async (kind: 'practice' | 'monthlyCheck' = 'practice') => {
    setRecError(null);
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setRecError(isBn ? 'এই ব্রাউজারে রেকর্ডিং সমর্থিত নয়।' : 'Voice recording is not supported on this browser.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({audio: true});
      const mr = new MediaRecorder(stream);
      chunksRef.current = [];
      recStartRef.current = Date.now();
      setRecSec(0);
      setRecKind(kind);
      mr.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      mr.onstop = async () => {
        stream.getTracks().forEach((tr) => tr.stop());
        const durationSec = Math.max(1, Math.round((Date.now() - recStartRef.current) / 1000));
        const mimeType = mr.mimeType || 'audio/webm';
        const blob = new Blob(chunksRef.current, {type: mimeType});
        const monthKey = todayISO.slice(0, 7);
        const rec: LocalAudioRecording = {
          id: kind === 'monthlyCheck' ? `aud-monthly-${monthKey}-${Date.now()}` : `aud-${Date.now()}`,
          date: todayISO,
          topic: kind === 'monthlyCheck' ? MONTHLY_CHECK_PROMPT : (topic.trim() || 'Speaking practice'),
          durationSec,
          mimeType,
          blob,
          kind,
          monthKey: kind === 'monthlyCheck' ? monthKey : undefined,
          createdAt: new Date().toISOString(),
        };
        try {
          await saveLocalRecording(rec);
          const url = URL.createObjectURL(blob);
          setRecordings((prev) => [{...rec, url}, ...prev]);
        } catch {
          setRecError(isBn ? 'ডিভাইসে সংরক্ষণ করা যায়নি।' : 'Could not save recording on this device.');
        }
      };
      mr.start();
      mediaRecRef.current = mr;
      setIsRecording(true);
    } catch {
      setRecError(isBn ? 'মাইক্রোফোন অনুমতি দেওয়া হয়নি।' : 'Microphone permission was denied.');
    }
  };

  const stopRecording = () => {
    if (mediaRecRef.current && mediaRecRef.current.state !== 'inactive') {
      mediaRecRef.current.stop();
    }
    setIsRecording(false);
  };

  const removeRecording = async (id: string) => {
    await deleteLocalRecording(id).catch(() => {});
    setRecordings((prev) => {
      const targetItem = prev.find((r) => r.id === id);
      if (targetItem) URL.revokeObjectURL(targetItem.url);
      return prev.filter((r) => r.id !== id);
    });
  };

  const practiceRecordings = useMemo(
    () => recordings.filter((r) => r.kind !== 'monthlyCheck'),
    [recordings]
  );
  const monthlyRecordings = useMemo(
    () => recordings.filter((r) => r.kind === 'monthlyCheck'),
    [recordings]
  );

  const target =
    area === 'Cyber'
      ? settings.cyberTargetMinutes
      : area === 'Research'
      ? settings.researchTargetMinutes
      : settings.englishTargetMinutes;

  const areaSessions = useMemo(
    () => studySessions.filter((s) => s.area === area),
    [studySessions, area]
  );

  const todayMinutes = useMemo(
    () => areaSessions.filter((s) => s.date === todayISO).reduce((sum, s) => sum + s.minutes, 0),
    [areaSessions, todayISO]
  );

  const weekBars = useMemo(() => {
    const dates = Array.from({length: 7}, (_, i) => addDays(todayISO, -(6 - i)));
    const rows = dates.map((iso) => ({
      iso,
      min: areaSessions.filter((s) => s.date === iso).reduce((sum, s) => sum + s.minutes, 0),
    }));
    const total = rows.reduce((s, r) => s + r.min, 0);
    const maxVal = Math.max(target, ...rows.map((r) => r.min), 1);
    return {rows, total, maxVal};
  }, [areaSessions, todayISO, target]);

  const pct = target > 0 ? Math.min(100, (todayMinutes / target) * 100) : 0;
  const timerMins = String(Math.floor(seconds / 60)).padStart(2, '0');
  const timerSecs = String(seconds % 60).padStart(2, '0');

  const buildSessionPayload = (mins: number): Omit<StudySession, 'id' | 'createdAt'> => ({
    date: todayISO,
    area,
    minutes: mins,
    topic: topic.trim() || area,
    note: note.trim() || undefined,
    activityType:
      area === 'Research'
        ? researchActivity
        : area === 'English'
          ? englishActivity
          : undefined,
    fluency: area === 'English' ? fluency : undefined,
    confidence: area === 'English' ? confidence : undefined,
    clarity: area === 'English' ? clarity : undefined,
    hardNote: area === 'English' && hardNote.trim() ? hardNote.trim() : undefined,
  });

  const logTimer = () => {
    const mins = Math.max(1, Math.round(seconds / 60));
    onAddSession(buildSessionPayload(mins));
    setRunning(false);
    setSeconds(0);
    setNote('');
    setHardNote('');
  };

  const handleManualAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const mins = Number(manualMin);
    if (!mins || mins <= 0) return;
    onAddSession(buildSessionPayload(mins));
    setNote('');
    setHardNote('');
  };

  const handleAddTopic = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTopic.trim()) return;
    onAddTopic(newTopic);
    setTopic(newTopic.trim());
    setNewTopic('');
  };

  return (
    <div className="space-y-4 pb-6">
      {/* Top segmented control: Cyber | Research | English */}
      <div
        className="grid grid-cols-3 p-1 rounded-xl border"
        style={{backgroundColor: 'var(--surface-subtle)', borderColor: 'var(--border)'}}
      >
        {AREAS.map((a) => {
          const active = area === a;
          return (
            <button
              key={a}
              type="button"
              onClick={() => {
                setRunning(false);
                setArea(a);
              }}
              className="min-h-[44px] rounded-lg text-sm font-medium transition-colors"
              style={{
                backgroundColor: active ? 'var(--surface)' : 'transparent',
                color: active ? 'var(--primary)' : 'var(--text-muted)',
              }}
            >
              {isBn ? AREA_LABELS_BN[a] : a}
            </button>
          );
        })}
      </div>

      {/* Progress & Timer card */}
      <section className="ys-card p-5 space-y-4">
        <div className="flex items-baseline justify-between">
          <div>
            <div className="text-xs font-medium" style={{color: 'var(--text-muted)'}}>
              {isBn ? `${AREA_LABELS_BN[area]} · আজ` : `${area} · today`}
            </div>
            <div className="text-3xl font-semibold ys-num mt-0.5" style={{color: 'var(--text)'}}>
              {fmtNum(todayMinutes, bn)}{' '}
              <span className="text-base font-normal" style={{color: 'var(--text-muted)'}}>
                / {fmtNum(target, bn)} min
              </span>
            </div>
          </div>
          <span className="text-sm font-medium ys-num" style={{color: 'var(--primary)'}}>
            {fmtNum(Math.round(pct), bn)}%
          </span>
        </div>

        <div className="h-2.5 rounded-full overflow-hidden" style={{backgroundColor: 'var(--surface-subtle)'}}>
          <div
            className="h-full rounded-full ys-bar-fill"
            style={{width: `${pct}%`, backgroundColor: todayMinutes >= target ? 'var(--success)' : 'var(--primary)'}}
          />
        </div>

        {/* Simple start/stop timer */}
        <div className="ys-surface-subtle p-3.5 flex items-center justify-between gap-3">
          <div className="text-2xl font-semibold ys-num" style={{color: 'var(--text)'}}>
            {fmtNum(`${timerMins}:${timerSecs}`, bn)}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setRunning(false);
                setSeconds(0);
              }}
              aria-label="Reset timer"
              className="ys-btn-secondary min-w-[44px] min-h-[44px] flex items-center justify-center"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setRunning((r) => !r)}
              className="ys-btn-primary min-h-[44px] px-4 text-sm font-medium inline-flex items-center gap-1.5"
            >
              {running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              <span>{running ? (isBn ? 'বিরতি' : 'Pause') : (isBn ? 'শুরু' : 'Start')}</span>
            </button>
          </div>
        </div>
        {seconds >= 30 && (
          <button
            type="button"
            onClick={logTimer}
            className="ys-btn-secondary w-full min-h-[44px] text-sm font-medium"
          >
            {isBn ? `টাইমার লগ করুন (${fmtNum(Math.max(1, Math.round(seconds / 60)), bn)} মি.)` : `Save ${Math.max(1, Math.round(seconds / 60))} min session`}
          </button>
        )}
      </section>

      {/* Manual quick log */}
      <section className="ys-card p-4 space-y-3">
        <h2 className="text-sm font-semibold" style={{color: 'var(--text)'}}>
          {isBn ? 'সময় যোগ করুন' : 'Log session'}
        </h2>
        <form onSubmit={handleManualAdd} className="space-y-3">
          <div className="grid grid-cols-4 gap-2">
            {[15, 25, 45, 60].map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setManualMin(String(m))}
                className="min-h-[42px] rounded-xl border text-xs font-medium ys-num"
                style={{
                  backgroundColor: manualMin === String(m) ? 'var(--primary-soft)' : 'var(--surface)',
                  borderColor: manualMin === String(m) ? 'var(--primary)' : 'var(--border)',
                  color: manualMin === String(m) ? 'var(--primary)' : 'var(--text)',
                }}
              >
                {fmtNum(m, bn)}m
              </button>
            ))}
          </div>

          <div className="grid grid-cols-3 gap-2">
            <input
              type="number"
              inputMode="numeric"
              min="1"
              max="480"
              value={manualMin}
              onChange={(e) => setManualMin(e.target.value)}
              className="ys-input min-h-[46px] px-3 text-sm ys-num"
              placeholder="Min"
            />
            {area === 'Cyber' ? (
              <select
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                className="ys-input min-h-[46px] px-2.5 text-sm col-span-2"
              >
                {topics.map((tp) => (
                  <option key={tp} value={tp}>{tp}</option>
                ))}
              </select>
            ) : area === 'Research' && activeResearchTopics.length > 0 ? (
              <select
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                className="ys-input min-h-[46px] px-2.5 text-sm col-span-2"
              >
                {activeResearchTopics.map((tp) => (
                  <option key={tp.id} value={tp.title}>{tp.title}</option>
                ))}
              </select>
            ) : (
              <input
                type="text"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder={area === 'Research' ? 'Paper or subject' : 'Speaking topic'}
                className="ys-input min-h-[46px] px-3 text-sm col-span-2"
              />
            )}
          </div>

          {area === 'Research' && (
            <div className="space-y-1.5">
              <span className="text-xs block" style={{color: 'var(--text-muted)'}}>
                {isBn ? 'কাজের ধরন' : 'Activity type'}
              </span>
              <div className="flex flex-wrap gap-1.5">
                {RESEARCH_ACTIVITIES.map((act) => (
                  <button
                    key={act}
                    type="button"
                    onClick={() => setResearchActivity(act)}
                    className="min-h-[36px] px-3 rounded-full border text-xs font-medium"
                    style={{
                      backgroundColor: researchActivity === act ? 'var(--primary-soft)' : 'var(--surface)',
                      borderColor: researchActivity === act ? 'var(--primary)' : 'var(--border)',
                      color: researchActivity === act ? 'var(--primary)' : 'var(--text-muted)',
                    }}
                  >
                    {act}
                  </button>
                ))}
              </div>
            </div>
          )}

          {area === 'English' && (
            <div className="space-y-1.5">
              <span className="text-xs block" style={{color: 'var(--text-muted)'}}>
                {isBn ? 'ইংরেজি অনুশীলনের ধরন' : 'Activity'}
              </span>
              <div className="flex flex-wrap gap-1.5">
                {ENGLISH_ACTIVITIES.map((act) => (
                  <button
                    key={act}
                    type="button"
                    onClick={() => setEnglishActivity(act)}
                    className="min-h-[36px] px-3 rounded-full border text-xs font-medium"
                    style={{
                      backgroundColor: englishActivity === act ? 'var(--primary-soft)' : 'var(--surface)',
                      borderColor: englishActivity === act ? 'var(--primary)' : 'var(--border)',
                      color: englishActivity === act ? 'var(--primary)' : 'var(--text-muted)',
                    }}
                  >
                    {act}
                  </button>
                ))}
              </div>
            </div>
          )}

          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={120}
            placeholder={
              area === 'English'
                ? 'One-line note (optional)'
                : area === 'Research'
                ? 'One-line key takeaway from reading'
                : 'What I learned (optional)'
            }
            className="ys-input w-full min-h-[46px] px-3.5 text-sm"
          />

          {area === 'English' && (
            <div className="space-y-3">
              {[
                {label: isBn ? 'ফ্লুয়েন্সি (১–৫)' : 'Fluency (1–5)', val: fluency, set: setFluency},
                {label: isBn ? 'আত্মবিশ্বাস (১–৫)' : 'Confidence (1–5)', val: confidence, set: setConfidence},
                {label: isBn ? 'স্পষ্টতা (১–৫)' : 'Clarity (1–5)', val: clarity, set: setClarity},
              ].map((row) => (
                <div key={row.label} className="space-y-1">
                  <span className="text-xs block" style={{color: 'var(--text-muted)'}}>
                    {row.label}
                  </span>
                  <div className="grid grid-cols-5 gap-2">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => row.set(n)}
                        className="min-h-[40px] rounded-xl border text-sm font-medium ys-num"
                        style={{
                          backgroundColor: row.val === n ? 'var(--primary-soft)' : 'var(--surface)',
                          borderColor: row.val === n ? 'var(--primary)' : 'var(--border)',
                          color: row.val === n ? 'var(--primary)' : 'var(--text)',
                        }}
                      >
                        {fmtNum(n, bn)}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
              <input
                type="text"
                value={hardNote}
                onChange={(e) => setHardNote(e.target.value)}
                maxLength={140}
                placeholder={isBn ? 'আজ কোনটা কঠিন লাগল? (ঐচ্ছিক)' : 'What was hard today? (optional)'}
                className="ys-input w-full min-h-[44px] px-3.5 text-sm"
              />
            </div>
          )}

          <button type="submit" className="ys-btn-primary w-full min-h-[48px] text-sm font-medium inline-flex items-center justify-center gap-1.5">
            <Plus className="w-4 h-4" />
            <span>{isBn ? 'সেশন সংরক্ষণ' : 'Add Session'}</span>
          </button>
        </form>

        {area === 'Cyber' && (
          <form onSubmit={handleAddTopic} className="pt-2 border-t flex gap-2" style={{borderColor: 'var(--border)'}}>
            <input
              type="text"
              value={newTopic}
              onChange={(e) => setNewTopic(e.target.value)}
              placeholder={isBn ? 'নতুন টপিক যোগ করুন' : 'Add cyber topic...'}
              className="ys-input flex-1 min-h-[42px] px-3 text-xs"
            />
            <button type="submit" className="ys-btn-secondary min-h-[42px] px-3 text-xs font-medium">
              Add
            </button>
          </form>
        )}
      </section>

      {/* Local-only English audio practice + extended English panel */}
      {area === 'English' && (
        <>
          <section className="ys-card p-4 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold" style={{color: 'var(--text)'}}>
                  {isBn ? 'ভয়েস রেকর্ডিং (শুধু এই ডিভাইসে)' : 'Voice practice (device only)'}
                </h2>
                <p className="text-[11px] mt-0.5" style={{color: 'var(--text-muted)'}}>
                  {isBn
                    ? 'IndexedDB-তে লোকালি সংরক্ষিত — কখনো ক্লাউডে আপলোড হয় না।'
                    : 'Stored locally in IndexedDB — never uploaded to Firestore or Storage.'}
                </p>
              </div>
              {isRecording && recKind === 'practice' && (
                <span className="text-xs font-semibold ys-num shrink-0" style={{color: 'var(--danger)'}}>
                  {fmtNum(recSec, bn)}s
                </span>
              )}
            </div>

            {recError && (
              <p className="text-xs" style={{color: 'var(--danger)'}}>
                {recError}
              </p>
            )}

            <button
              type="button"
              onClick={isRecording && recKind === 'practice' ? stopRecording : () => startRecording('practice')}
              disabled={isRecording && recKind === 'monthlyCheck'}
              className={`w-full min-h-[48px] text-sm font-medium inline-flex items-center justify-center gap-2 disabled:opacity-45 ${
                isRecording && recKind === 'practice' ? 'ys-btn-secondary' : 'ys-btn-primary'
              }`}
              style={isRecording && recKind === 'practice' ? {color: 'var(--danger)', borderColor: 'var(--danger)'} : undefined}
            >
              {isRecording && recKind === 'practice' ? <Square className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              <span>
                {isRecording && recKind === 'practice'
                  ? isBn
                    ? 'রেকর্ডিং থামান ও সংরক্ষণ করুন'
                    : 'Stop & save locally'
                  : isBn
                  ? 'রেকর্ড শুরু করুন'
                  : 'Start recording'}
              </span>
            </button>

            {practiceRecordings.length > 0 && (
              <div className="divide-y pt-1" style={{borderColor: 'var(--border)'}}>
                {practiceRecordings.slice(0, 5).map((r) => (
                  <div key={r.id} className="py-2.5 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-medium truncate" style={{color: 'var(--text)'}}>
                          {r.topic}
                        </div>
                        <div className="text-[11px] ys-num" style={{color: 'var(--text-muted)'}}>
                          {r.date.slice(5)} · {fmtNum(r.durationSec, bn)}s
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeRecording(r.id)}
                        aria-label="Delete recording"
                        className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl shrink-0"
                        style={{color: 'var(--text-muted)'}}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <audio controls src={r.url} className="w-full h-9" />
                  </div>
                ))}
              </div>
            )}
          </section>

          <LearnEnglishPanel
            todayISO={todayISO}
            settings={settings}
            studySessions={studySessions}
            englishWords={englishWords}
            monthlyRecordings={monthlyRecordings}
            isRecordingMonthly={isRecording && recKind === 'monthlyCheck'}
            monthlyRecSec={recSec}
            onStartMonthlyRecording={() => startRecording('monthlyCheck')}
            onStopMonthlyRecording={stopRecording}
            onDeleteRecording={removeRecording}
            onAddEnglishWord={onAddEnglishWord}
            onMarkWordReviewed={onMarkWordReviewed}
            onDeleteEnglishWord={onDeleteEnglishWord}
          />
        </>
      )}

      {/* Extended Research panel */}
      {area === 'Research' && (
        <LearnResearchPanel
          todayISO={todayISO}
          settings={settings}
          studySessions={studySessions}
          researchTopics={researchTopics}
          readingList={readingList}
          researchNotes={researchNotes}
          onAddResearchTopic={onAddResearchTopic}
          onUpdateResearchTopic={onUpdateResearchTopic}
          onAddReadingItem={onAddReadingItem}
          onCycleReadingStatus={onCycleReadingStatus}
          onDeleteReadingItem={onDeleteReadingItem}
          onAddResearchNote={onAddResearchNote}
          onDeleteResearchNote={onDeleteResearchNote}
        />
      )}

      {/* This week chart */}
      <section className="ys-card p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold" style={{color: 'var(--text)'}}>
            {isBn ? 'এই সপ্তাহ' : 'This week'}
          </h2>
          <span className="text-xs font-medium ys-num" style={{color: 'var(--text-muted)'}}>
            {fmtNum(weekBars.total, bn)} min total
          </span>
        </div>
        <div className="flex items-end gap-1.5 h-24 pt-2">
          {weekBars.rows.map((r) => {
            const hPct = Math.max(4, (r.min / weekBars.maxVal) * 100);
            return (
              <div key={r.iso} className="flex-1 flex flex-col items-center gap-1 h-full justify-end">
                <div
                  title={`${r.iso}: ${r.min} min`}
                  className="w-full rounded-t-md ys-bar-fill"
                  style={{
                    height: `${r.min === 0 ? 4 : hPct}%`,
                    backgroundColor:
                      r.min === 0 ? 'var(--border)' : r.min >= target ? 'var(--success)' : 'var(--primary)',
                  }}
                />
                <span className="text-[10px]" style={{color: 'var(--text-muted)'}}>
                  {weekdayLabel(r.iso, settings.language)}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Recent notes */}
      <section className="ys-card p-4 space-y-2">
        <h2 className="text-sm font-semibold" style={{color: 'var(--text)'}}>
          {isBn ? 'সাম্প্রতিক নোট' : 'Recent logs'}
        </h2>
        <div className="divide-y" style={{borderColor: 'var(--border)'}}>
          {areaSessions.slice(0, 6).map((s) => (
            <div key={s.id} className="py-2.5 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="text-sm font-medium truncate" style={{color: 'var(--text)'}}>
                  {s.topic}
                </div>
                {s.note && (
                  <div className="text-xs mt-0.5" style={{color: 'var(--text-muted)'}}>
                    {s.note}
                  </div>
                )}
              </div>
              <div className="text-right shrink-0 ys-num">
                <div className="text-sm font-semibold" style={{color: 'var(--text)'}}>
                  {fmtNum(s.minutes, bn)}m
                </div>
                <div className="text-[11px]" style={{color: 'var(--text-muted)'}}>
                  {s.area === 'English' && (s.fluency || s.confidence || s.clarity)
                    ? `F${s.fluency ?? '-'} C${s.confidence ?? '-'} Cl${s.clarity ?? '-'}`
                    : s.activityType
                      ? s.activityType
                      : s.date.slice(5)}
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
