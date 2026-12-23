import React, {useRef, useState} from 'react';
import {Cloud, Copy, Download, LogOut, Palette, RefreshCw, RotateCcw, Upload, X} from 'lucide-react';
import type {AppSettings, ScoreWeights, ThemePreference} from '../types';
import {usePWAInstall} from '../hooks/usePWAInstall';
import {DEFAULT_SCORE_WEIGHTS, resolveScoreWeights} from '../utils/scoring';

interface SettingsSheetProps {
  open: boolean;
  onClose: () => void;
  settings: AppSettings;
  onSaveSettings: (next: AppSettings) => void;
  onOpenDesignSystem: () => void;
  onExportJSON: () => void;
  onImportJSON: (raw: string) => void;
  onResetAllData: () => Promise<void>;
  cloudMode?: 'local' | 'firebase';
  userEmail?: string | null;
  userUid?: string | null;
  allowedUidConfigured?: boolean;
  syncState?: 'idle' | 'syncing' | 'synced' | 'offline' | 'error';
  onSyncNow?: () => void;
  onSignOut?: () => void;
}

const SwitchRow: React.FC<{
  label: string;
  desc?: string;
  checked: boolean;
  onChange: (val: boolean) => void;
}> = ({label, desc, checked, onChange}) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    onClick={() => onChange(!checked)}
    className="w-full min-h-[48px] py-2 flex items-center justify-between gap-4 text-left"
  >
    <div className="min-w-0">
      <div className="text-sm font-medium" style={{color: 'var(--text)'}}>{label}</div>
      {desc && <div className="text-xs mt-0.5" style={{color: 'var(--text-muted)'}}>{desc}</div>}
    </div>
    <span
      className="relative inline-flex w-11 h-6 rounded-full shrink-0 items-center transition-colors"
      style={{backgroundColor: checked ? 'var(--primary)' : 'var(--border)'}}
    >
      <span
        className="w-5 h-5 rounded-full bg-white transition-transform"
        style={{transform: checked ? 'translateX(22px)' : 'translateX(2px)'}}
      />
    </span>
  </button>
);

