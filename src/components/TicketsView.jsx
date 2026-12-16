import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Loader2,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  Ticket,
  User,
  Wallet,
} from 'lucide-react';
import { collection, doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { db } from '../lib/firebase';
import {
  CRYPTO_WALLETS,
  EVENT_DEFAULTS,
  LOUNGE_ADDONS,
  ROOM_ADDONS,
  TICKET_CATEGORIES,
  formatNgn,
  formatUsd,
} from '../data/eventCatalog';
import { computeAccessHash, generatePassCode, saveLocalPass } from '../lib/passUtils';
import GlassSelect from './ui/GlassSelect';

const STEPS = [
  { id: 1, label: 'Details' },
  { id: 2, label: 'Payment' },
  { id: 3, label: 'Done' },
];

function findTier(categoryId, tierId) {
  const category = TICKET_CATEGORIES.find((c) => c.id === categoryId) || TICKET_CATEGORIES[0];
  const tier = category.tiers.find((t) => t.id === tierId) || category.tiers[0];
  return { category, tier };
}

export default function TicketsView({
  config,
  selection,
  onSelectionChange,
  onPassSaved,
  onNavigate,
  onRealPurchase,
  user,
  userProfile,
  onRequireAuth,
}) {
  const [step, setStep] = useState(1);
  const [form, setForm] = useState({ nickname: '', phone: '', gmail: '' });
  const [paymentMethod, setPaymentMethod] = useState('usdt');
  const [txRef, setTxRef] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState('');
  const [completed, setCompleted] = useState(null);

  useEffect(() => {
    if (user) {
      setForm({
        nickname: userProfile?.nickname || user.displayName || '',
        phone: userProfile?.phone || '',
        gmail: (userProfile?.gmail || user.email || '').toLowerCase(),
      });
    }
  }, [user, userProfile]);

  const { category, tier } = useMemo(
    () => findTier(selection.categoryId, selection.tierId),
    [selection.categoryId, selection.tierId]
  );
  const room = ROOM_ADDONS.find((r) => r.id === selection.roomId) || ROOM_ADDONS[0];
  const lounge = LOUNGE_ADDONS.find((l) => l.id === selection.loungeId) || LOUNGE_ADDONS[0];
  const wallet = CRYPTO_WALLETS.find((w) => w.id === paymentMethod) || CRYPTO_WALLETS[0];

  const totalNgn = tier.ngn + room.ngn + lounge.ngn;
  const totalUsd = tier.usd + room.usd + lounge.usd;

  useEffect(() => {
    const cat = TICKET_CATEGORIES.find((c) => c.id === selection.categoryId);
    if (cat && !cat.tiers.some((t) => t.id === selection.tierId)) {
      onSelectionChange((prev) => ({ ...prev, tierId: cat.tiers[0].id }));
    }
  }, [selection.categoryId, selection.tierId, onSelectionChange]);

  const updateSelection = (patch) => onSelectionChange((prev) => ({ ...prev, ...patch }));

  const validateDetails = () => {
    if (!user) return 'Please sign up / sign in first to get your ticket.';
    if (!form.nickname.trim() || form.nickname.trim().length < 2) return 'Your nickname is missing. Please update your account.';
    if (!/^\+?[0-9\s-]{8,16}$/.test(form.phone.trim())) return 'Your phone number is missing/invalid. Please update your account.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.gmail.trim())) return 'A valid Gmail address is required.';
    if (totalUsd <= 0) return 'Select a valid ticket option.';
    return '';
  };

  const goToPayment = (e) => {
    e.preventDefault();
    const msg = validateDetails();
    if (msg) {
      setError(msg);
      if (!user) onRequireAuth?.();
      return;
    }
    setError('');
    setStep(2);
  };

  const copyAddress = async () => {
    try {
      await navigator.clipboard.writeText(wallet.address);
      setCopied(wallet.id);
      setTimeout(() => setCopied(''), 1800);
    } catch {
      setCopied('');
    }
  };

  const submitReservation = async () => {
    const msg = validateDetails();
    if (msg) {
      setError(msg);
      if (!user) onRequireAuth?.();
      else setStep(1);
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const passCode = generatePassCode();
      const accessHash = await computeAccessHash(form.gmail, passCode);
      const orderRef = doc(collection(db, 'orders'));
      const passRef = doc(db, 'passes', accessHash);
      const createdAt = serverTimestamp();

      const basePayload = {
        orderId: orderRef.id,
        userId: user.uid,
        passCode,
        accessHash,
        nickname: form.nickname.trim(),
        phone: form.phone.trim(),
        gmail: form.gmail.trim().toLowerCase(),
        categoryId: category.id,
        categoryName: category.name,
        tierId: tier.id,
        tierName: tier.name,
        guestCount: tier.guests,
        tierNgn: tier.ngn,
        tierUsd: tier.usd,
        roomId: room.id,
        roomName: room.name,
        roomNgn: room.ngn,
        roomUsd: room.usd,
        loungeId: lounge.id,
        loungeName: lounge.name,
        loungeNgn: lounge.ngn,
        loungeUsd: lounge.usd,
        totalNgn,
        totalUsd,
        paymentMethod: wallet.id,
        paymentSymbol: wallet.symbol,
        paymentNetwork: wallet.network,
        paymentAddress: wallet.address,
        txRef: txRef.trim(),
        status: 'pending',
        venueRevealed: false,
        secretVenue: null,
        createdAt,
        updatedAt: createdAt,
        eventTitle: EVENT_DEFAULTS.title,
        eventDateISO: config.eventDateISO || EVENT_DEFAULTS.eventDateISO,
      };

      const batch = writeBatch(db);
      batch.set(orderRef, basePayload);
      batch.set(passRef, {
        orderId: orderRef.id,
        userId: user.uid,
        passCode,
        accessHash,
        nickname: form.nickname.trim(),
        gmail: form.gmail.trim().toLowerCase(),
        categoryName: category.name,
        tierName: tier.name,
        guestCount: tier.guests,
        roomName: room.name,
        loungeName: lounge.name,
        totalUsd,
        status: 'pending',
        venueRevealed: false,
        secretVenue: null,
        createdAt,
        updatedAt: createdAt,
      });
      await batch.commit();

      const localPass = {
        passCode,
        gmail: form.gmail.trim().toLowerCase(),
        nickname: form.nickname.trim(),
        status: 'pending',
        orderId: orderRef.id,
      };
      saveLocalPass(localPass);
      onRealPurchase?.(tier.guests || 1);
      onPassSaved(localPass);
      setCompleted({ passCode, gmail: form.gmail.trim().toLowerCase(), totalUsd });
      setStep(3);
    } catch (err) {
      console.error(err);
      setError('Could not submit your reservation. Check your connection / Firestore rules and try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (!user) {
    return (
      <div className="max-w-lg mx-auto tab-enter">
        <div className="liquid-glass rounded-3xl p-6 sm:p-8 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-amber-300/15 border border-amber-300/30 flex items-center justify-center mx-auto">
            <Lock className="w-7 h-7 text-amber-200" />
          </div>
          <p className="text-[11px] uppercase tracking-[0.22em] text-amber-300 font-semibold">Sign up required</p>
          <h1 className="font-display text-3xl font-bold text-white">Create your account to get a ticket</h1>
          <p className="text-sm text-white/70 max-w-md mx-auto">
            Sign up with your nickname, Gmail, and phone number first. Then you can pick your pass, pay in crypto, and track confirmation.
          </p>
          <button
            type="button"
            onClick={onRequireAuth}
            className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-full bg-gradient-to-r from-amber-300 via-amber-200 to-emerald-200 text-slate-950 font-bold text-sm hover:brightness-105 transition-all cursor-pointer"
          >
            <User className="w-4 h-4" />
            <span>Sign up / Sign in</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 tab-enter max-w-4xl mx-auto">
      <div className="liquid-glass rainbow-border rounded-[2rem] p-5 sm:p-7 space-y-3">
        <p className="text-[11px] uppercase tracking-[0.22em] text-amber-300 font-semibold">
          Reserve your spot
        </p>
        <h1 className="font-display text-3xl sm:text-5xl font-bold text-white">Get your pass</h1>
        <p className="text-xs sm:text-sm text-white/70 max-w-2xl">
          Pick your ticket, pay with crypto (USD), and we'll confirm it. Once approved, your ticket goes to your email.
        </p>

        <div className="flex items-center gap-2 pt-2">
          {STEPS.map((s, idx) => (
            <div key={s.id} className="flex items-center gap-2">
              <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold border ${step >= s.id ? 'bg-white text-slate-950 border-white' : 'bg-white/5 text-white/60 border-white/15'}`}>
                {step > s.id ? <Check className="w-3.5 h-3.5" /> : s.id}
              </div>
              <span className={`text-xs font-semibold ${step >= s.id ? 'text-white' : 'text-white/45'}`}>{s.label}</span>
              {idx < STEPS.length - 1 && <div className="w-8 sm:w-14 h-px bg-white/15 mx-1" />}
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
        <div className="lg:col-span-3 space-y-5">
          {step === 1 && (
            <form onSubmit={goToPayment} className="liquid-glass rounded-3xl p-5 sm:p-6 space-y-5">
              <div className="flex items-center gap-2">
                <Ticket className="w-4 h-4 text-amber-300" />
                <h2 className="text-sm font-bold uppercase tracking-wider text-white">1. Build Your Pass</h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-white/75">Category</label>
                  <GlassSelect
                    value={selection.categoryId}
                    onChange={(val) => { const nextCat = TICKET_CATEGORIES.find((c) => c.id === val); updateSelection({ categoryId: val, tierId: nextCat?.tiers[0]?.id || '' }); }}
                    options={TICKET_CATEGORIES.map((c) => ({ value: c.id, label: c.code + '  ' + c.name, sub: c.priceRangeUsd }))}
                    renderOption={(o) => (<div><div className="text-sm font-medium">{o.label}</div><div className="text-[11px] text-white/45">{o.sub}</div></div>)}
                    renderValue={(o) => (<span className="text-sm">{o.label}</span>)}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-white/75">Ticket / pass</label>
                  <GlassSelect
                    value={selection.tierId}
                    onChange={(val) => updateSelection({ tierId: val })}
                    options={category.tiers.map((t) => ({ value: t.id, label: t.name, sub: formatUsd(t.usd) }))}
                    renderOption={(o) => (<div className="flex items-center justify-between gap-3"><span className="text-sm font-medium">{o.label}</span><span className="text-[11px] text-amber-200/90 tabular-nums">{o.sub}</span></div>)}
                    renderValue={(o) => (<span className="text-sm">{o.label} <span className="text-white/45">· {o.sub}</span></span>)}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-white/75">Room (optional)</label>
                  <GlassSelect
                    value={selection.roomId}
                    onChange={(val) => updateSelection({ roomId: val })}
                    options={ROOM_ADDONS.map((r) => ({ value: r.id, label: r.name, sub: r.usd ? formatUsd(r.usd) : 'No room' }))}
                    renderOption={(o) => (<div className="flex items-center justify-between gap-3"><span className="text-sm">{o.label}</span><span className="text-[11px] text-white/45 tabular-nums">{o.sub}</span></div>)}
                    renderValue={(o) => (<span className="text-sm">{o.label}{o.value !== 'none' ? <span className="text-white/45"> · {o.sub}</span> : ''}</span>)}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-white/75">Lounge (optional)</label>
                  <GlassSelect
                    value={selection.loungeId}
                    onChange={(val) => updateSelection({ loungeId: val })}
                    options={LOUNGE_ADDONS.map((l) => ({ value: l.id, label: l.name, sub: l.usd ? formatUsd(l.usd) : 'None' }))}
                    renderOption={(o) => (<div className="flex items-center justify-between gap-3"><span className="text-sm">{o.label}</span><span className="text-[11px] text-white/45 tabular-nums">{o.sub}</span></div>)}
                    renderValue={(o) => (<span className="text-sm">{o.label}{o.value !== 'none' ? <span className="text-white/45"> · {o.sub}</span> : ''}</span>)}
                  />
                </div>
              </div>

              <div className="pt-2 border-t border-white/10 space-y-4">
                <div className="flex items-center gap-2">
                  <User className="w-4 h-4 text-amber-300" />
                  <h3 className="text-sm font-bold uppercase tracking-wider text-white">2. Your Details (from your account)</h3>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="space-y-1.5">
                    <span className="text-xs font-medium text-white/75">Nickname / Alias</span>
                    <div className="relative">
                      <User className="w-4 h-4 text-white/35 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input value={form.nickname} readOnly className="w-full rounded-2xl bg-black/30 border border-white/10 pl-9 pr-3.5 py-2.5 text-sm text-white/90 focus:outline-none" />
                    </div>
                  </label>
                  <label className="space-y-1.5">
                    <span className="text-xs font-medium text-white/75">Phone Number</span>
                    <div className="relative">
                      <Phone className="w-4 h-4 text-white/35 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input value={form.phone} readOnly className="w-full rounded-2xl bg-black/30 border border-white/10 pl-9 pr-3.5 py-2.5 text-sm text-white/90 focus:outline-none" />
                    </div>
                  </label>
                  <label className="space-y-1.5 sm:col-span-2">
                    <span className="text-xs font-medium text-white/75">Gmail Address (ticket will be sent here after admin confirmation)</span>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-white/35 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input type="email" value={form.gmail} readOnly className="w-full rounded-2xl bg-black/30 border border-white/10 pl-9 pr-3.5 py-2.5 text-sm text-white/90 focus:outline-none" />
                    </div>
                  </label>
                </div>
                <p className="text-[11px] text-white/45">Signed in as {form.gmail}. These details are locked to your account for ticket delivery.</p>
              </div>

              {error && (
                <div className="rounded-2xl bg-rose-500/15 border border-rose-400/30 px-3.5 py-2.5 text-xs text-rose-200">
                  {error}
                </div>
              )}

              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-full bg-gradient-to-r from-amber-300 via-amber-200 to-emerald-200 text-slate-950 font-bold text-sm tracking-wide shadow-[0_10px_30px_rgba(251,191,36,0.25)] hover:brightness-105 active:scale-[0.99] transition-all cursor-pointer"
              >
                <span>Continue to payment</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <p className="text-[11px] text-white/45 text-center">
                No door sales. Limited tickets. Venue revealed privately 2 days before event to confirmed pass holders only.
              </p>
            </form>
          )}

          {step === 2 && (
            <div className="liquid-glass rounded-3xl p-5 sm:p-6 space-y-5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Wallet className="w-4 h-4 text-amber-300" />
                  <h2 className="text-sm font-bold uppercase tracking-wider text-white">Pay (USD)</h2>
                </div>
                <button type="button" onClick={() => setStep(1)} className="text-xs text-white/70 hover:text-white inline-flex items-center gap-1 cursor-pointer">
                  <ArrowLeft className="w-3.5 h-3.5" /> Edit details
                </button>
              </div>

              <div className="rounded-2xl bg-emerald-400/10 border border-emerald-400/25 p-4">
                <div className="text-[11px] uppercase tracking-[0.18em] text-emerald-200 font-semibold">Amount to Pay</div>
                <div className="mt-1 flex items-end gap-2">
                  <span className="text-3xl sm:text-4xl font-extrabold text-white tabular-nums">{formatUsd(totalUsd)}</span>
                  <span className="text-sm text-white/65 mb-1">USD</span>
                </div>
                <p className="text-[11px] text-white/55 mt-1">
                  Send the exact USD amount in your selected coin.
                </p>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-medium text-white/75">Choose coin</div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {CRYPTO_WALLETS.map((w) => (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => setPaymentMethod(w.id)}
                      className={`rounded-2xl px-3 py-3 border text-left transition-all cursor-pointer ${
                        paymentMethod === w.id
                          ? 'bg-white/12 border-white/40 shadow-[0_0_0_1px_rgba(255,255,255,0.2)]'
                          : 'bg-black/30 border-white/10 hover:bg-white/5'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <img
                          src={w.logo}
                          alt={w.symbol}
                          className="w-7 h-7 rounded-full bg-white object-contain p-[2px] ring-1 ring-white/20 shrink-0"
                          loading="lazy"
                          onError={(e) => { e.currentTarget.style.display = 'none'; }}
                        />
                        <div>
                          <div className="text-sm font-bold text-white leading-tight">{w.symbol}</div>
                          <div className="text-[10px] text-white/55 leading-tight">{w.network}</div>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="liquid-glass-dark rounded-2xl p-4 space-y-3 border border-white/15">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <img
                      src={wallet.logo}
                      alt={wallet.symbol}
                      className="w-10 h-10 rounded-full bg-white object-contain p-1 ring-1 ring-white/20 shrink-0"
                      loading="lazy"
                      onError={(e) => { e.currentTarget.style.display = 'none'; }}
                    />
                    <div>
                      <div className="text-sm font-bold text-white">{wallet.name}</div>
                      <div className="text-xs text-white/55">{wallet.symbol} · {wallet.network}</div>
                    </div>
                  </div>
                  <span className="px-2 py-1 rounded-full bg-white/10 text-[10px] font-semibold text-white/80">{wallet.badge}</span>
                </div>
                <div className="rounded-xl bg-black/50 border border-white/10 p-3">
                  <div className="text-[10px] uppercase tracking-[0.16em] text-white/45 font-semibold mb-1">Deposit Address</div>
                  <div className="font-mono text-xs sm:text-sm text-white break-all leading-relaxed">{wallet.address}</div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={copyAddress}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white text-slate-950 text-xs font-bold hover:bg-amber-200 transition-colors cursor-pointer"
                  >
                    {copied === wallet.id ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied === wallet.id ? 'Address copied' : 'Copy address'}</span>
                  </button>
                  <span className="text-[11px] text-rose-200/90">{wallet.networkWarning}</span>
                </div>
              </div>

              <label className="space-y-1.5 block">
                <span className="text-xs font-medium text-white/75">Transaction Hash / Reference (optional but recommended)</span>
                <input
                  value={txRef}
                  onChange={(e) => setTxRef(e.target.value)}
                  placeholder="Paste your tx hash or transfer reference"
                  className="w-full rounded-2xl bg-black/45 border border-white/15 px-3.5 py-2.5 text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-amber-300/60"
                />
              </label>

              <div className="rounded-2xl bg-white/5 border border-white/10 p-3.5 text-xs text-white/70 space-y-1.5">
                <div className="flex items-start gap-2"><ShieldCheck className="w-4 h-4 text-emerald-300 mt-0.5 shrink-0" /><span>After payment, submit this reservation. Your pass stays <strong className="text-amber-200">Pending</strong> until admin confirms the deposit.</span></div>
                <div className="flex items-start gap-2"><BadgeCheck className="w-4 h-4 text-emerald-300 mt-0.5 shrink-0" /><span>Once your payment is confirmed, your approved ticket will be sent to <strong className="text-white">{form.gmail || 'your email'}</strong>.</span></div>
              </div>

              {error && (
                <div className="rounded-2xl bg-rose-500/15 border border-rose-400/30 px-3.5 py-2.5 text-xs text-rose-200">
                  {error}
                </div>
              )}

              <button
                type="button"
                onClick={submitReservation}
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-full bg-gradient-to-r from-emerald-300 via-amber-200 to-amber-300 text-slate-950 font-bold text-sm tracking-wide shadow-[0_10px_30px_rgba(52,211,153,0.2)] hover:brightness-105 active:scale-[0.99] transition-all disabled:opacity-60 cursor-pointer"
              >
                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <CreditCard className="w-4 h-4" />}
                <span>{submitting ? 'Submitting Reservation...' : 'I Have Paid - Submit Reservation'}</span>
              </button>
            </div>
          )}

          {step === 3 && completed && (
            <div className="liquid-glass rounded-3xl p-6 sm:p-8 space-y-5 text-center border border-emerald-400/25">
              <div className="w-14 h-14 rounded-full bg-emerald-400/15 border border-emerald-400/35 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-7 h-7 text-emerald-300" />
              </div>
              <div className="space-y-2">
                <p className="text-[11px] uppercase tracking-[0.22em] text-emerald-300 font-semibold">Reservation Received - Pending Confirmation</p>
                <h2 className="font-display text-3xl font-bold text-white">Your Masked Pass Is In Review</h2>
                <p className="text-sm text-white/70 max-w-lg mx-auto">
                  We received your reservation for <span className="text-white font-semibold">{formatUsd(completed.totalUsd)} USD</span>. Once admin confirms your crypto deposit, your ticket will be approved and sent to <span className="text-amber-200 font-semibold">{completed.gmail}</span>.
                </p>
              </div>

              <div className="liquid-glass-dark rounded-2xl p-4 max-w-md mx-auto space-y-2">
                <div className="text-[10px] uppercase tracking-[0.18em] text-white/50 font-semibold">Your Pass Reference Code</div>
                <div className="font-mono text-xl sm:text-2xl font-bold text-amber-200 tracking-wider">{completed.passCode}</div>
                <p className="text-[11px] text-white/55">Save this code. Use it with your Gmail in the <button type="button" onClick={() => onNavigate('venue')} className="text-emerald-300 underline underline-offset-2 cursor-pointer">Venue / Pass</button> tab to check approval and unlock the secret location 2 days before the event.</p>
              </div>

              <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
                <button type="button" onClick={() => onNavigate('venue')} className="inline-flex items-center gap-2 px-5 py-3 rounded-full bg-white text-slate-950 text-sm font-bold hover:bg-amber-200 transition-colors cursor-pointer">
                  <ShieldCheck className="w-4 h-4" />
                  <span>Go to Pass &amp; Venue Portal</span>
                </button>
                <button type="button" onClick={() => { setStep(1); setCompleted(null); }} className="inline-flex items-center gap-2 px-5 py-3 rounded-full bg-white/10 border border-white/15 text-sm font-semibold text-white hover:bg-white/15 transition-colors cursor-pointer">
                  <Ticket className="w-4 h-4" />
                  <span>Book Another Pass</span>
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="lg:col-span-2">
          <div className="liquid-glass rounded-3xl p-5 space-y-4 sticky top-4">
            <h3 className="text-sm font-bold uppercase tracking-wider text-white flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-amber-300" />
              Reservation Summary
            </h3>

            <div className="space-y-3 text-sm">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="font-semibold text-white">{tier.name}</div>
                  <div className="text-[11px] text-white/55">{category.name} - {tier.guests} guest{tier.guests > 1 ? 's' : ''}</div>
                </div>
                <div className="text-right">
                  <div className="font-semibold text-white tabular-nums">{formatUsd(tier.usd)}</div>
                  <div className="text-[11px] text-white/45 tabular-nums">{formatNgn(tier.ngn)}</div>
                </div>
              </div>

              {room.id !== 'none' && (
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="font-semibold text-white">{room.name}</div>
                    <div className="text-[11px] text-white/55">Optional private room</div>
                  </div>
                  <div className="text-right">
                    <div className="font-semibold text-white tabular-nums">{formatUsd(room.usd)}</div>
                    <div className="text-[11px] text-white/45 tabular-nums">{formatNgn(room.ngn)}</div>
                  </div>
                </div>
              )}

              {lounge.id !== 'none' && (
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="font-semibold text-white">{lounge.name}</div>
                    <div className="text-[11px] text-white/55">Optional lounge upgrade</div>
                  </div>
                  <div className="text-right">
                    <div className="font-semibold text-white tabular-nums">{formatUsd(lounge.usd)}</div>
                    <div className="text-[11px] text-white/45 tabular-nums">{formatNgn(lounge.ngn)}</div>
                  </div>
                </div>
              )}
            </div>

            <div className="border-t border-white/10 pt-3 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-white">Total to Pay (USD)</span>
                <span className="text-2xl font-extrabold text-amber-200 tabular-nums">{formatUsd(totalUsd)}</span>
              </div>
            </div>

            <div className="liquid-glass-dark rounded-2xl p-3.5 text-[11px] text-white/65 space-y-1.5">
              <div className="flex items-center gap-2 text-emerald-300 font-semibold"><ShieldCheck className="w-3.5 h-3.5" /> Manual admin confirmation</div>
              <p>Tickets are approved after deposit verification. Approved passes unlock the secret venue 2 days before the event.</p>
              <p className="text-white/45">No door sales. Private location. Come as yourself.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}










