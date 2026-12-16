import { Home, Layers, Ticket, MapPin, Info } from 'lucide-react';

const NAV_ITEMS = [
  { id: 'home', label: 'Home', Icon: Home },
  { id: 'menu', label: 'Menu', Icon: Layers },
  { id: 'tickets', label: 'Tickets', Icon: Ticket },
  { id: 'venue', label: 'Venue', Icon: MapPin },
  { id: 'vibe', label: 'Vibe', Icon: Info },
];

export default function LiquidBottomNav({ activeTab, onChangeTab, badges = {} }) {
  const activeIndex = Math.max(
    0,
    NAV_ITEMS.findIndex((item) => item.id === activeTab)
  );

  return (
    <div
      className="fixed inset-x-0 z-40 flex justify-center px-3 pointer-events-none"
      style={{ bottom: 'max(16px, env(safe-area-inset-bottom))' }}
    >
      <nav
        aria-label="Primary navigation"
        className="liquid-nav-pill pointer-events-auto w-full max-w-[430px] p-1.5"
      >
        <div className="relative grid grid-cols-5 items-center">
          <div
            aria-hidden="true"
            className="liquid-nav-active-capsule absolute inset-y-0 left-0 w-1/5 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
            style={{
              transform: `translate3d(${activeIndex * 100}%, 0, 0)`,
            }}
          />

          {NAV_ITEMS.map(({ id, label, Icon }) => {
            const isActive = activeTab === id;
            const badgeValue = badges[id];

            return (
              <button
                key={id}
                type="button"
                onClick={() => onChangeTab(id)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative z-10 flex flex-col items-center justify-center gap-0.5 py-2 px-1 rounded-full transition-all duration-200 select-none cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-white/60 ${
                  isActive ? 'scale-[1.03]' : 'opacity-80 hover:opacity-100 active:scale-95'
                }`}
              >
                <span className="relative inline-flex items-center justify-center">
                  <Icon
                    className={`w-[19px] h-[19px] text-white transition-transform duration-200 ${
                      isActive ? 'drop-shadow-[0_0_8px_rgba(255,255,255,0.45)]' : ''
                    }`}
                    strokeWidth={isActive ? 2.25 : 1.85}
                  />

                  {badgeValue ? (
                    <span
                      aria-label={
                        typeof badgeValue === 'number' || typeof badgeValue === 'string'
                          ? `${badgeValue} notification`
                          : 'Active notification'
                      }
                      className="absolute -top-1.5 -right-2.5 min-w-[14px] h-[14px] px-1 rounded-full bg-emerald-400 text-[9px] font-extrabold leading-[14px] text-slate-950 text-center ring-2 ring-slate-950/60 shadow-[0_0_10px_rgba(52,211,153,0.75)]"
                    >
                      {badgeValue === true ? '' : badgeValue}
                    </span>
                  ) : null}
                </span>

                <span
                  className={`text-[10.5px] leading-tight tracking-wide text-white transition-opacity duration-200 ${
                    isActive ? 'font-semibold opacity-100' : 'font-medium opacity-85'
                  }`}
                >
                  {label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