export const SettingsSheet: React.FC<SettingsSheetProps> = ({
  open,
  onClose,
  settings,
  onSaveSettings,
  onOpenDesignSystem,
  onExportJSON,
  onImportJSON,
  onResetAllData,
  cloudMode = 'local',
  userEmail,
  userUid,
  allowedUidConfigured = false,
  syncState = 'idle',
  onSyncNow,
  onSignOut,
}) => {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [showMore, setShowMore] = useState(false);
  const [showWeights, setShowWeights] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [resetConfirmText, setResetConfirmText] = useState('');
  const [resetBusy, setResetBusy] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);
  const {isInstallable, isInstalled, install} = usePWAInstall();

  if (!open) return null;

  const update = (patch: Partial<AppSettings>) => {
    onSaveSettings({...settings, ...patch});
  };

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    try {
      const txt = await f.text();
      onImportJSON(txt);
      setMsg('Backup imported.');
    } catch {
      setMsg('Invalid JSON file.');
    }
    e.target.value = '';
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="ys-sheet-enter w-full max-w-md max-h-[90vh] flex flex-col rounded-t-2xl sm:rounded-2xl border overflow-hidden"
        style={{backgroundColor: 'var(--surface)', borderColor: 'var(--border)'}}
      >
        <div className="px-4 py-3 border-b flex items-center justify-between" style={{borderColor: 'var(--border)'}}>
          <h2 className="text-base font-semibold" style={{color: 'var(--text)'}}>
            {settings.language === 'bn' ? 'সেটিংস' : 'Settings'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center rounded-xl"
            style={{color: 'var(--text-muted)'}}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 space-y-5 overflow-y-auto flex-1 ys-pb-safe">
          {msg && (
            <div className="ys-surface-subtle px-3 py-2 text-xs font-medium" style={{color: 'var(--primary)'}}>
              {msg}
            </div>
          )}

          {isInstallable && !isInstalled && (
            <button
              type="button"
              onClick={install}
              className="ys-btn-primary w-full min-h-[48px] text-sm font-medium inline-flex items-center justify-center gap-2"
            >
              <Download className="w-4 h-4" />
              Install YasinSync App
            </button>
          )}

          {/* Account & Sync */}
          <div className="ys-surface-subtle p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Cloud className="w-4 h-4 shrink-0" style={{color: cloudMode === 'firebase' ? 'var(--primary)' : 'var(--text-muted)'}} />
                <div className="min-w-0">
                  <div className="text-xs font-semibold" style={{color: 'var(--text)'}}>
                    {cloudMode === 'firebase' ? 'Firebase Sync (yasinsync-9d5e0)' : 'Local offline mode'}
                  </div>
                  <div className="text-[11px] truncate" style={{color: 'var(--text-muted)'}}>
                    {cloudMode === 'firebase'
                      ? `${userEmail ?? 'Signed in'} · ${
                          syncState === 'syncing'
                            ? 'Syncing...'
                            : syncState === 'synced'
                            ? 'Synced'
                            : syncState === 'offline'
                            ? 'Offline cache active'
                            : syncState === 'error'
                            ? 'Sync pending (check rules/env)'
                            : 'Ready'
                        }`
                      : 'Add VITE_FIREBASE_* keys in .env to enable cloud sync'}
                  </div>
                </div>
              </div>
              {cloudMode === 'firebase' && onSyncNow && (
                <button
                  type="button"
                  onClick={onSyncNow}
                  aria-label="Sync now"
                  className="ys-btn-secondary min-w-[40px] min-h-[40px] flex items-center justify-center shrink-0"
                >
                  <RefreshCw className={`w-4 h-4 ${syncState === 'syncing' ? 'animate-spin' : ''}`} />
                </button>
              )}
            </div>

            {cloudMode === 'firebase' && userUid && !allowedUidConfigured && (
              <div className="text-[11px] leading-relaxed" style={{color: 'var(--warning)'}}>
                Setup step: copy your UID below into <code className="font-mono">VITE_ALLOWED_UID</code> and <code className="font-mono">firestore.rules</code>.
              </div>
            )}

            {cloudMode === 'firebase' && userUid && (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(userUid);
                      setMsg('UID copied to clipboard.');
                    } catch {
                      setMsg(`UID: ${userUid}`);
                    }
                  }}
                  className="ys-btn-secondary min-h-[40px] text-xs font-medium inline-flex items-center justify-center gap-1.5"
                >
                  <Copy className="w-3.5 h-3.5" />
                  Copy UID
                </button>
                {onSignOut && (
                  <button
                    type="button"
                    onClick={onSignOut}
                    className="ys-btn-secondary min-h-[40px] text-xs font-medium inline-flex items-center justify-center gap-1.5"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Sign out
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Core Limits */}
          <div className="space-y-3">
            <h3 className="text-xs font-semibold" style={{color: 'var(--text-muted)'}}>Daily defaults</h3>
            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1">
                <span className="text-xs block" style={{color: 'var(--text-muted)'}}>Daily limit (BDT)</span>
                <input
                  type="number"
                  min="1"
                  value={settings.dailyLimitBDT}
                  onChange={(e) => update({dailyLimitBDT: Math.max(1, Number(e.target.value) || 70)})}
                  className="ys-input w-full min-h-[46px] px-3 text-sm ys-num"
                />
              </label>
              <label className="space-y-1">
                <span className="text-xs block" style={{color: 'var(--text-muted)'}}>Cyber target (min)</span>
                <input
                  type="number"
                  min="5"
                  value={settings.cyberTargetMinutes}
                  onChange={(e) => update({cyberTargetMinutes: Math.max(5, Number(e.target.value) || 60)})}
                  className="ys-input w-full min-h-[46px] px-3 text-sm ys-num"
                />
              </label>
              <label className="space-y-1">
                <span className="text-xs block" style={{color: 'var(--text-muted)'}}>Research target (min)</span>
                <input
                  type="number"
                  min="0"
                  value={settings.researchTargetMinutes}
                  onChange={(e) => update({researchTargetMinutes: Math.max(0, Number(e.target.value) || 0)})}
                  className="ys-input w-full min-h-[46px] px-3 text-sm ys-num"
                />
              </label>
              <label className="space-y-1">
                <span className="text-xs block" style={{color: 'var(--text-muted)'}}>English target (min)</span>
                <input
                  type="number"
                  min="0"
                  value={settings.englishTargetMinutes}
                  onChange={(e) => update({englishTargetMinutes: Math.max(0, Number(e.target.value) || 0)})}
                  className="ys-input w-full min-h-[46px] px-3 text-sm ys-num"
                />
              </label>
              <label className="space-y-1 col-span-2">
                <span className="text-xs block" style={{color: 'var(--text-muted)'}}>Weekly research goal (min)</span>
                <input
                  type="number"
                  min="0"
                  value={settings.weeklyResearchGoalMinutes ?? 0}
                  onChange={(e) => update({weeklyResearchGoalMinutes: Math.max(0, Number(e.target.value) || 0)})}
                  className="ys-input w-full min-h-[46px] px-3 text-sm ys-num"
                />
              </label>
            </div>
            <SwitchRow
              label="Roll over unspent money"
              desc="Add yesterday's leftover BDT to today's limit"
              checked={settings.rolloverEnabled}
              onChange={(val) => update({rolloverEnabled: val})}
            />
            <SwitchRow
              label="Daily expense reminder"
              desc="Calm alert if no expenses are logged yet"
              checked={settings.expenseReminderEnabled}
              onChange={(val) => update({expenseReminderEnabled: val})}
            />
            {settings.expenseReminderEnabled && (
              <div className="flex items-center justify-between gap-3">
                <input
                  type="time"
                  value={settings.expenseReminderTime}
                  onChange={(e) => update({expenseReminderTime: e.target.value})}
                  aria-label="Expense reminder time"
                  className="ys-input min-h-[44px] px-3 text-sm ys-num"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (typeof Notification !== 'undefined' && Notification.permission !== 'granted') {
                      Notification.requestPermission().then((p) => {
                        setMsg(p === 'granted' ? 'Local notifications enabled.' : 'In-app reminder active.');
                      });
                    } else {
                      setMsg('Local reminder active.');
                    }
                  }}
                  className="ys-btn-secondary min-h-[44px] px-3 text-xs font-medium flex-1"
                >
                  Allow browser alert
                </button>
              </div>
            )}
          </div>

          {/* Theme & Language */}
          <div className="space-y-3 pt-3 border-t" style={{borderColor: 'var(--border)'}}>
            <div className="space-y-1.5">
              <span className="text-xs block" style={{color: 'var(--text-muted)'}}>Theme</span>
              <div className="grid grid-cols-3 gap-2">
                {(['light', 'dark', 'system'] as ThemePreference[]).map((th) => (
                  <button
                    key={th}
                    type="button"
                    onClick={() => update({theme: th})}
                    className="min-h-[44px] rounded-xl border text-xs font-medium capitalize"
                    style={{
                      backgroundColor: settings.theme === th ? 'var(--primary-soft)' : 'var(--surface)',
                      borderColor: settings.theme === th ? 'var(--primary)' : 'var(--border)',
                      color: settings.theme === th ? 'var(--primary)' : 'var(--text)',
                    }}
                  >
                    {th}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {(['en', 'bn'] as const).map((lng) => (
                <button
                  key={lng}
                  type="button"
                  onClick={() => update({language: lng})}
                  className="min-h-[44px] rounded-xl border text-xs font-medium"
                  style={{
                    backgroundColor: settings.language === lng ? 'var(--primary-soft)' : 'var(--surface)',
                    borderColor: settings.language === lng ? 'var(--primary)' : 'var(--border)',
                    color: settings.language === lng ? 'var(--primary)' : 'var(--text)',
                  }}
                >
                  {lng === 'en' ? 'English' : 'বাংলা'}
                </button>
              ))}
            </div>

            <SwitchRow
              label="Bangla digits (০১২৩)"
              checked={settings.banglaDigits}
              onChange={(val) => update({banglaDigits: val})}
            />
          </div>

          {/* View Design System */}
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenDesignSystem();
            }}
            className="ys-btn-secondary w-full min-h-[48px] px-3.5 text-sm font-medium inline-flex items-center justify-center gap-2"
          >
            <Palette className="w-4 h-4" />
            View Design System Preview
          </button>

          {/* Advanced options behind "More" */}
          <div className="pt-2 border-t" style={{borderColor: 'var(--border)'}}>
            <button
              type="button"
              onClick={() => setShowMore((m) => !m)}
              className="w-full min-h-[44px] text-xs font-semibold text-left"
              style={{color: 'var(--primary)'}}
            >
              {showMore ? 'Hide more options' : 'More options (limits, quiet hours, sections, backup)'}
            </button>

            {showMore && (
              <div className="space-y-4 pt-3">
                <div className="grid grid-cols-2 gap-3">
                  <label className="space-y-1">
                    <span className="text-xs block" style={{color: 'var(--text-muted)'}}>Weekly limit (opt.)</span>
                    <input
                      type="number"
                      value={settings.weeklyLimitBDT ?? ''}
                      onChange={(e) => update({weeklyLimitBDT: e.target.value ? Number(e.target.value) : null})}
                      className="ys-input w-full min-h-[44px] px-3 text-sm ys-num"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-xs block" style={{color: 'var(--text-muted)'}}>Monthly limit (opt.)</span>
                    <input
                      type="number"
                      value={settings.monthlyLimitBDT ?? ''}
                      onChange={(e) => update({monthlyLimitBDT: e.target.value ? Number(e.target.value) : null})}
                      className="ys-input w-full min-h-[44px] px-3 text-sm ys-num"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-xs block" style={{color: 'var(--text-muted)'}}>Morning reminder</span>
                    <input
                      type="time"
                      value={settings.reminderMorning}
                      onChange={(e) => update({reminderMorning: e.target.value})}
                      className="ys-input w-full min-h-[44px] px-3 text-sm ys-num"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-xs block" style={{color: 'var(--text-muted)'}}>Evening reminder</span>
                    <input
                      type="time"
                      value={settings.reminderEvening}
                      onChange={(e) => update({reminderEvening: e.target.value})}
                      className="ys-input w-full min-h-[44px] px-3 text-sm ys-num"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-xs block" style={{color: 'var(--text-muted)'}}>Quiet start</span>
                    <input
                      type="time"
                      value={settings.quietStart}
                      onChange={(e) => update({quietStart: e.target.value})}
                      className="ys-input w-full min-h-[44px] px-3 text-sm ys-num"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-xs block" style={{color: 'var(--text-muted)'}}>Quiet end</span>
                    <input
                      type="time"
                      value={settings.quietEnd}
                      onChange={(e) => update({quietEnd: e.target.value})}
                      className="ys-input w-full min-h-[44px] px-3 text-sm ys-num"
                    />
                  </label>
                </div>

                <div className="divide-y" style={{borderColor: 'var(--border)'}}>
                  <SwitchRow
                    label="Savings goal card"
                    checked={settings.sections.savingsGoal}
                    onChange={(val) => update({sections: {...settings.sections, savingsGoal: val}})}
                  />
                  <SwitchRow
                    label="Learn tab"
                    checked={settings.sections.learn}
                    onChange={(val) => update({sections: {...settings.sections, learn: val}})}
                  />
                  <SwitchRow
                    label="Growth tab"
                    checked={settings.sections.growth}
                    onChange={(val) => update({sections: {...settings.sections, growth: val}})}
                  />
                  <SwitchRow
                    label="Calendar tab"
                    checked={settings.sections.calendar}
                    onChange={(val) => update({sections: {...settings.sections, calendar: val}})}
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onExportJSON();
                      setMsg('Exported JSON backup.');
                    }}
                    className="ys-btn-secondary min-h-[44px] text-xs font-medium inline-flex items-center justify-center gap-1.5"
                  >
                    <Download className="w-4 h-4" />
                    Export JSON
                  </button>
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="ys-btn-secondary min-h-[44px] text-xs font-medium inline-flex items-center justify-center gap-1.5"
                  >
                    <Upload className="w-4 h-4" />
                    Import JSON
                  </button>
                  <input ref={fileRef} type="file" accept="application/json" onChange={handleFile} className="hidden" />
                </div>
              </div>
            )}
          </div>

          {/* Score weights & formula */}
          <div className="pt-2 border-t" style={{borderColor: 'var(--border)'}}>
            <button
              type="button"
              onClick={() => setShowWeights((w) => !w)}
              className="w-full min-h-[44px] text-xs font-semibold text-left"
              style={{color: 'var(--primary)'}}
            >
              {showWeights ? 'Hide score weights & formula' : 'Score weights & formula'}
            </button>
            {showWeights && (() => {
              const w = resolveScoreWeights(settings);
              const totalW = Object.values(w).reduce((a, b) => a + b, 0);
              const fields: Array<{key: keyof ScoreWeights; label: string}> = [
                {key: 'plannedTasks', label: 'Planned tasks (%)'},
                {key: 'cyber', label: 'Cyber (%)'},
                {key: 'research', label: 'Research (%)'},
                {key: 'english', label: 'English (%)'},
                {key: 'gym', label: 'Gym / walk (%)'},
                {key: 'spending', label: 'Spending (%)'},
                {key: 'sleep', label: 'Sleep (%)'},
              ];
              return (
                <div className="space-y-3 pt-2">
                  <p className="text-xs leading-relaxed" style={{color: 'var(--text-muted)'}}>
                    Each active area contributes proportionally to your 0–100 day score. If an area has no plan or target for the day, its weight is redistributed fairly across active areas.
                  </p>
                  <div className="grid grid-cols-2 gap-2.5">
                    {fields.map((f) => (
                      <label key={f.key} className="space-y-1">
                        <span className="text-[11px] block" style={{color: 'var(--text-muted)'}}>{f.label}</span>
                        <input
                          type="number"
                          min="0"
                          max="100"
                          value={w[f.key]}
                          onChange={(e) => {
                            const nextVal = Math.max(0, Math.min(100, Math.round(Number(e.target.value) || 0)));
                            update({scoreWeights: {...w, [f.key]: nextVal}});
                          }}
                          className="ys-input w-full min-h-[42px] px-3 text-sm ys-num"
                        />
                      </label>
                    ))}
                  </div>
                  <div className="flex items-center justify-between text-xs pt-1">
                    <span className="ys-num" style={{color: 'var(--text-muted)'}}>
                      Total weight: {totalW}%
                    </span>
                    <button
                      type="button"
                      onClick={() => update({scoreWeights: {...DEFAULT_SCORE_WEIGHTS}})}
                      className="ys-btn-secondary min-h-[36px] px-3 text-xs font-medium"
                    >
                      Reset defaults
                    </button>
                  </div>
                </div>
              );
            })()}
          </div>

          {/* Reset all data */}
          <div className="pt-3 border-t" style={{borderColor: 'var(--border)'}}>
            <button
              type="button"
              onClick={() => {
                setResetConfirmText('');
                setResetError(null);
                setResetModalOpen(true);
              }}
              className="ys-btn-secondary w-full min-h-[48px] text-sm font-medium inline-flex items-center justify-center gap-2"
              style={{color: 'var(--danger)', borderColor: 'var(--danger)'}}
            >
              <RotateCcw className="w-4 h-4" />
              Reset all data
            </button>
          </div>
        </div>
      </div>

      {/* In-app RESET confirmation dialog */}
      {resetModalOpen && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/60"
          onClick={() => {
            if (!resetBusy) setResetModalOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Reset all data"
            className="ys-sheet-enter w-full max-w-sm rounded-2xl border p-5 space-y-4"
            style={{backgroundColor: 'var(--surface)', borderColor: 'var(--border)'}}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-1.5">
              <h3 className="text-base font-semibold" style={{color: 'var(--danger)'}}>
                Reset all data?
              </h3>
              <p className="text-xs leading-relaxed" style={{color: 'var(--text-muted)'}}>
                This will permanently delete your days, settings, and tasks from{' '}
                {cloudMode === 'firebase' ? 'Firestore, ' : ''}
                localStorage, and IndexedDB (including voice recordings), then reload the app empty.
              </p>
            </div>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium" style={{color: 'var(--text)'}}>
                Type <span className="font-mono font-semibold">RESET</span> to confirm
              </span>
              <input
                type="text"
                value={resetConfirmText}
                onChange={(e) => setResetConfirmText(e.target.value)}
                placeholder="RESET"
                autoComplete="off"
                autoCapitalize="characters"
                disabled={resetBusy}
                className="ys-input w-full min-h-[48px] px-3 text-sm font-mono"
              />
            </label>

            {resetError && (
              <p className="text-xs" style={{color: 'var(--danger)'}}>
                {resetError}
              </p>
            )}

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={resetBusy}
                onClick={() => setResetModalOpen(false)}
                className="ys-btn-secondary min-h-[48px] text-sm font-medium"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={resetConfirmText !== 'RESET' || resetBusy}
                onClick={async () => {
                  setResetBusy(true);
                  setResetError(null);
                  try {
                    await onResetAllData();
                  } catch (err) {
                    setResetError(
                      err instanceof Error
                        ? `Could not finish reset: ${err.message}`
                        : 'Could not delete cloud data. Check connection and Firestore rules.'
                    );
                    setResetBusy(false);
                  }
                }}
                className="min-h-[48px] rounded-xl text-sm font-medium transition-opacity disabled:opacity-40"
                style={{backgroundColor: 'var(--danger)', color: '#FFFFFF'}}
              >
                {resetBusy ? 'Deleting...' : 'Delete all'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
