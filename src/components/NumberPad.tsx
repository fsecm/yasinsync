import React from 'react';
import {Delete} from 'lucide-react';

interface NumberPadProps {
  value: string;
  onChange: (next: string) => void;
  maxLength?: number;
}

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '00', '0', 'back'] as const;

export const NumberPad: React.FC<NumberPadProps> = ({value, onChange, maxLength = 6}) => {
  const press = (key: (typeof KEYS)[number]) => {
    if (key === 'back') {
      onChange(value.slice(0, -1));
      return;
    }
    if (value.length >= maxLength) return;
    if (value === '' && (key === '0' || key === '00')) return;
    const next = (value + key).slice(0, maxLength);
    onChange(next);
  };

  return (
    <div className="grid grid-cols-3 gap-2">
      {KEYS.map((k) => (
        <button
          key={k}
          type="button"
          onClick={() => press(k)}
          aria-label={k === 'back' ? 'Backspace' : `Digit ${k}`}
          className="min-h-[52px] rounded-xl border text-lg font-medium ys-num flex items-center justify-center transition-colors active:scale-[0.97]"
          style={{
            backgroundColor: k === 'back' ? 'var(--surface-subtle)' : 'var(--surface)',
            borderColor: 'var(--border)',
            color: 'var(--text)',
          }}
        >
          {k === 'back' ? <Delete className="w-5 h-5" /> : k}
        </button>
      ))}
    </div>
  );
};
