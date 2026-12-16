import { Camera, Clock, EyeOff, Flame, Gift, MapPin, MessageCircle, Music, ShieldCheck, Ticket, Users, Waves } from 'lucide-react';
import { EVENT_HIGHLIGHTS } from '../data/eventCatalog';
import CountdownClock from './CountdownClock';
import { formatEventDisplayDate, getVenueRevealStatus } from '../lib/passUtils';

export default function VibeView({ config, onNavigate }) {
  const reveal = getVenueRevealStatus(config.eventDateISO, config.revealHoursBefore, config.forceRevealVenue);
  const sold = Math.max(0, Number(config.ticketsSold || 0));
  const capacity = Number(config.totalCapacity || 0);
  const remaining = Math.max(0, capacity - sold);

  return (
    <div className="space-y-6 tab-enter">
      <section className="liquid-glass rainbow-border rounded-[2rem] p-6 sm:p-8 space-y-5 overflow-hidden relative">
        <div aria-hidden="true" className="absolute -top-20 right-0 w-56 h-56 rounded-full bg-pink-500/15 blur-3xl pointer-events-none" />
        <div aria-hidden="true" className="absolute -bottom-16 left-10 w-48 h-48 rounded-full bg-cyan-400/10 blur-3xl pointer-events-none" />
        <div className="relative z-10 space-y-3">
          <p className="text-[11px] uppercase tracking-[0.24em] text-white/55 font-semibold">The vibe</p>
          <h1 className="font-display text-3xl sm:text-5xl font-bold text-white">Come as you are.</h1>
          <p className="text-sm sm:text-base text-white/75 max-w-2xl leading-relaxed">
            A private, masked LGBTQ+ end-of-year rave. Good music, real people, and a safe space to let loose. Just vibes.
          </p>

          <div className="flex flex-wrap gap-2 pt-1">
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/8 border border-white/15 text-xs text-white/85"><Clock className="w-3.5 h-3.5 text-amber-300" />{formatEventDisplayDate(config.eventDateISO)}</span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/8 border border-white/15 text-xs text-white/85"><MapPin className="w-3.5 h-3.5 text-cyan-300" />Private Lagos location</span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/8 border border-white/15 text-xs text-white/85"><ShieldCheck className="w-3.5 h-3.5 text-emerald-300" />No door sales</span>
          </div>
        </div>

        <div className="pt-2">
          <p className="text-[11px] uppercase tracking-[0.2em] text-white/50 font-semibold mb-2">Countdown</p>
          <CountdownClock targetISO={config.eventDateISO} />
        </div>
      </section>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="liquid-glass rounded-2xl p-4 space-y-2">
          <div className="flex items-center gap-2 text-pink-200 font-semibold text-sm"><Flame className="w-4 h-4" />Tickets moving</div>
          <p className="text-2xl font-extrabold text-white tabular-nums">{sold.toLocaleString()} <span className="text-white/45 text-base font-semibold">/ {capacity.toLocaleString()}</span></p>
          <p className="text-xs text-white/60">{remaining.toLocaleString()} spots left. Grab yours while you can.</p>
        </div>
        <div className="liquid-glass rounded-2xl p-4 space-y-2">
          <div className="flex items-center gap-2 text-cyan-200 font-semibold text-sm"><EyeOff className="w-4 h-4" />Secret location</div>
          <p className="text-sm font-bold text-white">{reveal.isOpen ? 'Reveal is open' : 'Still under wraps'}</p>
          <p className="text-xs text-white/60">
            {reveal.isOpen
              ? 'Confirmed guests can see the venue in the Venue tab.'
              : `Drops in ${reveal.countdownToReveal.days}d ${String(reveal.countdownToReveal.hours).padStart(2, '0')}h for confirmed guests.`}
          </p>
        </div>
        <div className="liquid-glass rounded-2xl p-4 space-y-2">
          <div className="flex items-center gap-2 text-emerald-200 font-semibold text-sm"><Users className="w-4 h-4" />Safe space</div>
          <p className="text-sm font-bold text-white">Inclusive & free</p>
          <p className="text-xs text-white/60">A masked space for the LGBTQ+ community to connect, dance, and be yourself.</p>
        </div>
      </div>

      <section className="space-y-4">
        <div className="px-1">
          <p className="text-[11px] uppercase tracking-[0.22em] text-white/50 font-semibold">What’s inside</p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">The experience</h2>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {EVENT_HIGHLIGHTS.map((h, i) => {
            const icons = [Waves, Music, Users, Gift, Ticket, MessageCircle, Users, Camera];
            const colors = ['text-pink-300 bg-pink-400/10 border-pink-400/20','text-amber-300 bg-amber-400/10 border-amber-400/20','text-emerald-300 bg-emerald-400/10 border-emerald-400/20','text-sky-300 bg-sky-400/10 border-sky-400/20','text-violet-300 bg-violet-400/10 border-violet-400/20','text-rose-300 bg-rose-400/10 border-rose-400/20','text-cyan-300 bg-cyan-400/10 border-cyan-400/20','text-orange-300 bg-orange-400/10 border-orange-400/20'];
            const Icon = icons[i % icons.length];
            return (
              <div key={h.id} className="liquid-glass rounded-2xl p-4 space-y-2">
                <div className={`w-9 h-9 rounded-xl border flex items-center justify-center ${colors[i % colors.length]}`}>
                  <Icon className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-semibold text-white">{h.title}</h3>
                <p className="text-[11px] text-white/60 leading-relaxed">{h.description}</p>
              </div>
            );
          })}
        </div>
      </section>

      <section className="liquid-glass rounded-3xl p-5 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h3 className="font-display text-2xl font-bold text-white">Ready?</h3>
          <p className="text-sm text-white/65 mt-1">Grab your pass now. We’ll confirm it and send your ticket to your Gmail.</p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('tickets')}
          className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-white text-slate-950 font-bold text-sm hover:bg-amber-100 transition-all cursor-pointer"
        >
          <span>Get tickets</span>
        </button>
      </section>
    </div>
  );
}



