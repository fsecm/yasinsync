import React, {useMemo, useState} from 'react';
import {Archive, Check, ExternalLink, Plus, Search, Trash2} from 'lucide-react';
import type {
  AppSettings,
  ReadingListItem,
  ResearchNote,
  ResearchTopic,
  StudySession,
} from '../types';
import {addDays, fmtNum} from '../utils/i18n';
import {computeAreaStreak} from '../utils/scoring';

interface LearnResearchPanelProps {
  todayISO: string;
  settings: AppSettings;
  studySessions: StudySession[];
  researchTopics: ResearchTopic[];
  readingList: ReadingListItem[];
  researchNotes: ResearchNote[];
  onAddResearchTopic: (title: string, goal: string) => void;
  onUpdateResearchTopic: (id: string, patch: Partial<Pick<ResearchTopic, 'title' | 'goal' | 'archived'>>) => void;
  onAddReadingItem: (item: Omit<ReadingListItem, 'id' | 'createdAt'>) => void;
  onCycleReadingStatus: (id: string) => void;
  onDeleteReadingItem: (id: string) => void;
  onAddResearchNote: (note: Omit<ResearchNote, 'id' | 'createdAt'>) => void;
  onDeleteResearchNote: (id: string) => void;
}

function safeExternalUrl(raw?: string): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export const LearnResearchPanel: React.FC<LearnResearchPanelProps> = ({
  todayISO,
  settings,
  studySessions,
  researchTopics,
  readingList,
  researchNotes,
  onAddResearchTopic,
  onUpdateResearchTopic,
  onAddReadingItem,
  onCycleReadingStatus,
  onDeleteReadingItem,
  onAddResearchNote,
  onDeleteResearchNote,
}) => {
  const isBn = settings.language === 'bn';
  const bn = settings.banglaDigits;

  // Topics state
  const [topicTitle, setTopicTitle] = useState('');
  const [topicGoal, setTopicGoal] = useState('');
  const [showArchived, setShowArchived] = useState(false);

  // Reading list state
  const [rlTitle, setRlTitle] = useState('');
  const [rlUrl, setRlUrl] = useState('');
  const [rlType, setRlType] = useState<ReadingListItem['type']>('Paper');
  const [rlNotes, setRlNotes] = useState('');
  const [urlError, setUrlError] = useState<string | null>(null);

  // Research notes state
  const [noteTitle, setNoteTitle] = useState('');
  const [noteBody, setNoteBody] = useState('');
  const [noteTags, setNoteTags] = useState('');
  const [noteSearch, setNoteSearch] = useState('');

  const researchSessions = useMemo(
    () => studySessions.filter((s) => s.area === 'Research'),
    [studySessions]
  );

  const weekStartISO = addDays(todayISO, -6);
  const monthPrefix = todayISO.slice(0, 7);

  const weekMinutes = useMemo(
    () => researchSessions.filter((s) => s.date >= weekStartISO && s.date <= todayISO).reduce((a, b) => a + b.minutes, 0),
    [researchSessions, weekStartISO, todayISO]
  );
  const monthMinutes = useMemo(
    () => researchSessions.filter((s) => s.date.startsWith(monthPrefix)).reduce((a, b) => a + b.minutes, 0),
    [researchSessions, monthPrefix]
  );
  const weeklyGoal = settings.weeklyResearchGoalMinutes ?? 0;
  const weeklyPct = weeklyGoal > 0 ? Math.min(100, (weekMinutes / weeklyGoal) * 100) : 0;

  const papersDone = useMemo(
    () => readingList.filter((r) => r.status === 'Done').length,
    [readingList]
  );
  const longestStreak = useMemo(
    () => computeAreaStreak(todayISO, studySessions, 'Research'),
    [todayISO, studySessions]
  );

  const totalsByTopic = useMemo(() => {
    const map = new Map<string, number>();
    researchSessions.forEach((s) => {
      const k = s.topic.trim() || 'General';
      map.set(k, (map.get(k) ?? 0) + s.minutes);
    });
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [researchSessions]);

  const filteredNotes = useMemo(() => {
    const q = noteSearch.trim().toLowerCase();
    if (!q) return researchNotes;
    return researchNotes.filter(
      (n) =>
        n.title.toLowerCase().includes(q) ||
        n.content.toLowerCase().includes(q) ||
        n.tags.some((tg) => tg.toLowerCase().includes(q))
    );
  }, [researchNotes, noteSearch]);

  const visibleTopics = researchTopics.filter((t) => (showArchived ? true : !t.archived));

  const handleAddTopic = (e: React.FormEvent) => {
    e.preventDefault();
    if (!topicTitle.trim()) return;
    onAddResearchTopic(topicTitle.trim(), topicGoal.trim());
    setTopicTitle('');
    setTopicGoal('');
  };

  const handleAddReading = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rlTitle.trim()) return;
    let validUrl: string | undefined;
    if (rlUrl.trim()) {
      const checked = safeExternalUrl(rlUrl);
      if (!checked) {
        setUrlError(isBn ? 'সঠিক http:// বা https:// লিংক দিন।' : 'Enter a valid http:// or https:// link.');
        return;
      }
      validUrl = checked;
    }
    setUrlError(null);
    onAddReadingItem({
      title: rlTitle.trim(),
      url: validUrl,
      type: rlType,
      status: 'To read',
      keyNotes: rlNotes.trim() || undefined,
    });
    setRlTitle('');
    setRlUrl('');
    setRlNotes('');
  };

  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteTitle.trim() && !noteBody.trim()) return;
    const tags = noteTags
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    onAddResearchNote({
      title: noteTitle.trim() || (isBn ? 'নোট' : 'Research note'),
      content: noteBody.trim(),
      tags,
    });
    setNoteTitle('');
    setNoteBody('');
    setNoteTags('');
  };

  return (
    <div className="space-y-4">
      {/* Progress Summary */}
      <section className="ys-card p-4 space-y-3">
        <h2 className="text-sm font-semibold" style={{color: 'var(--text)'}}>
          {isBn ? 'রিসার্চ অগ্রগতি' : 'Research progress'}
        </h2>
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs ys-num">
            <span style={{color: 'var(--text-muted)'}}>
              {isBn ? 'সাপ্তাহিক লক্ষ্য' : 'Weekly goal'}
            </span>
            <span className="font-semibold" style={{color: 'var(--text)'}}>
              {fmtNum(weekMinutes, bn)} / {fmtNum(weeklyGoal, bn)}m
            </span>
          </div>
          <div className="h-2 rounded-full overflow-hidden" style={{backgroundColor: 'var(--surface-subtle)'}}>
            <div
              className="h-full rounded-full ys-bar-fill"
              style={{
                width: `${weeklyPct}%`,
                backgroundColor: weeklyGoal > 0 && weekMinutes >= weeklyGoal ? 'var(--success)' : 'var(--primary)',
              }}
            />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="ys-surface-subtle p-2.5">
            <div className="text-[10px]" style={{color: 'var(--text-muted)'}}>
              {isBn ? 'এই মাস' : 'This month'}
            </div>
            <div className="text-sm font-semibold ys-num mt-0.5" style={{color: 'var(--text)'}}>
              {fmtNum(monthMinutes, bn)}m
            </div>
          </div>
          <div className="ys-surface-subtle p-2.5">
            <div className="text-[10px]" style={{color: 'var(--text-muted)'}}>
              {isBn ? 'পড়া শেষ' : 'Completed'}
            </div>
            <div className="text-sm font-semibold ys-num mt-0.5" style={{color: 'var(--success)'}}>
              {fmtNum(papersDone, bn)}
            </div>
          </div>
          <div className="ys-surface-subtle p-2.5">
            <div className="text-[10px]" style={{color: 'var(--text-muted)'}}>
              {isBn ? 'সেরা স্ট্রিক' : 'Best streak'}
            </div>
            <div className="text-sm font-semibold ys-num mt-0.5" style={{color: 'var(--primary)'}}>
              {fmtNum(longestStreak, bn)}d
            </div>
          </div>
        </div>

        {totalsByTopic.length > 0 && (
          <div className="pt-2 border-t space-y-1.5" style={{borderColor: 'var(--border)'}}>
            <div className="text-[11px] font-medium" style={{color: 'var(--text-muted)'}}>
              {isBn ? 'টপিক অনুযায়ী মোট সময়' : 'Totals by topic'}
            </div>
            {totalsByTopic.slice(0, 5).map(([name, min]) => (
              <div key={name} className="flex items-center justify-between text-xs ys-num">
                <span className="truncate pr-2" style={{color: 'var(--text)'}}>{name}</span>
                <span className="font-semibold shrink-0" style={{color: 'var(--text-muted)'}}>{fmtNum(min, bn)}m</span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Research Topics */}
      <section className="ys-card p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold" style={{color: 'var(--text)'}}>
            {isBn ? 'রিসার্চ টপিক' : 'Research topics'}
          </h2>
          {researchTopics.some((t) => t.archived) && (
            <button
              type="button"
              onClick={() => setShowArchived((v) => !v)}
              className="text-xs font-medium"
              style={{color: 'var(--primary)'}}
            >
              {showArchived ? (isBn ? 'আর্কাইভ লুকান' : 'Hide archived') : (isBn ? 'আর্কাইভ দেখুন' : 'Show archived')}
            </button>
          )}
        </div>

        <form onSubmit={handleAddTopic} className="space-y-2">
          <input
            type="text"
            value={topicTitle}
            onChange={(e) => setTopicTitle(e.target.value)}
            maxLength={60}
            placeholder={isBn ? 'নতুন টপিক (যেমন: Malware analysis)' : 'New topic title'}
            className="ys-input w-full min-h-[44px] px-3 text-sm"
          />
          <div className="flex gap-2">
            <input
              type="text"
              value={topicGoal}
              onChange={(e) => setTopicGoal(e.target.value)}
              maxLength={100}
              placeholder={isBn ? 'ছোট লক্ষ্য (ঐচ্ছিক)' : 'Short goal (optional)'}
              className="ys-input flex-1 min-h-[44px] px-3 text-sm"
            />
            <button type="submit" className="ys-btn-primary min-h-[44px] px-4 text-xs font-medium inline-flex items-center gap-1 shrink-0">
              <Plus className="w-4 h-4" />
              <span>{isBn ? 'যোগ' : 'Add'}</span>
            </button>
          </div>
        </form>

        {visibleTopics.length === 0 ? (
          <p className="text-xs py-1" style={{color: 'var(--text-muted)'}}>
            {isBn ? 'এখনো কোনো রিসার্চ টপিক যোগ করা হয়নি।' : 'No research topics added yet.'}
          </p>
        ) : (
          <div className="divide-y" style={{borderColor: 'var(--border)'}}>
            {visibleTopics.map((tp) => (
              <div key={tp.id} className="py-2 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div
                    className={`text-sm font-medium truncate ${tp.archived ? 'line-through opacity-55' : ''}`}
                    style={{color: 'var(--text)'}}
                  >
                    {tp.title}
                  </div>
                  {tp.goal && (
                    <div className="text-xs truncate" style={{color: 'var(--text-muted)'}}>
                      {tp.goal}
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => onUpdateResearchTopic(tp.id, {archived: !tp.archived})}
                  aria-label={tp.archived ? 'Restore topic' : 'Archive topic'}
                  className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl shrink-0"
                  style={{color: 'var(--text-muted)'}}
                >
                  <Archive className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Reading List */}
      <section className="ys-card p-4 space-y-3">
        <h2 className="text-sm font-semibold" style={{color: 'var(--text)'}}>
          {isBn ? 'পড়ার তালিকা' : 'Reading list'}
        </h2>
        <form onSubmit={handleAddReading} className="space-y-2">
          <input
            type="text"
            value={rlTitle}
            onChange={(e) => setRlTitle(e.target.value)}
            maxLength={100}
            placeholder={isBn ? 'পেপার, আর্টিকেল বা বইয়ের নাম' : 'Paper, article, or book title'}
            className="ys-input w-full min-h-[44px] px-3 text-sm"
          />
          <div className="grid grid-cols-3 gap-2">
            <select
              value={rlType}
              onChange={(e) => setRlType(e.target.value as ReadingListItem['type'])}
              className="ys-input min-h-[44px] px-2 text-xs"
            >
              <option value="Paper">Paper</option>
              <option value="Article">Article</option>
              <option value="Book">Book</option>
              <option value="Report">Report</option>
            </select>
            <input
              type="url"
              value={rlUrl}
              onChange={(e) => setRlUrl(e.target.value)}
              placeholder="https://... (optional)"
              className="ys-input col-span-2 min-h-[44px] px-3 text-xs"
            />
          </div>
          {urlError && <p className="text-xs" style={{color: 'var(--danger)'}}>{urlError}</p>}
          <div className="flex gap-2">
            <input
              type="text"
              value={rlNotes}
              onChange={(e) => setRlNotes(e.target.value)}
              maxLength={140}
              placeholder={isBn ? 'মূল নোট (ঐচ্ছিক)' : 'Key notes (optional)'}
              className="ys-input flex-1 min-h-[44px] px-3 text-xs"
            />
            <button type="submit" className="ys-btn-primary min-h-[44px] px-4 text-xs font-medium shrink-0">
              {isBn ? 'যোগ' : 'Add'}
            </button>
          </div>
        </form>

        {readingList.length === 0 ? (
          <p className="text-xs py-1" style={{color: 'var(--text-muted)'}}>
            {isBn ? 'পড়ার তালিকা এখনো খালি।' : 'Your reading list is empty.'}
          </p>
        ) : (
          <div className="divide-y" style={{borderColor: 'var(--border)'}}>
            {readingList.map((item) => {
              const safeHref = safeExternalUrl(item.url);
              const statusColor =
                item.status === 'Done'
                  ? 'var(--success)'
                  : item.status === 'Reading'
                    ? 'var(--primary)'
                    : 'var(--text-muted)';
              return (
                <div key={item.id} className="py-2.5 flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm font-medium truncate" style={{color: 'var(--text)'}}>
                        {item.title}
                      </span>
                      {safeHref && (
                        <a
                          href={safeHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Open ${item.title}`}
                          className="shrink-0"
                          style={{color: 'var(--primary)'}}
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                    </div>
                    <div className="text-[11px]" style={{color: 'var(--text-muted)'}}>
                      {item.type}{item.keyNotes ? ` · ${item.keyNotes}` : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onCycleReadingStatus(item.id)}
                      className="ys-btn-secondary min-h-[36px] px-2.5 text-[11px] font-medium inline-flex items-center gap-1"
                      style={{color: statusColor}}
                    >
                      {item.status === 'Done' && <Check className="w-3 h-3" />}
                      {item.status}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteReadingItem(item.id)}
                      aria-label="Delete reading item"
                      className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg"
                      style={{color: 'var(--text-muted)'}}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Searchable Research Notes */}
      <section className="ys-card p-4 space-y-3">
        <h2 className="text-sm font-semibold" style={{color: 'var(--text)'}}>
          {isBn ? 'রিসার্চ নোট' : 'Research notes'}
        </h2>
        <form onSubmit={handleAddNote} className="space-y-2">
          <input
            type="text"
            value={noteTitle}
            onChange={(e) => setNoteTitle(e.target.value)}
            maxLength={80}
            placeholder={isBn ? 'নোটের শিরোনাম' : 'Note title'}
            className="ys-input w-full min-h-[44px] px-3 text-sm"
          />
          <textarea
            value={noteBody}
            onChange={(e) => setNoteBody(e.target.value)}
            rows={2}
            placeholder={isBn ? 'নোট লিখুন...' : 'Write key findings...'}
            className="ys-input w-full px-3 py-2 text-sm resize-none"
          />
          <div className="flex gap-2">
            <input
              type="text"
              value={noteTags}
              onChange={(e) => setNoteTags(e.target.value)}
              placeholder={isBn ? 'ট্যাগ (কমা দিয়ে)' : 'Tags (comma separated)'}
              className="ys-input flex-1 min-h-[44px] px-3 text-xs"
            />
            <button type="submit" className="ys-btn-primary min-h-[44px] px-4 text-xs font-medium shrink-0">
              {isBn ? 'সেভ' : 'Save'}
            </button>
          </div>
        </form>

        {researchNotes.length > 0 && (
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2" style={{color: 'var(--text-muted)'}} />
            <input
              type="search"
              value={noteSearch}
              onChange={(e) => setNoteSearch(e.target.value)}
              placeholder={isBn ? 'নোট বা ট্যাগ খুঁজুন...' : 'Search notes or tags...'}
              className="ys-input w-full min-h-[42px] pl-9 pr-3 text-xs"
            />
          </div>
        )}

        {filteredNotes.length === 0 ? (
          <p className="text-xs py-1" style={{color: 'var(--text-muted)'}}>
            {researchNotes.length === 0
              ? isBn ? 'এখনো কোনো নোট সংরক্ষিত হয়নি।' : 'No research notes saved yet.'
              : isBn ? 'কোনো মিল পাওয়া যায়নি।' : 'No matching notes found.'}
          </p>
        ) : (
          <div className="divide-y" style={{borderColor: 'var(--border)'}}>
            {filteredNotes.map((n) => (
              <div key={n.id} className="py-2.5 flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="text-sm font-medium" style={{color: 'var(--text)'}}>{n.title}</div>
                  {n.content && (
                    <p className="text-xs whitespace-pre-wrap" style={{color: 'var(--text-muted)'}}>{n.content}</p>
                  )}
                  {n.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-0.5">
                      {n.tags.map((tg) => (
                        <span
                          key={tg}
                          className="text-[10px] px-2 py-0.5 rounded-full border"
                          style={{borderColor: 'var(--border)', color: 'var(--text-muted)'}}
                        >
                          #{tg}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => onDeleteResearchNote(n.id)}
                  aria-label="Delete note"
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
