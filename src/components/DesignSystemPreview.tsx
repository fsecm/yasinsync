import React, {useState} from 'react';
import {
  ArrowRight,
  BookOpen,
  Calendar,
  Check,
  Home,
  Moon,
  Sun,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import {NumberPad} from './NumberPad';

interface DesignSystemPreviewProps {
  onApprove: () => void;
  showBackLabel?: boolean;
}

const LIGHT_COLORS = [
  {name: 'background', hex: '#F8FAFC'},
  {name: 'surface', hex: '#FFFFFF'},
  {name: 'surface-subtle', hex: '#F1F5F9'},
  {name: 'border', hex: '#E2E8F0'},
  {name: 'text', hex: '#0F172A'},
  {name: 'text-muted', hex: '#64748B'},
  {name: 'primary', hex: '#1D4ED8'},
  {name: 'primary-soft', hex: '#DBEAFE'},
  {name: 'success', hex: '#16A34A'},
  {name: 'warning', hex: '#D97706'},
  {name: 'danger', hex: '#DC2626'},
];

const DARK_COLORS = [
  {name: 'background', hex: '#0B1220'},
  {name: 'surface', hex: '#131C2E'},
  {name: 'surface-subtle', hex: '#1B2740'},
  {name: 'border', hex: '#263349'},
  {name: 'text', hex: '#F1F5F9'},
  {name: 'text-muted', hex: '#94A3B8'},
  {name: 'primary', hex: '#60A5FA'},
  {name: 'primary-soft', hex: '#172554'},
  {name: 'success', hex: '#4ADE80'},
  {name: 'warning', hex: '#FBBF24'},
  {name: 'danger', hex: '#F87171'},
];

const PREVIEW_TABS = [
  {id: 'Today', icon: Home},
  {id: 'Money', icon: Wallet},
  {id: 'Learn', icon: BookOpen},
  {id: 'Growth', icon: TrendingUp},
  {id: 'Calendar', icon: Calendar},
];

interface ThemePanelProps {
  mode: 'light' | 'dark';
}

const ThemePanel: React.FC<ThemePanelProps> = ({mode}) => {
  const [padValue, setPadValue] = useState('42');
  const [sampleNote, setSampleNote] = useState('Bus to campus');
  const [checked, setChecked] = useState(true);
  const colors = mode === 'light' ? LIGHT_COLORS : DARK_COLORS;
  const isDark = mode === 'dark';

  const vars: React.CSSProperties = isDark
    ? {
        ['--bg' as string]: '#0B1220',
        ['--surface' as string]: '#131C2E',
        ['--surface-subtle' as string]: '#1B2740',
        ['--border' as string]: '#263349',
        ['--text' as string]: '#F1F5F9',
        ['--text-muted' as string]: '#94A3B8',
        ['--primary' as string]: '#60A5FA',
        ['--primary-soft' as string]: '#172554',
        ['--success' as string]: '#4ADE80',
        ['--warning' as string]: '#FBBF24',
        ['--danger' as string]: '#F87171',
        backgroundColor: '#0B1220',
        borderColor: '#263349',
        color: '#F1F5F9',
      }
    : {
        ['--bg' as string]: '#F8FAFC',
        ['--surface' as string]: '#FFFFFF',
        ['--surface-subtle' as string]: '#F1F5F9',
        ['--border' as string]: '#E2E8F0',
        ['--text' as string]: '#0F172A',
        ['--text-muted' as string]: '#64748B',
        ['--primary' as string]: '#1D4ED8',
        ['--primary-soft' as string]: '#DBEAFE',
        ['--success' as string]: '#16A34A',
        ['--warning' as string]: '#D97706',
        ['--danger' as string]: '#DC2626',
        backgroundColor: '#F8FAFC',
        borderColor: '#E2E8F0',
        color: '#0F172A',
      };

  return (
    <section
      className="rounded-2xl border p-4 sm:p-5 space-y-5"
      style={vars}
    >
      {/* Header label */}
      <div className="flex items-center justify-between border-b pb-3" style={{borderColor: 'var(--border)'}}>
        <div className="flex items-center gap-2 text-sm font-semibold">
          {isDark ? <Moon className="w-4 h-4" style={{color: 'var(--primary)'}} /> : <Sun className="w-4 h-4" style={{color: 'var(--primary)'}} />}
          <span>{isDark ? 'Dark mode' : 'Light mode (default)'}</span>
        </div>
        <span className="text-xs ys-num" style={{color: 'var(--text-muted)'}}>
          {isDark ? '#0B1220' : '#F8FAFC'}
        </span>
      </div>

      {/* Colors */}
      <div className="space-y-2.5">
        <div className="text-xs font-medium" style={{color: 'var(--text-muted)'}}>Colors</div>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {colors.map((c) => (
            <div key={c.name} className="flex items-center gap-2">
              <span
                className="w-7 h-7 rounded-lg border shrink-0"
                style={{backgroundColor: c.hex, borderColor: 'var(--border)'}}
              />
              <div className="min-w-0 leading-tight">
                <div className="text-[11px] font-medium truncate">{c.name}</div>
                <div className="text-[10px] ys-num" style={{color: 'var(--text-muted)'}}>{c.hex}</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Typography */}
      <div className="rounded-2xl border p-4 space-y-2" style={{backgroundColor: 'var(--surface)', borderColor: 'var(--border)'}}>
        <div className="text-xs font-medium" style={{color: 'var(--text-muted)'}}>Typography</div>
        <div className="text-2xl font-semibold tracking-tight ys-num">42 BDT left</div>
        <div className="text-base font-medium">Good morning, Yasin</div>
        <div className="text-sm" style={{fontFamily: 'var(--font-bn)', color: 'var(--text-muted)'}}>
          আজ বাকি ৪২ টাকা · সাইবার স্টাডি ৩৫ মিনিট
        </div>
      </div>

      {/* Card + Progress bars (normal, warning 80%, over limit) */}
      <div className="rounded-2xl border p-4 space-y-3" style={{backgroundColor: 'var(--surface)', borderColor: 'var(--border)'}}>
        <div className="flex items-baseline justify-between">
          <span className="text-sm font-medium">Progress bars</span>
          <span className="text-xs ys-num" style={{color: 'var(--text-muted)'}}>tabular-nums</span>
        </div>
        <div className="space-y-1.5">
          <div className="flex justify-between text-xs ys-num" style={{color: 'var(--text-muted)'}}>
            <span>Cyber study · 42 / 60 min</span>
            <span>70%</span>
          </div>
          <div className="h-2.5 rounded-full overflow-hidden" style={{backgroundColor: 'var(--surface-subtle)'}}>
            <div className="h-full rounded-full" style={{width: '70%', backgroundColor: 'var(--primary)'}} />
          </div>
        </div>
        <div className="space-y-1.5">
          <div className="flex justify-between text-xs ys-num" style={{color: 'var(--text-muted)'}}>
            <span>Daily budget · 84% used</span>
            <span style={{color: 'var(--warning)'}}>Warning</span>
          </div>
          <div className="h-2.5 rounded-full overflow-hidden" style={{backgroundColor: 'var(--surface-subtle)'}}>
            <div className="h-full rounded-full" style={{width: '84%', backgroundColor: 'var(--warning)'}} />
          </div>
        </div>
        <div className="space-y-1.5">
          <div className="flex justify-between text-xs ys-num" style={{color: 'var(--text-muted)'}}>
            <span>Over limit · 85 / 70 BDT</span>
            <span style={{color: 'var(--danger)'}}>Gentle note</span>
          </div>
          <div className="h-2.5 rounded-full overflow-hidden" style={{backgroundColor: 'var(--surface-subtle)'}}>
            <div className="h-full rounded-full" style={{width: '100%', backgroundColor: 'var(--danger)'}} />
          </div>
        </div>
      </div>

      {/* Buttons & Input & Checklist Row */}
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            className="min-h-[48px] rounded-xl text-sm font-medium px-4"
            style={{backgroundColor: 'var(--primary)', color: isDark ? '#0B1220' : '#FFFFFF'}}
          >
            Primary Action
          </button>
          <button
            type="button"
            className="min-h-[48px] rounded-xl text-sm font-medium px-4 border"
            style={{backgroundColor: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--text)'}}
          >
            Secondary
          </button>
        </div>

        <input
          type="text"
          value={sampleNote}
          onChange={(e) => setSampleNote(e.target.value)}
          aria-label={`${mode} sample note input`}
          className="w-full min-h-[48px] rounded-xl border px-3.5 text-sm"
          style={{backgroundColor: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--text)'}}
        />

        <button
          type="button"
          onClick={() => setChecked((c) => !c)}
          className="w-full min-h-[48px] rounded-xl border px-3.5 flex items-center justify-between text-sm font-medium"
          style={{backgroundColor: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--text)'}}
        >
          <span>Gym / 30-min walk</span>
          <span
            className="w-6 h-6 rounded-full border flex items-center justify-center"
            style={{
              backgroundColor: checked ? 'var(--success)' : 'transparent',
              borderColor: checked ? 'var(--success)' : 'var(--border)',
              color: isDark ? '#0B1220' : '#FFFFFF',
            }}
          >
            {checked && <Check className="w-3.5 h-3.5" strokeWidth={2.75} />}
          </span>
        </button>
      </div>

      {/* Interactive Number Pad */}
      <div className="rounded-2xl border p-4 space-y-3" style={{backgroundColor: 'var(--surface)', borderColor: 'var(--border)'}}>
        <div className="flex items-baseline justify-between">
          <span className="text-xs font-medium" style={{color: 'var(--text-muted)'}}>Number pad (try tapping)</span>
          <span className="text-2xl font-semibold ys-num">{padValue || '0'} BDT</span>
        </div>
        <NumberPad value={padValue} onChange={setPadValue} />
      </div>

      {/* Bottom Tab Bar Preview */}
      <div
        className="rounded-2xl border px-1 py-2 grid grid-cols-5"
        style={{backgroundColor: 'var(--surface)', borderColor: 'var(--border)'}}
      >
        {PREVIEW_TABS.map(({id, icon: Icon}, idx) => {
          const active = idx === 0;
          return (
            <div
              key={id}
              className="flex flex-col items-center justify-center gap-1 py-1"
              style={{color: active ? 'var(--primary)' : 'var(--text-muted)'}}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[11px] font-medium">{id}</span>
            </div>
          );
        })}
      </div>
    </section>
  );
};

export const DesignSystemPreview: React.FC<DesignSystemPreviewProps> = ({
  onApprove,
  showBackLabel = false,
}) => {
  const [filter, setFilter] = useState<'both' | 'light' | 'dark'>('both');

  return (
    <div className="min-h-screen" style={{backgroundColor: 'var(--bg)', color: 'var(--text)'}}>
      <div className="max-w-5xl mx-auto px-4 py-6 space-y-6 pb-28">
        <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-3">
            <img src="/icon.svg" alt="YasinSync icon" className="w-11 h-11 rounded-xl shrink-0" />
            <div>
              <h1 className="text-xl font-semibold tracking-tight">YasinSync — Design System</h1>
              <p className="text-sm" style={{color: 'var(--text-muted)'}}>
                Professional Clean theme preview · Light (default) &amp; Dark
              </p>
            </div>
          </div>

          <div
            className="inline-flex p-1 rounded-xl border self-start"
            style={{backgroundColor: 'var(--surface)', borderColor: 'var(--border)'}}
          >
            {(['both', 'light', 'dark'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setFilter(m)}
                className="min-h-[40px] px-3.5 rounded-lg text-xs font-medium capitalize transition-colors"
                style={{
                  backgroundColor: filter === m ? 'var(--primary-soft)' : 'transparent',
                  color: filter === m ? 'var(--primary)' : 'var(--text-muted)',
                }}
              >
                {m}
              </button>
            ))}
          </div>
        </header>

        <div className={`grid gap-5 ${filter === 'both' ? 'lg:grid-cols-2' : 'max-w-lg mx-auto'}`}>
          {(filter === 'both' || filter === 'light') && <ThemePanel mode="light" />}
          {(filter === 'both' || filter === 'dark') && <ThemePanel mode="dark" />}
        </div>

        <p className="text-xs text-center" style={{color: 'var(--text-muted)'}}>
          Calm spacing, 1px borders, soft low shadows, zero neon/glows, zero background grid patterns, min 48px tap targets.
        </p>
      </div>

      {/* Sticky bottom approval CTA */}
      <div
        className="fixed bottom-0 left-0 right-0 border-t px-4 py-3 ys-pb-safe"
        style={{backgroundColor: 'var(--surface)', borderColor: 'var(--border)'}}
      >
        <div className="max-w-lg mx-auto">
          <button
            type="button"
            onClick={onApprove}
            className="ys-btn-primary w-full min-h-[50px] text-sm font-medium inline-flex items-center justify-center gap-2"
          >
            <span>{showBackLabel ? 'Back to App' : 'Approve Look & Open Today / Money'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
