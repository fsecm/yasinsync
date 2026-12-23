import React, {useState} from 'react';
import {X} from 'lucide-react';
import type {ExpenseCategory, Language, LearnArea} from '../types';
import {AREA_LABELS_BN, CATEGORY_LABELS_BN, EXPENSE_CATEGORIES, fmtNum, T} from '../utils/i18n';
import {NumberPad} from './NumberPad';

interface QuickAddSheetProps {
  open: boolean;
  onClose: () => void;
  language: Language;
  bnDigits: boolean;
  topics: string[];
  onAddExpense: (amount: number, category: ExpenseCategory, note?: string) => void;
  onAddStudy: (area: LearnArea, minutes: number, topic: string, platform?: string) => void;
  onAddTask: (title: string) => void;
  onAddEnglishWord?: (word: {word: string; meaning: string; example: string}) => void;
}

export const QuickAddSheet: React.FC<QuickAddSheetProps> = ({
  open,
  onClose,
  language,
  bnDigits,
  topics,
  onAddExpense,
  onAddStudy,
  onAddTask,
  onAddEnglishWord,
}) => {
  const [kind, setKind] = useState<'expense' | 'study' | 'task' | 'word'>('expense');
  const [amountStr, setAmountStr] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('Food');
  const [expNote, setExpNote] = useState('');

  const [studyArea, setStudyArea] = useState<LearnArea>('Cyber');
  const [minutes, setMinutes] = useState(25);
  const [topic, setTopic] = useState(topics[0] ?? 'Networking');
  const [platform, setPlatform] = useState('TryHackMe');

  const [taskTitle, setTaskTitle] = useState('');

  const [wordText, setWordText] = useState('');
  const [wordMeaning, setWordMeaning] = useState('');
  const [wordExample, setWordExample] = useState('');

  if (!open) return null;
  const t = T[language];
  const isBn = language === 'bn';

  const handleClose = () => {
    setAmountStr('');
    setExpNote('');
    setTaskTitle('');
    setWordText('');
    setWordMeaning('');
    setWordExample('');
    onClose();
  };

  const handleSubmitExpense = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(amountStr);
    if (!num || num <= 0) return;
    onAddExpense(num, category, expNote.trim() || undefined);
    handleClose();
  };

  const handleSubmitStudy = (e: React.FormEvent) => {
    e.preventDefault();
    onAddStudy(studyArea, Math.max(1, minutes), studyArea === 'Cyber' ? topic : studyArea, platform.trim() || undefined);
    handleClose();
  };

  const handleSubmitTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    onAddTask(taskTitle.trim());
    handleClose();
  };

  const handleSubmitWord = (e: React.FormEvent) => {
    e.preventDefault();
    if (!wordText.trim() || !wordMeaning.trim()) return;
    onAddEnglishWord?.({
      word: wordText.trim(),
      meaning: wordMeaning.trim(),
      example: wordExample.trim(),
    });
    handleClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div
        className="ys-sheet-enter w-full max-w-md rounded-t-2xl sm:rounded-2xl border overflow-hidden"
        style={{backgroundColor: 'var(--surface)', borderColor: 'var(--border)'}}
      >
        {/* Header */}
        <div className="px-4 py-3 border-b flex items-center justify-between" style={{borderColor: 'var(--border)'}}>
          <h2 className="text-base font-semibold" style={{color: 'var(--text)'}}>
            {t.quickAdd}
          </h2>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close quick add"
            className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center rounded-xl"
            style={{color: 'var(--text-muted)'}}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 4-option switcher */}
        <div className="px-4 pt-3">
          <div
            className="grid grid-cols-4 p-1 rounded-xl border"
            style={{backgroundColor: 'var(--surface-subtle)', borderColor: 'var(--border)'}}
          >
            {([
              {id: 'expense', label: t.expense},
              {id: 'study', label: t.study},
              {id: 'task', label: t.task},
              {id: 'word', label: isBn ? 'শব্দ' : 'Word'},
            ] as const).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setKind(item.id)}
                className="min-h-[40px] rounded-lg text-xs font-medium transition-colors"
                style={{
                  backgroundColor: kind === item.id ? 'var(--surface)' : 'transparent',
                  color: kind === item.id ? 'var(--text)' : 'var(--text-muted)',
                }}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div className="p-4 max-h-[75vh] overflow-y-auto ys-pb-safe">
          {kind === 'expense' && (
            <form onSubmit={handleSubmitExpense} className="space-y-3">
              <div className="ys-surface-subtle px-4 py-3 flex items-baseline justify-between">
                <span className="text-3xl font-semibold ys-num" style={{color: 'var(--text)'}}>
                  {amountStr ? fmtNum(amountStr, bnDigits) : fmtNum('0', bnDigits)}
                </span>
                <span className="text-sm" style={{color: 'var(--text-muted)'}}>
                  {language === 'bn' ? 'টাকা' : 'BDT'}
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {EXPENSE_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className="min-h-[38px] px-3 rounded-full text-xs font-medium border"
                    style={{
                      backgroundColor: category === cat ? 'var(--primary-soft)' : 'var(--surface)',
                      borderColor: category === cat ? 'var(--primary)' : 'var(--border)',
                      color: category === cat ? 'var(--primary)' : 'var(--text-muted)',
                    }}
                  >
                    {language === 'bn' ? CATEGORY_LABELS_BN[cat] : cat}
                  </button>
                ))}
              </div>

              <input
                type="text"
                value={expNote}
                onChange={(e) => setExpNote(e.target.value)}
                maxLength={80}
                placeholder={t.noteOptional}
                className="ys-input w-full min-h-[46px] px-3.5 text-sm"
              />

              <NumberPad value={amountStr} onChange={setAmountStr} />

              <button
                type="submit"
                disabled={!Number(amountStr)}
                className="ys-btn-primary w-full min-h-[50px] text-sm font-medium disabled:opacity-45"
              >
                {t.save}
              </button>
            </form>
          )}

          {kind === 'study' && (
            <form onSubmit={handleSubmitStudy} className="space-y-4">
              <div className="grid grid-cols-3 gap-1.5">
                {(['Cyber', 'Research', 'English'] as LearnArea[]).map((a) => (
                  <button
                    key={a}
                    type="button"
                    onClick={() => setStudyArea(a)}
                    className="min-h-[42px] rounded-xl border text-xs font-medium transition-colors"
                    style={{
                      backgroundColor: studyArea === a ? 'var(--primary-soft)' : 'var(--surface)',
                      borderColor: studyArea === a ? 'var(--primary)' : 'var(--border)',
                      color: studyArea === a ? 'var(--primary)' : 'var(--text-muted)',
                    }}
                  >
                    {language === 'bn' ? AREA_LABELS_BN[a] : a}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-4 gap-2">
                {[15, 25, 45, 60].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMinutes(m)}
                    className="min-h-[48px] rounded-xl border text-sm font-medium ys-num"
                    style={{
                      backgroundColor: minutes === m ? 'var(--primary-soft)' : 'var(--surface)',
                      borderColor: minutes === m ? 'var(--primary)' : 'var(--border)',
                      color: minutes === m ? 'var(--primary)' : 'var(--text)',
                    }}
                  >
                    {fmtNum(m, bnDigits)}m
                  </button>
                ))}
              </div>

              <label className="space-y-1 block">
                <span className="text-xs font-medium" style={{color: 'var(--text-muted)'}}>
                  {language === 'bn' ? 'মিনিট' : 'Minutes'}
                </span>
                <input
                  type="number"
                  inputMode="numeric"
                  min="1"
                  max="480"
                  value={minutes}
                  onChange={(e) => setMinutes(Number(e.target.value) || 0)}
                  className="ys-input w-full min-h-[48px] px-3.5 text-base ys-num"
                />
              </label>

              {studyArea === 'Cyber' && (
                <label className="space-y-1 block">
                  <span className="text-xs font-medium" style={{color: 'var(--text-muted)'}}>
                    {language === 'bn' ? 'বিষয়' : 'Topic'}
                  </span>
                  <select
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    className="ys-input w-full min-h-[48px] px-3 text-sm"
                  >
                    {topics.map((tp) => (
                      <option key={tp} value={tp}>{tp}</option>
                    ))}
                  </select>
                </label>
              )}

              <label className="space-y-1 block">
                <span className="text-xs font-medium" style={{color: 'var(--text-muted)'}}>
                  {language === 'bn' ? 'প্ল্যাটফর্ম (ঐচ্ছিক)' : 'Platform (optional)'}
                </span>
                <input
                  type="text"
                  value={platform}
                  onChange={(e) => setPlatform(e.target.value)}
                  placeholder="TryHackMe, HackTheBox, Notes..."
                  className="ys-input w-full min-h-[48px] px-3.5 text-sm"
                />
              </label>

              <button type="submit" className="ys-btn-primary w-full min-h-[50px] text-sm font-medium">
                {language === 'bn' ? 'স্টাডি লগ করুন' : 'Log Study Session'}
              </button>
            </form>
          )}

          {kind === 'task' && (
            <form onSubmit={handleSubmitTask} className="space-y-4">
              <input
                type="text"
                autoFocus
                required
                maxLength={100}
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                placeholder={isBn ? 'আজকের একটি কাজ...' : 'One clear task for today...'}
                className="ys-input w-full min-h-[48px] px-3.5 text-base"
              />
              <button type="submit" className="ys-btn-primary w-full min-h-[50px] text-sm font-medium">
                {isBn ? 'কাজ যোগ করুন' : 'Add Task'}
              </button>
            </form>
          )}

          {kind === 'word' && (
            <form onSubmit={handleSubmitWord} className="space-y-3">
              <input
                type="text"
                autoFocus
                required
                maxLength={60}
                value={wordText}
                onChange={(e) => setWordText(e.target.value)}
                placeholder={isBn ? 'নতুন ইংরেজি শব্দ বা ফ্রেজ' : 'New word or phrase'}
                className="ys-input w-full min-h-[48px] px-3.5 text-base"
              />
              <input
                type="text"
                required
                maxLength={120}
                value={wordMeaning}
                onChange={(e) => setWordMeaning(e.target.value)}
                placeholder={isBn ? 'অর্থ (বাংলা বা ইংরেজিতে)' : 'Meaning'}
                className="ys-input w-full min-h-[48px] px-3.5 text-sm"
              />
              <input
                type="text"
                maxLength={180}
                value={wordExample}
                onChange={(e) => setWordExample(e.target.value)}
                placeholder={isBn ? 'নিজের একটি উদাহরণ বাক্য (ঐচ্ছিক)' : 'Your example sentence (optional)'}
                className="ys-input w-full min-h-[48px] px-3.5 text-sm"
              />
              <button
                type="submit"
                disabled={!wordText.trim() || !wordMeaning.trim()}
                className="ys-btn-primary w-full min-h-[50px] text-sm font-medium disabled:opacity-45"
              >
                {isBn ? 'শব্দ সংরক্ষণ করুন' : 'Save Word'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
