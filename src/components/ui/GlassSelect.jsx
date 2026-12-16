import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';

export default function GlassSelect({ value, onChange, options, placeholder = 'Select...', renderOption, renderValue, className = '' }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const selected = options.find((o) => o.value === value);

  useEffect(() => {
    const onDoc = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  return (
    <div ref={ref} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`w-full rounded-2xl bg-black/40 border px-3.5 py-2.5 text-sm text-white flex items-center justify-between gap-3 transition-all cursor-pointer ${open ? 'border-white/40 ring-2 ring-white/10' : 'border-white/15 hover:border-white/30'}`}
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <span className="truncate text-left">
          {selected ? (renderValue ? renderValue(selected) : selected.label) : <span className="text-white/40">{placeholder}</span>}
        </span>
        <ChevronDown className={`w-4 h-4 text-white/60 shrink-0 transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="absolute z-30 mt-2 w-full rounded-2xl border border-white/20 bg-[#12151b]/95 backdrop-blur-2xl shadow-[0_18px_50px_rgba(0,0,0,0.6)] p-1.5 max-h-64 overflow-auto">
          <ul role="listbox" className="space-y-0.5">
            {options.map((opt) => {
              const isSel = opt.value === value;
              return (
                <li key={opt.value}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={isSel}
                    onClick={() => { onChange(opt.value); setOpen(false); }}
                    className={`w-full flex items-start justify-between gap-3 px-3 py-2.5 rounded-xl text-left transition-colors cursor-pointer ${isSel ? 'bg-white/12 text-white' : 'text-white/85 hover:bg-white/8'}`}
                  >
                    <span className="min-w-0 flex-1">{renderOption ? renderOption(opt, isSel) : <span className="text-sm">{opt.label}</span>}</span>
                    {isSel && <Check className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5" />}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
