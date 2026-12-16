import { Check, Crown, Hotel, Ticket, Wine } from 'lucide-react';
import {
  LOUNGE_ADDONS,
  ROOM_ADDONS,
  TICKET_CATEGORIES,
  formatNgn,
  formatUsd,
} from '../data/eventCatalog';

const ACCENT_STYLES = {
  emerald: 'border-emerald-400/20',
  crimson: 'border-rose-400/20',
  gold: 'border-amber-300/25',
};

export default function MenuView({ onSelectTicket, onSelectRoom, onSelectLounge }) {
  return (
    <div className="space-y-8 sm:space-y-10 tab-enter">
      <div className="liquid-glass rainbow-border rounded-[2rem] p-6 sm:p-8 text-center space-y-2.5">
        <p className="text-[11px] uppercase tracking-[0.24em] text-white/55 font-semibold">
          Tickets & packages
        </p>
        <h1 className="font-display text-3xl sm:text-5xl font-bold text-white">
          Pick your vibe
        </h1>
        <p className="text-sm text-white/70 max-w-xl mx-auto leading-relaxed">
          Choose a pass that fits you. You can add a private room or lounge after. Prices show in Naira and USD ($1 = ₦1,500).
        </p>
      </div>

      {TICKET_CATEGORIES.map((category) => (
        <section key={category.id} className="space-y-4">
          <div className="px-1">
            <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-white/45">
              {category.code} · {category.priceRangeNgn} ({category.priceRangeUsd})
            </span>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-white mt-1">
              {category.name}
            </h2>
            <p className="text-xs text-white/60 mt-1">{category.tagline}</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {category.tiers.map((tier) => (
              <div
                key={tier.id}
                className={`liquid-glass rounded-3xl p-5 flex flex-col justify-between gap-4 border ${ACCENT_STYLES[category.accent]}`}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-white/45">
                        {tier.guests} {tier.guests === 1 ? 'guest' : 'guests'}
                      </span>
                      <h3 className="text-lg font-bold text-white mt-0.5">{tier.name}</h3>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-lg font-extrabold text-white tabular-nums">
                        {formatNgn(tier.ngn)}
                      </div>
                      <div className="text-xs font-semibold text-emerald-300/90 tabular-nums">
                        {formatUsd(tier.usd)}
                      </div>
                    </div>
                  </div>

                  <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-1.5 pt-1">
                    {tier.perks.map((perk) => (
                      <li key={perk} className="flex items-start gap-2 text-xs text-white/75">
                        <Check className="w-3.5 h-3.5 text-emerald-300/90 shrink-0 mt-0.5" />
                        <span>{perk}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => onSelectTicket(category.id, tier.id)}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-full bg-white/10 hover:bg-white text-white hover:text-slate-950 border border-white/20 text-xs font-bold tracking-wide transition-all cursor-pointer"
                >
                  <Ticket className="w-3.5 h-3.5" />
                  <span>Select this pass</span>
                </button>
              </div>
            ))}
          </div>
        </section>
      ))}

      <section className="liquid-glass rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Crown className="w-5 h-5 text-amber-300" />
          <h2 className="font-display text-2xl font-bold text-white">
            Quick compare
          </h2>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {TICKET_CATEGORIES.map((cat) => (
            <div key={cat.id} className="liquid-glass-dark rounded-2xl p-4 space-y-3">
              <div>
                <div className="text-[10px] uppercase tracking-[0.2em] text-white/45 font-semibold">
                  {cat.priceRangeNgn} ({cat.priceRangeUsd})
                </div>
                <h3 className="text-base font-bold text-white mt-0.5">{cat.shortName}</h3>
              </div>
              <ul className="space-y-1.5">
                {cat.features.map((feat) => (
                  <li key={feat} className="flex items-start gap-2 text-xs text-white/75">
                    <Check className="w-3.5 h-3.5 text-pink-300/90 shrink-0 mt-0.5" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-4">
        <div className="px-1 space-y-1">
          <div className="inline-flex items-center gap-2 text-[11px] uppercase tracking-[0.2em] text-white/50 font-semibold">
            <Hotel className="w-3.5 h-3.5" />
            <span>Optional add-on</span>
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
            Private room (overnight)
          </h2>
          <p className="text-xs text-white/60">
            Not included in tickets. Book separately if you want a private place to rest.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {ROOM_ADDONS.filter((r) => r.id !== 'none').map((room) => (
            <div
              key={room.id}
              className="liquid-glass rounded-3xl p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-base font-bold text-white">{room.name}</h3>
                  <div className="text-right shrink-0">
                    <div className="text-sm font-extrabold text-white tabular-nums">
                      {formatNgn(room.ngn)}
                    </div>
                    <div className="text-[11px] font-semibold text-white/55 tabular-nums">
                      {formatUsd(room.usd)}
                    </div>
                  </div>
                </div>
                <ul className="space-y-1.5">
                  {room.perks.map((perk) => (
                    <li key={perk} className="flex items-start gap-2 text-xs text-white/70">
                      <Check className="w-3.5 h-3.5 text-cyan-300/90 shrink-0 mt-0.5" />
                      <span>{perk}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <button
                type="button"
                onClick={() => onSelectRoom(room.id)}
                className="w-full py-2 px-4 rounded-full bg-white/8 hover:bg-white/15 border border-white/15 text-xs font-semibold text-white transition-all cursor-pointer"
              >
                Add room
              </button>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-4">
        <div className="px-1 space-y-1">
          <div className="inline-flex items-center gap-2 text-[11px] uppercase tracking-[0.22em] text-white/50 font-semibold">
            <Wine className="w-3.5 h-3.5" />
            <span>Optional add-on</span>
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
            Private lounge
          </h2>
          <p className="text-xs text-white/60">
            A more private spot for you and your people.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {LOUNGE_ADDONS.filter((l) => l.id !== 'none').map((lounge) => (
            <div
              key={lounge.id}
              className="liquid-glass rounded-3xl p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-base font-bold text-white">{lounge.name}</h3>
                  <div className="text-right shrink-0">
                    <div className="text-sm font-extrabold text-white tabular-nums">
                      {formatNgn(lounge.ngn)}
                    </div>
                    <div className="text-[11px] font-semibold text-white/55 tabular-nums">
                      {formatUsd(lounge.usd)}
                    </div>
                  </div>
                </div>
                <ul className="space-y-1.5">
                  {lounge.perks.map((perk) => (
                    <li key={perk} className="flex items-start gap-2 text-xs text-white/70">
                      <Check className="w-3.5 h-3.5 text-violet-300/90 shrink-0 mt-0.5" />
                      <span>{perk}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <button
                type="button"
                onClick={() => onSelectLounge(lounge.id)}
                className="w-full py-2 px-4 rounded-full bg-white/8 hover:bg-white/15 border border-white/15 text-xs font-semibold text-white transition-all cursor-pointer"
              >
                Add lounge
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
