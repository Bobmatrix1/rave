import { useEffect, useState } from 'react';
import { getCountdownParts } from '../lib/passUtils';

export default function CountdownClock({ targetISO, compact = false }) {
  const [parts, setParts] = useState(() => getCountdownParts(targetISO));

  useEffect(() => {
    setParts(getCountdownParts(targetISO));
    const timer = setInterval(() => {
      setParts(getCountdownParts(targetISO));
    }, 1000);
    return () => clearInterval(timer);
  }, [targetISO]);

  const cells = [
    { label: 'Days', value: parts.days },
    { label: 'Hours', value: parts.hours },
    { label: 'Mins', value: parts.minutes },
    { label: 'Secs', value: parts.seconds },
  ];

  if (parts.isPast) {
    return (
      <div className="liquid-glass rounded-2xl px-4 py-3 text-center border border-emerald-400/30">
        <span className="text-xs font-bold uppercase tracking-[0.22em] text-emerald-300">
          Doors Open • Own The Night
        </span>
      </div>
    );
  }

  return (
    <div className={`grid grid-cols-4 ${compact ? 'gap-2' : 'gap-2.5 sm:gap-3.5'}`}>
      {cells.map((cell) => (
        <div
          key={cell.label}
          className={`liquid-glass rounded-2xl text-center ${
            compact ? 'py-2 px-1.5' : 'py-3 sm:py-4 px-2'
          }`}
        >
          <div
            className={`font-extrabold tabular-nums tracking-tight text-white drop-shadow-[0_2px_10px_rgba(255,255,255,0.2)] ${
              compact ? 'text-xl sm:text-2xl' : 'text-2xl sm:text-4xl'
            }`}
          >
            {String(cell.value).padStart(2, '0')}
          </div>
          <div className="text-[10px] sm:text-[11px] uppercase tracking-[0.18em] text-amber-200/80 font-semibold mt-0.5">
            {cell.label}
          </div>
        </div>
      ))}
    </div>
  );
}
