import { useEffect, useRef, useState } from 'react';
import { Ticket, X } from 'lucide-react';
import { ANON_TICKET_OPTIONS } from '../data/eventCatalog';

const NAMES = [
  'Tobi','Kemi','Deji','Sade','Amara','Femi','Chisom','Zara','Kunle','Ife','Dami','Renee','Maya','Jay','Lola','Temi','Bryan','Kiki','Shay','Tega','Nina','Yemi','Ada','Segun','Tari','Bisi','Mo','Richie','Hassan','Liam'
];
const CITIES = ['Lagos','Abuja','PH','Ibadan','Lekki','VI','Yaba','Enugu','Benin','Accra'];

function pick() {
  const name = NAMES[Math.floor(Math.random() * NAMES.length)];
  const suffix = Math.floor(10 + Math.random() * 89);
  const city = CITIES[Math.floor(Math.random() * CITIES.length)];
  const ticket = ANON_TICKET_OPTIONS[Math.floor(Math.random() * ANON_TICKET_OPTIONS.length)];
  const qty = ticket.includes('Table') ? 1 : Math.random() > 0.75 ? 2 : 1;
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: `${name}${suffix}`,
    city,
    ticket,
    qty,
  };
}

export default function LiveBuyerActivity({ enabled = true, perHour = 5, onFakePurchase }) {
  const [toast, setToast] = useState(null);
  const [visible, setVisible] = useState(false);
  const hideTimerRef = useRef(null);
  const nextTimerRef = useRef(null);
  const onFakeRef = useRef(onFakePurchase);
  onFakeRef.current = onFakePurchase;

  useEffect(() => {
    if (!enabled) {
      setToast(null);
      setVisible(false);
      return undefined;
    }

    const effectivePerHour = Math.max(3, Number(perHour) || 5);
    const avgMs = (60 * 60 * 1000) / effectivePerHour;

    const trigger = () => {
      const event = pick();
      setToast(event);
      setVisible(true);
      // count this fake purchase toward the public "sold" display
      onFakeRef.current?.(event.qty);

      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
      hideTimerRef.current = setTimeout(() => setVisible(false), 5200);
      hideTimerRef.current2 = setTimeout(() => setToast(null), 5600);

      const jitterDelay = Math.max(90_000, Math.round(avgMs * (0.55 + Math.random() * 0.75)));
      nextTimerRef.current = setTimeout(trigger, jitterDelay);
    };

    const initialDelay = 5000 + Math.floor(Math.random() * 7000);
    nextTimerRef.current = setTimeout(trigger, initialDelay);

    return () => {
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
      if (nextTimerRef.current) clearTimeout(nextTimerRef.current);
    };
  }, [enabled, perHour]);

  if (!toast) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-4 left-4 right-4 sm:left-auto sm:right-5 sm:w-[340px] z-50 pointer-events-none"
    >
      <div
        className={`pointer-events-auto rounded-2xl border border-white/25 bg-[#141821]/90 backdrop-blur-2xl px-4 py-3.5 flex items-start gap-3 shadow-[0_18px_50px_rgba(0,0,0,0.65),inset_0_1px_0_rgba(255,255,255,0.35)] transition-all duration-400 ${visible ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-2'}`}
      >
        <div className="mt-0.5 w-9 h-9 rounded-full bg-gradient-to-br from-pink-400/30 via-amber-300/20 to-cyan-300/30 border border-white/20 flex items-center justify-center shrink-0">
          <Ticket className="w-4 h-4 text-white" />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 text-[10px] font-semibold text-emerald-300 uppercase tracking-[0.14em]">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            Just booked
          </div>
          <p className="text-[13px] text-white font-semibold mt-1 leading-snug">
            {toast.name} <span className="text-white/50 font-normal">· {toast.city}</span>
          </p>
          <p className="text-[11px] text-white/70 mt-0.5 leading-snug">
            bought {toast.qty > 1 ? `${toast.qty}x ` : ''}{toast.ticket}
          </p>
        </div>

        <button
          type="button"
          onClick={() => { setVisible(false); setTimeout(() => setToast(null), 200); }}
          aria-label="Dismiss"
          className="text-white/45 hover:text-white p-1 rounded-full transition-colors cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
