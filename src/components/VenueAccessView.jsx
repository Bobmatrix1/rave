import { useEffect, useState } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import {
  CheckCircle2,
  Clock,
  EyeOff,
  KeyRound,
  Lock,
  MapPin,
  Search,
  ShieldAlert,
  ShieldCheck,
  Unlock,
} from 'lucide-react';
import { db } from '../lib/firebase';
import {
  computeAccessHash,
  formatEventDisplayDate,
  getSavedLocalPass,
  getVenueRevealStatus,
} from '../lib/passUtils';

export default function VenueAccessView({ config, savedPass, onNavigate }) {
  const [gmail, setGmail] = useState(savedPass?.gmail || '');
  const [passCode, setPassCode] = useState(savedPass?.passCode || '');
  const [passRecord, setPassRecord] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const revealStatus = getVenueRevealStatus(
    config.eventDateISO,
    config.revealHoursBefore,
    config.forceRevealVenue
  );

  const lookupPass = async (emailVal, codeVal) => {
    const cleanEmail = emailVal.trim().toLowerCase();
    const cleanCode = codeVal.trim().toUpperCase();
    if (!cleanEmail || !cleanCode) {
      setError('Enter your Gmail and pass code.');
      return;
    }

    setLoading(true);
    setError('');
    try {
      const accessHash = await computeAccessHash(cleanEmail, cleanCode);
      const snap = await getDoc(doc(db, 'passes', accessHash));
      if (!snap.exists()) {
        setPassRecord(null);
        setError('No reservation found for those details. Check and try again.');
      } else {
        setPassRecord(snap.data());
      }
    } catch {
      setError('Could not check right now. Try again.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const local = savedPass || getSavedLocalPass();
    if (local?.gmail && local?.passCode) {
      setGmail(local.gmail);
      setPassCode(local.passCode);
      lookupPass(local.gmail, local.passCode);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [savedPass?.passCode]);

  const handleSubmit = (e) => {
    e.preventDefault();
    lookupPass(gmail, passCode);
  };

  const isConfirmed = passRecord?.status === 'confirmed';
  const canSeeVenue = isConfirmed && revealStatus.isOpen && Boolean(passRecord?.secretVenue);

  return (
    <div className="space-y-6 tab-enter max-w-2xl mx-auto">
      <div className="relative rounded-[2rem] overflow-hidden border border-white/20 bg-gradient-to-b from-black/80 via-slate-950/85 to-emerald-950/25 p-6 sm:p-8 shadow-2xl">
        <div
          aria-hidden="true"
          className="mystery-pulse absolute inset-0 bg-[radial-gradient(circle_at_50%_0%,rgba(255,180,120,0.12),transparent_55%)] pointer-events-none"
        />
        <div aria-hidden="true" className="absolute -top-16 -right-10 w-48 h-48 rounded-full bg-pink-500/10 blur-3xl pointer-events-none" />
        <div className="relative z-10 text-center space-y-3">
          <div className="rainbow-pill inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-[11px] uppercase tracking-[0.2em] text-white/90 font-semibold">
            <EyeOff className="w-3.5 h-3.5" />
            <span>Secret location</span>
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-white">
            Your pass & the venue
          </h1>
          <p className="text-sm text-white/70 max-w-md mx-auto leading-relaxed">
            The private Lagos location drops <strong className="text-white font-medium">{config.revealHoursBefore || 48} hours before the party</strong> — and only confirmed guests can see it here.
          </p>

          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-black/45 border border-white/15 text-xs">
            <Clock className="w-4 h-4 text-amber-300" />
            {revealStatus.isOpen ? (
              <span className="text-emerald-300 font-semibold">Location reveal is open for confirmed guests</span>
            ) : (
              <span className="text-white/80">
                Location drops in{' '}
                <strong className="text-white tabular-nums">
                  {revealStatus.countdownToReveal.days}d {String(revealStatus.countdownToReveal.hours).padStart(2, '0')}h {String(revealStatus.countdownToReveal.minutes).padStart(2, '0')}m
                </strong>
              </span>
            )}
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="liquid-glass rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2">
          <KeyRound className="w-4 h-4 text-amber-300" />
          <h2 className="text-sm font-bold text-white">Check your pass</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label htmlFor="lookup-gmail" className="text-xs font-medium text-white/75">
              Gmail
            </label>
            <input
              id="lookup-gmail"
              type="email"
              value={gmail}
              onChange={(e) => setGmail(e.target.value)}
              placeholder="you@gmail.com"
              className="w-full rounded-2xl bg-black/40 border border-white/15 px-3.5 py-2.5 text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-white/40"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="lookup-code" className="text-xs font-medium text-white/75">
              Pass code
            </label>
            <input
              id="lookup-code"
              type="text"
              value={passCode}
              onChange={(e) => setPassCode(e.target.value.toUpperCase())}
              placeholder="MSK-XXXX-XXXX"
              className="w-full rounded-2xl bg-black/40 border border-white/15 px-3.5 py-2.5 text-sm font-mono uppercase text-white placeholder:text-white/35 focus:outline-none focus:border-white/40"
            />
          </div>
        </div>

        {error ? (
          <div className="rounded-2xl bg-rose-500/15 border border-rose-400/30 px-3.5 py-2.5 text-xs text-rose-200 flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-white text-slate-950 text-xs font-bold hover:bg-amber-100 transition-colors disabled:opacity-60 cursor-pointer"
          >
            <Search className="w-3.5 h-3.5" />
            <span>{loading ? 'Checking...' : 'Check pass'}</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('tickets')}
            className="text-xs font-semibold text-white/70 hover:text-white underline underline-offset-4 cursor-pointer"
          >
            Need a ticket?
          </button>
        </div>
      </form>

      {passRecord ? (
        <div className="liquid-glass rounded-3xl p-5 sm:p-6 space-y-5 border border-white/20">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="text-[11px] uppercase tracking-[0.18em] text-white/50 font-semibold">
                Pass · {passRecord.passCode}
              </div>
              <h3 className="text-xl font-bold text-white mt-0.5">{passRecord.nickname}</h3>
              <p className="text-xs text-white/70 mt-0.5">
                {passRecord.categoryName} · {passRecord.tierName} ({passRecord.guestCount} {passRecord.guestCount === 1 ? 'guest' : 'guests'})
              </p>
            </div>

            {passRecord.status === 'confirmed' ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-400/15 border border-emerald-400/35 text-xs font-bold text-emerald-200">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Confirmed
              </span>
            ) : passRecord.status === 'rejected' ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-rose-500/15 border border-rose-400/35 text-xs font-bold text-rose-200">
                <ShieldAlert className="w-3.5 h-3.5" />
                Not approved
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-400/15 border border-amber-300/35 text-xs font-bold text-amber-200">
                <Clock className="w-3.5 h-3.5" />
                Pending
              </span>
            )}
          </div>

          {(passRecord.roomName && passRecord.roomName !== 'No Room Booking') ||
          (passRecord.loungeName && passRecord.loungeName !== 'No Lounge Upgrade') ? (
            <div className="liquid-glass-dark rounded-2xl p-3.5 text-xs text-white/80 space-y-1">
              {passRecord.roomName && passRecord.roomName !== 'No Room Booking' ? (
                <div>Room: <strong className="text-white">{passRecord.roomName}</strong></div>
              ) : null}
              {passRecord.loungeName && passRecord.loungeName !== 'No Lounge Upgrade' ? (
                <div>Lounge: <strong className="text-white">{passRecord.loungeName}</strong></div>
              ) : null}
            </div>
          ) : null}

          {canSeeVenue ? (
            <div className="rounded-2xl bg-gradient-to-br from-emerald-950/60 to-black/70 border border-emerald-400/35 p-5 space-y-3">
              <div className="flex items-center gap-2 text-emerald-300 text-xs font-bold uppercase tracking-[0.18em]">
                <Unlock className="w-4 h-4" />
                <span>Venue unlocked</span>
              </div>
              <div className="space-y-1.5">
                <div className="flex items-start gap-2">
                  <MapPin className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                  <div>
                    <div className="text-base font-bold text-white">{passRecord.secretVenue.venueName}</div>
                    <div className="text-sm text-white/85">{passRecord.secretVenue.venueAddress}</div>
                  </div>
                </div>
                {passRecord.secretVenue.gateCode ? (
                  <div className="text-xs text-emerald-200 pt-1">
                    Gate code: <span className="font-mono font-bold bg-black/50 px-2 py-0.5 rounded">{passRecord.secretVenue.gateCode}</span>
                  </div>
                ) : null}
                {passRecord.secretVenue.directionsNote ? (
                  <p className="text-xs text-white/70 pt-1 leading-relaxed">{passRecord.secretVenue.directionsNote}</p>
                ) : null}
              </div>
              <div className="text-[11px] text-white/50 pt-1 border-t border-white/10">
                {formatEventDisplayDate(config.eventDateISO)} · Please keep this private.
              </div>
            </div>
          ) : isConfirmed ? (
            <div className="rounded-2xl bg-black/50 border border-white/15 p-5 space-y-2 text-center">
              <ShieldCheck className="w-7 h-7 text-emerald-300 mx-auto" />
              <h4 className="text-sm font-bold text-white">You’re confirmed</h4>
              <p className="text-xs text-white/65 max-w-md mx-auto">
                {revealStatus.isOpen
                  ? 'The venue is being shared with confirmed guests. Check back shortly or watch your Gmail.'
                  : `Your spot is locked in. The venue will appear here 2 days before the party (${revealStatus.countdownToReveal.days}d ${revealStatus.countdownToReveal.hours}h to go).`}
              </p>
            </div>
          ) : (
            <div className="rounded-2xl bg-black/50 border border-white/15 p-5 space-y-2 text-center">
              <Lock className="w-6 h-6 text-amber-300 mx-auto" />
              <h4 className="text-sm font-bold text-white">Location is locked</h4>
              <p className="text-xs text-white/65 max-w-md mx-auto">
                {passRecord.status === 'rejected'
                  ? 'This reservation wasn’t approved. Reach out to @THEMASKEDCOLLECTIVE for help.'
                  : 'Once admin confirms your payment, your pass will be approved and the venue will unlock here when it’s time.'}
              </p>
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}

