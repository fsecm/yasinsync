import React, {useEffect, useMemo, useState} from 'react';
import {Copy, Plus, Trash2, X} from 'lucide-react';
import type {Language, LibraryTask, PlanArea, PlannedTask, RepeatRule} from '../types';
import {AREA_LABELS_BN, fmtNum, fmtShortDate, parseISO, PLAN_AREAS} from '../utils/i18n';

interface MorningPlanSheetProps {
  open: boolean;
  onClose: () => void;
  todayISO: string;
  planDateISO?: string;
  language: Language;
  bnDigits: boolean;
  defaultDailyLimit: number;
  todayBudget: number;
  libraryTasks: LibraryTask[];
  existingPlan: PlannedTask[];
  yesterdayPlanCount?: number;
  onCopyYesterdayPlan?: () => void;
  onSavePlan: (items: PlannedTask[], budgetBDT: number, targetDateISO: string) => void;
  onAddLibraryTask: (task: Omit<LibraryTask, 'id' | 'createdAt'>) => void;
  onDeleteLibraryTask: (id: string) => void;
}

export const MorningPlanSheet: React.FC<MorningPlanSheetProps> = ({
  open,
  onClose,
  todayISO,
  planDateISO,
  language,
  bnDigits,
  defaultDailyLimit,
  todayBudget,
  libraryTasks,
  existingPlan,
  yesterdayPlanCount = 0,
  onCopyYesterdayPlan,
  onSavePlan,
  onAddLibraryTask,
  onDeleteLibraryTask,
}) => {
  const [selected, setSelected] = useState<Record<string, number>>({});
  const [budgetInput, setBudgetInput] = useState(String(todayBudget || defaultDailyLimit));
  const [showAddForm, setShowAddForm] = useState(false);

  const [newName, setNewName] = useState('');
  const [newArea, setNewArea] = useState<PlanArea>('Cyber');
  const [newTarget, setNewTarget] = useState(30);
  const [newUnit, setNewUnit] = useState<'min' | 'done'>('min');
  const [newRepeat, setNewRepeat] = useState<RepeatRule>('daily');

  const isBn = language === 'bn';
  const targetDate = planDateISO ?? todayISO;
  const isTomorrow = targetDate !== todayISO;

  useEffect(() => {
    if (!open) return;
    const init: Record<string, number> = {};
    if (existingPlan.length > 0) {
      for (const p of existingPlan) {
        if (p.libraryTaskId) init[p.libraryTaskId] = p.target;
      }
    } else {
      // Pre-select repeating daily/weekday tasks (Sun-Thu)
      const wd = parseISO(targetDate).getDay();
      const isWeekday = wd >= 0 && wd <= 4;
      for (const l of libraryTasks) {
        if (l.repeat === 'daily' || (l.repeat === 'weekdays' && isWeekday)) {
          init[l.id] = l.defaultTarget;
        }
      }
    }
    setSelected(init);
    setBudgetInput(String(todayBudget || defaultDailyLimit));
    setShowAddForm(false);
  }, [open, existingPlan, libraryTasks, targetDate, todayBudget, defaultDailyLimit]);

  const grouped = useMemo(() => {
    return PLAN_AREAS.map((area) => ({
      area,
      items: libraryTasks.filter((l) => l.area === area),
    })).filter((g) => g.items.length > 0);
  }, [libraryTasks]);

  if (!open) return null;

  const toggleItem = (l: LibraryTask) => {
    setSelected((prev) => {
      const next = {...prev};
      if (l.id in next) delete next[l.id];
      else next[l.id] = l.defaultTarget;
      return next;
    });
  };

  const setTarget = (id: string, val: number) => {
    setSelected((prev) => ({...prev, [id]: Math.max(1, val)}));
  };

  const handleSave = () => {
    const items: PlannedTask[] = [];
    for (const l of libraryTasks) {
      if (!(l.id in selected)) continue;
      const prev = existingPlan.find((p) => p.libraryTaskId === l.id);
      const target = selected[l.id];
      items.push({
        id: prev?.id ?? `pl-${l.id}-${targetDate}`,
        libraryTaskId: l.id,
        date: targetDate,
        name: l.name,
        area: l.area,
        target,
        unit: l.unit,
        progress: prev?.progress ?? 0,
        completed: prev ? (l.unit === 'min' ? prev.progress >= target : prev.completed) : false,
      });
    }
    const nextBudget = Math.max(0, Math.round(Number(budgetInput) || defaultDailyLimit));
    onSavePlan(items, nextBudget, targetDate);
    onClose();
  };

  const handleAddLib = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    onAddLibraryTask({
      name: newName.trim(),
      area: newArea,
      defaultTarget: newUnit === 'done' ? 1 : Math.max(5, Number(newTarget) || 30),
      unit: newUnit,
      repeat: newRepeat,
    });
    setNewName('');
    setShowAddForm(false);
  };

  const selectedCount = Object.keys(selected).length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="ys-sheet-enter w-full max-w-lg max-h-[90vh] flex flex-col rounded-t-2xl sm:rounded-2xl border overflow-hidden"
        style={{backgroundColor: 'var(--surface)', borderColor: 'var(--border)'}}
      >
        <div className="px-4 py-3 border-b flex items-center justify-between" style={{borderColor: 'var(--border)'}}>
          <div>
            <h2 className="text-base font-semibold" style={{color: 'var(--text)'}}>
              {isTomorrow
                ? isBn
                  ? 'আগামীকালের পরিকল্পনা'
                  : 'Plan tomorrow'
                : isBn
                  ? 'আজকের পরিকল্পনা করুন'
                  : 'Plan your day'}
            </h2>
            <p className="text-xs" style={{color: 'var(--text-muted)'}}>
              {isTomorrow
                ? fmtShortDate(targetDate, language, bnDigits)
                : isBn
                  ? 'কাজ বেছে নিন ও লক্ষ্য ঠিক করুন (১ মিনিটের কম)'
                  : 'Tap saved tasks to pick today’s plan (< 1 min)'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close morning plan"
            className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center rounded-xl"
            style={{color: 'var(--text-muted)'}}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 space-y-5 overflow-y-auto flex-1">
          {!isTomorrow && yesterdayPlanCount > 0 && onCopyYesterdayPlan && (
            <button
              type="button"
              onClick={() => {
                onCopyYesterdayPlan();
                onClose();
              }}
              className="ys-btn-secondary w-full min-h-[44px] px-3 text-xs font-medium inline-flex items-center justify-center gap-2"
            >
              <Copy className="w-4 h-4" />
              <span>
                {isBn
                  ? `গতকালের পরিকল্পনা কপি করুন (${fmtNum(yesterdayPlanCount, bnDigits)})`
                  : `Copy yesterday's plan (${yesterdayPlanCount})`}
              </span>
            </button>
          )}

          {/* Quick Today's Budget input */}
          <div className="ys-surface-subtle p-3.5 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xs font-semibold" style={{color: 'var(--text)'}}>
                {isBn ? 'আজকের বাজেট' : "Today's budget"}
              </div>
              <div className="text-[11px] ys-num" style={{color: 'var(--text-muted)'}}>
                {isBn ? `ডিফল্ট: ${fmtNum(defaultDailyLimit, bnDigits)} টাকা` : `Default: ${defaultDailyLimit} BDT`}
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <input
                type="number"
                inputMode="numeric"
                min="0"
                value={budgetInput}
                onChange={(e) => setBudgetInput(e.target.value)}
                aria-label="Today's budget in BDT"
                className="ys-input w-24 min-h-[44px] px-3 text-base font-semibold text-right ys-num"
              />
              <span className="text-xs font-medium" style={{color: 'var(--text-muted)'}}>
                {isBn ? '৳' : 'BDT'}
              </span>
            </div>
          </div>

          {/* Grouped saved task chips */}
          {grouped.map((group) => (
            <div key={group.area} className="space-y-2">
              <div className="text-xs font-semibold" style={{color: 'var(--text-muted)'}}>
                {isBn ? AREA_LABELS_BN[group.area] : group.area}
              </div>
              <div className="flex flex-wrap gap-2">
                {group.items.map((l) => {
                  const active = l.id in selected;
                  return (
                    <button
                      key={l.id}
                      type="button"
                      onClick={() => toggleItem(l)}
                      className="min-h-[42px] px-3.5 rounded-full border text-sm font-medium transition-colors"
                      style={{
                        backgroundColor: active ? 'var(--primary-soft)' : 'var(--surface)',
                        borderColor: active ? 'var(--primary)' : 'var(--border)',
                        color: active ? 'var(--primary)' : 'var(--text)',
                      }}
                    >
                      {l.name}
                      {l.repeat !== 'none' && (
                        <span className="ml-1.5 text-[11px] opacity-70">
                          · {l.repeat}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}

          {/* Target inputs for selected tasks */}
          {selectedCount > 0 && (
            <div className="pt-3 border-t space-y-2.5" style={{borderColor: 'var(--border)'}}>
              <div className="text-xs font-semibold" style={{color: 'var(--text-muted)'}}>
                {isBn ? 'আজকের লক্ষ্য' : 'Targets for today'} ({fmtNum(selectedCount, bnDigits)})
              </div>
              {libraryTasks
                .filter((l) => l.id in selected)
                .map((l) => (
                  <div
                    key={l.id}
                    className="ys-surface-subtle px-3 py-2 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium truncate" style={{color: 'var(--text)'}}>
                        {l.name}
                      </div>
                      <div className="text-[11px]" style={{color: 'var(--text-muted)'}}>
                        {isBn ? AREA_LABELS_BN[l.area] : l.area}
                      </div>
                    </div>
                    {l.unit === 'min' ? (
                      <div className="flex items-center gap-1.5 shrink-0">
                        <input
                          type="number"
                          inputMode="numeric"
                          min="5"
                          max="480"
                          value={selected[l.id]}
                          onChange={(e) => setTarget(l.id, Number(e.target.value) || 5)}
                          aria-label={`${l.name} minutes target`}
                          className="ys-input w-20 min-h-[40px] px-2.5 text-sm text-center ys-num"
                        />
                        <span className="text-xs" style={{color: 'var(--text-muted)'}}>min</span>
                      </div>
                    ) : (
                      <span className="text-xs px-2 ys-num" style={{color: 'var(--text-muted)'}}>
                        {isBn ? 'চেক-অফ' : 'Check off'}
                      </span>
                    )}
                  </div>
                ))}
            </div>
          )}

          {/* Saved Task Library Adder */}
          <div className="pt-3 border-t space-y-3" style={{borderColor: 'var(--border)'}}>
            <button
              type="button"
              onClick={() => setShowAddForm((v) => !v)}
              className="ys-btn-secondary w-full min-h-[44px] text-xs font-medium inline-flex items-center justify-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>{showAddForm ? (isBn ? 'ফর্ম লুকান' : 'Hide new task form') : (isBn ? 'লাইব্রেরিতে নতুন কাজ যোগ' : 'Add to saved task library')}</span>
            </button>

            {showAddForm && (
              <form onSubmit={handleAddLib} className="ys-surface-subtle p-3.5 space-y-3">
                <input
                  type="text"
                  required
                  maxLength={60}
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder={isBn ? 'কাজের নাম (যেমন: Wireshark lab)' : 'Task name (e.g. Wireshark lab)'}
                  className="ys-input w-full min-h-[44px] px-3 text-sm"
                />
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={newArea}
                    onChange={(e) => setNewArea(e.target.value as PlanArea)}
                    className="ys-input min-h-[44px] px-2.5 text-sm"
                  >
                    {PLAN_AREAS.map((a) => (
                      <option key={a} value={a}>{isBn ? AREA_LABELS_BN[a] : a}</option>
                    ))}
                  </select>
                  <select
                    value={newRepeat}
                    onChange={(e) => setNewRepeat(e.target.value as RepeatRule)}
                    className="ys-input min-h-[44px] px-2.5 text-sm"
                  >
                    <option value="none">{isBn ? 'রিপিট নেই' : 'No repeat'}</option>
                    <option value="daily">{isBn ? 'প্রতিদিন' : 'Repeat daily'}</option>
                    <option value="weekdays">{isBn ? 'সপ্তাহের দিন (রবি–বৃহঃ)' : 'Repeat weekdays'}</option>
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={newUnit}
                    onChange={(e) => setNewUnit(e.target.value as 'min' | 'done')}
                    className="ys-input min-h-[44px] px-2.5 text-sm"
                  >
                    <option value="min">{isBn ? 'মিনিট লক্ষ্য' : 'Minutes target'}</option>
                    <option value="done">{isBn ? 'শুধু চেক-অফ' : 'Simple checkbox'}</option>
                  </select>
                  {newUnit === 'min' && (
                    <input
                      type="number"
                      min="5"
                      max="480"
                      value={newTarget}
                      onChange={(e) => setNewTarget(Number(e.target.value) || 30)}
                      className="ys-input min-h-[44px] px-3 text-sm ys-num"
                      placeholder="Minutes"
                    />
                  )}
                </div>
                <button type="submit" className="ys-btn-primary w-full min-h-[44px] text-xs font-medium">
                  {isBn ? 'লাইব্রেরিতে সংরক্ষণ' : 'Save to Library'}
                </button>

                {/* Manage saved tasks */}
                <div className="pt-2 border-t space-y-1" style={{borderColor: 'var(--border)'}}>
                  {libraryTasks.map((l) => (
                    <div key={l.id} className="flex items-center justify-between text-xs py-1">
                      <span className="truncate" style={{color: 'var(--text-muted)'}}>
                        {l.name} ({l.area})
                      </span>
                      <button
                        type="button"
                        onClick={() => onDeleteLibraryTask(l.id)}
                        aria-label={`Remove ${l.name} from library`}
                        className="min-w-[36px] min-h-[36px] flex items-center justify-center"
                        style={{color: 'var(--danger)'}}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </form>
            )}
          </div>
        </div>

        <div className="p-4 border-t ys-pb-safe" style={{borderColor: 'var(--border)'}}>
          <button
            type="button"
            onClick={handleSave}
            className="ys-btn-primary w-full min-h-[50px] text-sm font-medium"
          >
            {isTomorrow
              ? isBn
                ? `কালকের পরিকল্পনা সেভ করুন (${fmtNum(selectedCount, bnDigits)})`
                : `Save tomorrow's plan (${selectedCount} selected)`
              : isBn
                ? `আজকের পরিকল্পনা সেভ করুন (${fmtNum(selectedCount, bnDigits)})`
                : `Save today's plan (${selectedCount} selected)`}
          </button>
        </div>
      </div>
    </div>
  );
};
