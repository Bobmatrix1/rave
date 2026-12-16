import {
  ArrowRight,
  Calendar,
  Camera,
  Clock,
  Gift,
  Lock,
  MapPin,
  MessageCircle,
  Music,
  Ticket,
  Users,
  Waves,
} from 'lucide-react';
import CountdownClock from './CountdownClock';
import { EVENT_DEFAULTS, EVENT_HIGHLIGHTS } from '../data/eventCatalog';
import { formatEventDisplayDate, getVenueRevealStatus } from '../lib/passUtils';

const HIGHLIGHT_ICONS = {
  Waves,
  Music,
  Gift,
  Ticket,
  MessageSquareLock: MessageCircle,
  Users,
  Camera,
};

export default function HomeView({ config, onNavigate }) {
  const sold = Math.max(0, Number(config.ticketsSold ?? 0));
  const capacity = Math.max(1, Number(config.totalCapacity ?? EVENT_DEFAULTS.totalCapacity));
  const remaining = Math.max(0, capacity - sold);
  const percentSold = Math.min(100, Math.round((sold / capacity) * 100));

  const revealStatus = getVenueRevealStatus(
    config.eventDateISO,
    config.revealHoursBefore,
    config.forceRevealVenue
  );

  return (
    <div className="space-y-6 sm:space-y-8 tab-enter">
      {/* Hero */}
      <section className="liquid-glass rainbow-border rounded-[2rem] p-6 sm:p-10 overflow-hidden relative">
        <div aria-hidden="true" className="absolute -top-24 -right-16 w-72 h-72 rounded-full bg-pink-500/15 blur-3xl pointer-events-none" />
        <div aria-hidden="true" className="absolute -bottom-20 -left-16 w-72 h-72 rounded-full bg-cyan-400/12 blur-3xl pointer-events-none" />
        <div aria-hidden="true" className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-80 h-80 rounded-full bg-violet-500/10 blur-3xl pointer-events-none" />

        <div className="relative z-10 max-w-3xl mx-auto text-center space-y-5">
          <div className="flex justify-center">
            <div className="rainbow-pill inline-flex items-center justify-center px-5 py-2 rounded-full">
              <span className="text-[10px] sm:text-[11px] font-semibold tracking-[0.28em] uppercase text-white/90">
                The Masked Pride Collective Presents
              </span>
            </div>
          </div>

          <div className="space-y-3">
            <p className="text-[11px] sm:text-xs font-semibold tracking-[0.32em] uppercase text-white/55">
              LGBTQ Rave Splash · Nigeria · 4th Edition
            </p>
            <h1 className="font-display text-5xl sm:text-7xl lg:text-8xl font-bold tracking-tight leading-[0.95]">
              <span className="rainbow-text">The Masked</span>
              <span className="block text-white mt-1">Experience 4.0</span>
            </h1>
            <p className="text-base sm:text-lg text-white/80 font-medium pt-1">
              Grab a mask. Come as you are. Own the night.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/8 border border-white/15 text-xs text-white/90">
              <Calendar className="w-3.5 h-3.5 text-pink-300" />
              <span>{formatEventDisplayDate(config.eventDateISO)}</span>
            </div>
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/8 border border-white/15 text-xs text-white/90">
              <MapPin className="w-3.5 h-3.5 text-cyan-300" />
              <span>Private Lagos location</span>
            </div>
          </div>

          <div className="pt-3 space-y-3">
            <p className="text-[11px] uppercase tracking-[0.24em] text-white/50 font-semibold">Countdown</p>
            <CountdownClock targetISO={config.eventDateISO} />
          </div>

          <div className="liquid-glass-dark rounded-2xl p-4 sm:p-5 text-left space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <span className="text-sm font-semibold text-white">Tickets going fast</span>
              </div>
              <span className="text-sm text-white/80">
                <span className="font-bold text-white tabular-nums">{sold.toLocaleString()}</span>
                <span className="text-white/45"> / {capacity.toLocaleString()} sold</span>
              </span>
            </div>

            <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-pink-400 via-amber-300 via-emerald-300 to-sky-400 transition-all duration-700"
                style={{ width: `${percentSold}%` }}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-white/60">
              <span>{remaining.toLocaleString()} spots left. No door sales.</span>
              <span className="text-white/75 font-medium">{percentSold}% booked</span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => onNavigate('tickets')}
              className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-full bg-white text-slate-950 font-bold text-sm tracking-wide shadow-[0_10px_30px_rgba(255,255,255,0.18)] hover:bg-amber-100 active:scale-[0.98] transition-all cursor-pointer"
            >
              <Ticket className="w-4 h-4" />
              <span>Get tickets</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('menu')}
              className="liquid-glass inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-full text-sm font-semibold text-white hover:bg-white/10 active:scale-[0.98] transition-all cursor-pointer"
            >
              <span>See prices & packages</span>
            </button>
          </div>
        </div>
      </section>

      {/* Venue mystery */}
      <section className="liquid-glass rounded-[1.75rem] p-5 sm:p-7 relative overflow-hidden">
        <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-r from-pink-500/5 via-transparent to-cyan-400/5 pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="space-y-2 max-w-xl">
            <div className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-white/60">
              <Lock className="w-3.5 h-3.5 text-amber-300" />
              <span>Secret location</span>
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
              The venue stays a mystery
            </h2>
            <p className="text-sm text-white/70 leading-relaxed">
              We’ll reveal the private Lagos location <span className="text-white font-medium">2 days before the party</span>, only to guests whose tickets are confirmed.
            </p>
          </div>

          <div className="shrink-0 space-y-3 md:text-right">
            <div className="liquid-glass-dark rounded-2xl px-4 py-3">
              <div className="text-[10px] uppercase tracking-[0.18em] text-white/50 font-semibold">
                {revealStatus.isOpen ? 'Location unlocked' : 'Location drops in'}
              </div>
              {revealStatus.isOpen ? (
                <div className="text-sm font-bold text-emerald-300 mt-1">Confirmed guests can view it</div>
              ) : (
                <div className="text-lg font-extrabold tabular-nums text-white mt-0.5">
                  {revealStatus.countdownToReveal.days}d{' '}
                  <span className="text-white/40">:</span>{' '}
                  {String(revealStatus.countdownToReveal.hours).padStart(2, '0')}h{' '}
                  <span className="text-white/40">:</span>{' '}
                  {String(revealStatus.countdownToReveal.minutes).padStart(2, '0')}m
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => onNavigate('venue')}
              className="w-full md:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-white/10 hover:bg-white/16 border border-white/20 text-xs font-semibold text-white transition-all cursor-pointer"
            >
              <span>Check my pass</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </section>

      {/* Highlights */}
      <section className="space-y-4">
        <div className="flex items-end justify-between gap-3 px-1">
          <div>
            <p className="text-[11px] uppercase tracking-[0.22em] text-white/50 font-semibold">What to expect</p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">A night you’ll feel</h2>
          </div>
          <span className="text-xs text-white/45">{EVENT_DEFAULTS.handle}</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {EVENT_HIGHLIGHTS.map((item, idx) => {
            const Icon = HIGHLIGHT_ICONS[item.icon] || Music;
            const accents = ['text-pink-300 bg-pink-400/10 border-pink-400/20', 'text-amber-300 bg-amber-400/10 border-amber-400/20', 'text-emerald-300 bg-emerald-400/10 border-emerald-400/20', 'text-sky-300 bg-sky-400/10 border-sky-400/20', 'text-violet-300 bg-violet-400/10 border-violet-400/20', 'text-rose-300 bg-rose-400/10 border-rose-400/20', 'text-cyan-300 bg-cyan-400/10 border-cyan-400/20', 'text-orange-300 bg-orange-400/10 border-orange-400/20'];
            const accent = accents[idx % accents.length];
            return (
              <div key={item.id} className="liquid-glass rounded-2xl p-4 space-y-2.5 hover:bg-white/[0.07] transition-colors">
                <div className={`w-9 h-9 rounded-xl border flex items-center justify-center ${accent}`}>
                  <Icon className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-semibold text-white leading-snug">{item.title}</h3>
                <p className="text-[11px] text-white/60 leading-relaxed">{item.description}</p>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}



