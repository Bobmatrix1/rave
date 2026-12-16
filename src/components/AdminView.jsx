import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Copy,
  Loader2,
  Lock,
  LogIn,
  LogOut,
  Mail,
  MapPin,
  Minus,
  Plus,
  RefreshCw,
  Save,
  Send,
  ShieldAlert,
  ShieldCheck,
  Ticket,
  XCircle,
} from 'lucide-react';
import {
  collection,
  doc,
  getDoc,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { auth, db } from '../lib/firebase';
import { EVENT_DEFAULTS, formatUsd } from '../data/eventCatalog';
import { getVenueRevealStatus } from '../lib/passUtils';

function toLocalInputValue(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function fromLocalInputValue(value) {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString();
}

export default function AdminView({ config, adminUser, firestoreConnected }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminCheckLoading, setAdminCheckLoading] = useState(false);

  const [orders, setOrders] = useState([]);
  const [ordersError, setOrdersError] = useState('');
  const [actionBusy, setActionBusy] = useState('');

  const [configDraft, setConfigDraft] = useState({
    eventDateLocal: toLocalInputValue(config.eventDateISO || EVENT_DEFAULTS.eventDateISO),
    ticketsSold: config.ticketsSold ?? EVENT_DEFAULTS.ticketsSold,
    totalCapacity: config.totalCapacity ?? EVENT_DEFAULTS.totalCapacity,
    revealHoursBefore: config.revealHoursBefore ?? EVENT_DEFAULTS.revealHoursBefore,
    forceRevealVenue: Boolean(config.forceRevealVenue),
    activityEnabled: config.activityEnabled !== false,
    activityPerHour: config.activityPerHour ?? EVENT_DEFAULTS.activityPerHour,
  });
  const [configSaving, setConfigSaving] = useState(false);
  const [configMsg, setConfigMsg] = useState('');

  const [venueDraft, setVenueDraft] = useState({
    venueName: '',
    venueAddress: '',
    gateCode: '',
    directionsNote: '',
  });
  const [venueLoaded, setVenueLoaded] = useState(false);
  const [venueSaving, setVenueSaving] = useState(false);
  const [venueMsg, setVenueMsg] = useState('');

  useEffect(() => {
    setConfigDraft({
      eventDateLocal: toLocalInputValue(config.eventDateISO || EVENT_DEFAULTS.eventDateISO),
      ticketsSold: config.ticketsSold ?? EVENT_DEFAULTS.ticketsSold,
      totalCapacity: config.totalCapacity ?? EVENT_DEFAULTS.totalCapacity,
      revealHoursBefore: config.revealHoursBefore ?? EVENT_DEFAULTS.revealHoursBefore,
      forceRevealVenue: Boolean(config.forceRevealVenue),
      activityEnabled: config.activityEnabled !== false,
      activityPerHour: config.activityPerHour ?? EVENT_DEFAULTS.activityPerHour,
    });
  }, [config.eventDateISO, config.ticketsSold, config.totalCapacity, config.revealHoursBefore, config.forceRevealVenue, config.activityEnabled, config.activityPerHour]);

  useEffect(() => {
    let cancelled = false;
    async function checkAdmin() {
      if (!adminUser) {
        setIsAdmin(false);
        return;
      }
      setAdminCheckLoading(true);
      try {
        const email = (adminUser.email || '').toLowerCase();
        const [uidRes, emailRes, adminDocRes, userRes, userEmailRes] = await Promise.allSettled([
          getDoc(doc(db, 'admins', adminUser.uid)),
          email ? getDoc(doc(db, 'admins', email)) : Promise.resolve(null),
          getDoc(doc(db, 'admins', 'admin')),
          getDoc(doc(db, 'users', adminUser.uid)),
          email ? getDoc(doc(db, 'users', email)) : Promise.resolve(null),
        ]);
        const uidSnap = uidRes.status === 'fulfilled' ? uidRes.value : null;
        const emailSnap = emailRes.status === 'fulfilled' ? emailRes.value : null;
        const adminDocSnap = adminDocRes.status === 'fulfilled' ? adminDocRes.value : null;
        const userSnap = userRes.status === 'fulfilled' ? userRes.value : null;
        const userEmailSnap = userEmailRes.status === 'fulfilled' ? userEmailRes.value : null;

        const adminDoc = adminDocSnap?.exists?.() ? adminDocSnap.data() : null;
        const matchByDoc =
          adminDoc &&
          (adminDoc.uid === adminUser.uid ||
            (email && adminDoc.email && String(adminDoc.email).toLowerCase() === email));
        const userIsAdmin =
          (userSnap?.exists?.() && userSnap.data().isAdmin === true) ||
          (userEmailSnap?.exists?.() && userEmailSnap.data().isAdmin === true);
        const adminEmailOk = Boolean(emailSnap?.exists?.());
        const ok = Boolean(uidSnap?.exists?.()) || adminEmailOk || Boolean(matchByDoc) || userIsAdmin;
        if (!cancelled) setIsAdmin(ok);
      } catch {
        if (!cancelled) setIsAdmin(false);
      } finally {
        if (!cancelled) setAdminCheckLoading(false);
      }
    }
    checkAdmin();
    return () => {
      cancelled = true;
    };
  }, [adminUser]);

  useEffect(() => {
    if (!adminUser || !isAdmin) return;
    let cancelled = false;
    (async () => {
      try {
        const snap = await getDoc(doc(db, 'eventSecrets', 'main'));
        if (cancelled) return;
        if (snap.exists()) {
          const d = snap.data();
          setVenueDraft({
            venueName: d.venueName || '',
            venueAddress: d.venueAddress || '',
            gateCode: d.gateCode || '',
            directionsNote: d.directionsNote || '',
          });
        }
        setVenueLoaded(true);
      } catch {
        if (!cancelled) setVenueLoaded(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [adminUser, isAdmin]);

  useEffect(() => {
    if (!adminUser || !isAdmin) {
      setOrders([]);
      return undefined;
    }
    const q = query(collection(db, 'orders'), orderBy('createdAt', 'desc'), limit(100));
    const unsub = onSnapshot(
      q,
      (snap) => {
        setOrders(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
        setOrdersError('');
      },
      (err) => {
        console.error(err);
        setOrdersError('Could not load orders. Make sure you are signed in as an admin and Firestore rules are deployed.');
      }
    );
    return () => unsub();
  }, [adminUser, isAdmin]);

  const stats = useMemo(() => {
    const pending = orders.filter((o) => o.status === 'pending').length;
    const confirmed = orders.filter((o) => o.status === 'confirmed').length;
    const rejected = orders.filter((o) => o.status === 'rejected').length;
    const revenueUsd = orders.filter((o) => o.status === 'confirmed').reduce((sum, o) => sum + Number(o.totalUsd || 0), 0);
    return { pending, confirmed, rejected, revenueUsd, total: orders.length };
  }, [orders]);

  const handleSignIn = async (e) => {
    e.preventDefault();
    setAuthLoading(true);
    setAuthError('');
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
      setPassword('');
    } catch (err) {
      console.error(err);
      setAuthError('Sign-in failed. Check your admin email/password (Firebase Auth) and try again.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setIsAdmin(false);
  };

  const saveConfig = async () => {
    setConfigSaving(true);
    setConfigMsg('');
    try {
      const iso = fromLocalInputValue(configDraft.eventDateLocal);
      if (!iso) throw new Error('Invalid date');
      await setDoc(
        doc(db, 'eventConfig', 'main'),
        {
          eventDateISO: iso,
          ticketsSold: Math.max(0, Number(configDraft.ticketsSold) || 0),
          totalCapacity: Math.max(1, Number(configDraft.totalCapacity) || 1),
          revealHoursBefore: Math.max(0, Number(configDraft.revealHoursBefore) || 0),
          forceRevealVenue: Boolean(configDraft.forceRevealVenue),
          activityEnabled: Boolean(configDraft.activityEnabled),
          activityPerHour: Math.max(3, Number(configDraft.activityPerHour) || 3),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      setConfigMsg('Event settings saved. Live site updated.');
    } catch (err) {
      console.error(err);
      setConfigMsg('Could not save settings. Confirm admin access/rules.');
    } finally {
      setConfigSaving(false);
    }
  };

  const bumpSold = async (delta) => {
    try {
      await setDoc(
        doc(db, 'eventConfig', 'main'),
        { ticketsSold: increment(delta), updatedAt: serverTimestamp() },
        { merge: true }
      );
    } catch (err) {
      console.error(err);
      setConfigMsg('Could not update sold count.');
    }
  };

  const saveVenue = async () => {
    setVenueSaving(true);
    setVenueMsg('');
    try {
      await setDoc(
        doc(db, 'eventSecrets', 'main'),
        {
          venueName: venueDraft.venueName.trim(),
          venueAddress: venueDraft.venueAddress.trim(),
          gateCode: venueDraft.gateCode.trim(),
          directionsNote: venueDraft.directionsNote.trim(),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      setVenueMsg('Secret venue saved. It will be revealed only to confirmed pass holders when the reveal window opens.');
    } catch (err) {
      console.error(err);
      setVenueMsg('Could not save venue. Confirm admin access/rules.');
    } finally {
      setVenueSaving(false);
    }
  };

  const revealStatus = getVenueRevealStatus(config.eventDateISO, config.revealHoursBefore, config.forceRevealVenue);
  const secretVenuePayload = {
    venueName: venueDraft.venueName.trim(),
    venueAddress: venueDraft.venueAddress.trim(),
    gateCode: venueDraft.gateCode.trim(),
    directionsNote: venueDraft.directionsNote.trim(),
  };
  const hasVenue = Boolean(secretVenuePayload.venueName && secretVenuePayload.venueAddress);

  const updateOrderStatus = async (order, nextStatus) => {
    setActionBusy(order.id + nextStatus);
    try {
      const orderRef = doc(db, 'orders', order.id);
      const passRef = doc(db, 'passes', order.accessHash);
      const patch = {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      };

      if (nextStatus === 'confirmed') {
        patch.confirmedAt = serverTimestamp();
        patch.emailStatus = 'pending_integration'; // Email sending will be wired later
        patch.venueRevealed = revealStatus.isOpen && hasVenue;
        if (revealStatus.isOpen && hasVenue) {
          patch.secretVenue = secretVenuePayload;
        }
      }
      if (nextStatus === 'rejected') {
        patch.rejectedAt = serverTimestamp();
      }

      await updateDoc(orderRef, patch);

      const passPatch = {
        status: nextStatus,
        updatedAt: serverTimestamp(),
        venueRevealed: nextStatus === 'confirmed' && revealStatus.isOpen && hasVenue,
        secretVenue: nextStatus === 'confirmed' && revealStatus.isOpen && hasVenue ? secretVenuePayload : null,
      };
      await setDoc(passRef, passPatch, { merge: true });
    } catch (err) {
      console.error(err);
      alert('Action failed. Check admin permissions / Firestore rules.');
    } finally {
      setActionBusy('');
    }
  };

  const copyText = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // ignore
    }
  };

  if (!adminUser) {
    return (
      <div className="max-w-md mx-auto tab-enter">
        <div className="liquid-glass rounded-3xl p-6 sm:p-7 space-y-5">
          <div className="text-center space-y-2">
            <div className="w-12 h-12 rounded-2xl bg-amber-300/15 border border-amber-300/30 flex items-center justify-center mx-auto">
              <Lock className="w-6 h-6 text-amber-200" />
            </div>
            <p className="text-[11px] uppercase tracking-[0.22em] text-amber-300 font-semibold">Admin Only</p>
            <h1 className="font-display text-3xl font-bold text-white">Control Portal</h1>
            <p className="text-xs text-white/65">Sign in with the admin Firebase Auth account. Access is granted only if your account is listed in Firestore <span className="font-mono text-white/80">admins</span>.</p>
          </div>

          <form onSubmit={handleSignIn} className="space-y-3">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-white/75">Admin Email</span>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full rounded-2xl bg-black/45 border border-white/15 px-3.5 py-2.5 text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-amber-300/60" placeholder="admin@email.com" required />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-white/75">Password</span>
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} className="w-full rounded-2xl bg-black/45 border border-white/15 px-3.5 py-2.5 text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-amber-300/60" placeholder="••••••••" required />
            </label>
            {authError && <div className="rounded-2xl bg-rose-500/15 border border-rose-400/30 px-3.5 py-2.5 text-xs text-rose-200">{authError}</div>}
            <button type="submit" disabled={authLoading} className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-white text-slate-950 text-sm font-bold hover:bg-amber-200 transition-colors disabled:opacity-60 cursor-pointer">
              {authLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogIn className="w-4 h-4" />}
              <span>{authLoading ? 'Signing in...' : 'Sign In to Admin'}</span>
            </button>
          </form>

          <div className="liquid-glass-dark rounded-2xl p-3.5 text-[11px] text-white/60 space-y-1.5">
            <div className="font-semibold text-white/80">Setup (one-time):</div>
            <p>1) Firebase Auth → enable Email/Password and create/sign in your admin user.</p>
            <p>2) In Firestore → <span className="font-mono text-white/80">users/{'{adminUid}'}</span> set <span className="font-mono">isAdmin: true</span> (or create <span className="font-mono text-white/80">admins/{'{adminUid}'}</span>). You can do this from the Firebase console.</p>
            <p>3) Deploy the included <span className="font-mono">firestore.rules</span>.</p>
          </div>
        </div>
      </div>
    );
  }

  if (adminCheckLoading) {
    return (
      <div className="max-w-md mx-auto liquid-glass rounded-3xl p-8 text-center tab-enter">
        <Loader2 className="w-6 h-6 animate-spin text-amber-300 mx-auto" />
        <p className="text-sm text-white/70 mt-3">Verifying admin access...</p>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="max-w-md mx-auto liquid-glass rounded-3xl p-6 sm:p-7 space-y-4 text-center tab-enter">
        <ShieldAlert className="w-10 h-10 text-rose-300 mx-auto" />
        <h2 className="font-display text-2xl font-bold text-white">Access Denied</h2>
        <p className="text-sm text-white/65">You are signed in as <span className="text-white font-medium">{adminUser.email}</span>, but this account is not marked as admin.</p>
        <div className="liquid-glass-dark rounded-2xl p-3.5 text-left text-[11px] text-white/65 space-y-1.5">
          <div className="font-semibold text-white/85">To grant admin access (no UID needed):</div>
          <p>1. Firestore Database → collection <span className="font-mono text-white/85">admins</span> → add a document with ID = <span className="font-mono text-amber-200">{adminUser.email?.toLowerCase()}</span></p>
          <p>2. Set any field, e.g. <span className="font-mono text-amber-200">isAdmin</span> = <span className="font-mono text-emerald-300">true</span> (boolean). (Or set <span className="font-mono">isAdmin: true</span> on a <span className="font-mono">users</span> doc with that email as its ID.)</p>
          <p className="text-white/45">Then refresh/sign in again. (Make sure the updated Firestore rules are published.)</p>
        </div>
        <button type="button" onClick={handleSignOut} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white/10 border border-white/15 text-sm font-semibold text-white hover:bg-white/15 cursor-pointer">
          <LogOut className="w-4 h-4" /> Sign out
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6 tab-enter">
      <div className="liquid-glass rounded-3xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.22em] text-amber-300 font-semibold">Admin Control Room</p>
          <h1 className="font-display text-3xl font-bold text-white">Masked Experience Dashboard</h1>
          <p className="text-xs text-white/60 mt-1">Signed in as {adminUser.email} • {firestoreConnected ? 'Firestore live' : 'Firestore connecting...'}</p>
        </div>
        <button type="button" onClick={handleSignOut} className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full bg-white/10 border border-white/15 text-xs font-semibold text-white hover:bg-white/15 cursor-pointer">
          <LogOut className="w-4 h-4" /> Sign out
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="liquid-glass rounded-2xl p-4"><div className="text-[11px] text-white/55 uppercase tracking-wider">Pending</div><div className="text-2xl font-extrabold text-amber-200 mt-1 tabular-nums">{stats.pending}</div></div>
        <div className="liquid-glass rounded-2xl p-4"><div className="text-[11px] text-white/55 uppercase tracking-wider">Confirmed</div><div className="text-2xl font-extrabold text-emerald-300 mt-1 tabular-nums">{stats.confirmed}</div></div>
        <div className="liquid-glass rounded-2xl p-4"><div className="text-[11px] text-white/55 uppercase tracking-wider">Rejected</div><div className="text-2xl font-extrabold text-rose-300 mt-1 tabular-nums">{stats.rejected}</div></div>
        <div className="liquid-glass rounded-2xl p-4"><div className="text-[11px] text-white/55 uppercase tracking-wider">Confirmed Revenue</div><div className="text-2xl font-extrabold text-white mt-1 tabular-nums">{formatUsd(stats.revenueUsd)}</div></div>
        <div className="liquid-glass rounded-2xl p-4 col-span-2 lg:col-span-1"><div className="text-[11px] text-white/55 uppercase tracking-wider">Live Counter</div><div className="text-2xl font-extrabold text-white mt-1 tabular-nums">{Number(config.ticketsSold || 0)}/{Number(config.totalCapacity || 0)}</div></div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <div className="liquid-glass rounded-3xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-sm font-bold uppercase tracking-wider text-white flex items-center gap-2"><Ticket className="w-4 h-4 text-amber-300" /> Event & Ticket Controls</h2>
            <button type="button" onClick={saveConfig} disabled={configSaving} className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white text-slate-950 text-xs font-bold hover:bg-amber-200 disabled:opacity-60 cursor-pointer">
              {configSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />} Save
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1.5 sm:col-span-2">
              <span className="text-xs font-medium text-white/75">Event Date & Time (countdown target)</span>
              <input type="datetime-local" value={configDraft.eventDateLocal} onChange={(e) => setConfigDraft((p) => ({ ...p, eventDateLocal: e.target.value }))} className="w-full rounded-2xl bg-black/45 border border-white/15 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-300/60" />
            </label>
            <label className="space-y-1.5">
              <span className="text-xs font-medium text-white/75">Tickets Sold (manual)</span>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => { setConfigDraft((p) => ({ ...p, ticketsSold: Math.max(0, Number(p.ticketsSold || 0) - 1) })); bumpSold(-1); }} className="w-9 h-9 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center hover:bg-white/15 cursor-pointer"><Minus className="w-4 h-4" /></button>
                <input type="number" min="0" value={configDraft.ticketsSold} onChange={(e) => setConfigDraft((p) => ({ ...p, ticketsSold: e.target.value }))} className="w-full rounded-2xl bg-black/45 border border-white/15 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-300/60" />
                <button type="button" onClick={() => { setConfigDraft((p) => ({ ...p, ticketsSold: Number(p.ticketsSold || 0) + 1 })); bumpSold(1); }} className="w-9 h-9 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center hover:bg-white/15 cursor-pointer"><Plus className="w-4 h-4" /></button>
              </div>
            </label>
            <label className="space-y-1.5">
              <span className="text-xs font-medium text-white/75">Total Capacity</span>
              <input type="number" min="1" value={configDraft.totalCapacity} onChange={(e) => setConfigDraft((p) => ({ ...p, totalCapacity: e.target.value }))} className="w-full rounded-2xl bg-black/45 border border-white/15 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-300/60" />
            </label>
            <label className="space-y-1.5">
              <span className="text-xs font-medium text-white/75">Reveal Location (hours before event)</span>
              <input type="number" min="0" value={configDraft.revealHoursBefore} onChange={(e) => setConfigDraft((p) => ({ ...p, revealHoursBefore: e.target.value }))} className="w-full rounded-2xl bg-black/45 border border-white/15 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-300/60" />
            </label>
            <label className="space-y-1.5">
              <span className="text-xs font-medium text-white/75">Fake Live Activity / Hour (min 3)</span>
              <input type="number" min="3" max="20" value={configDraft.activityPerHour} onChange={(e) => setConfigDraft((p) => ({ ...p, activityPerHour: e.target.value }))} className="w-full rounded-2xl bg-black/45 border border-white/15 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-300/60" />
            </label>
          </div>

          <div className="flex flex-wrap gap-4 pt-1">
            <label className="inline-flex items-center gap-2 text-xs text-white/80 cursor-pointer">
              <input type="checkbox" checked={configDraft.forceRevealVenue} onChange={(e) => setConfigDraft((p) => ({ ...p, forceRevealVenue: e.target.checked }))} className="accent-amber-300" />
              Force reveal venue now (confirmed passes only)
            </label>
            <label className="inline-flex items-center gap-2 text-xs text-white/80 cursor-pointer">
              <input type="checkbox" checked={configDraft.activityEnabled} onChange={(e) => setConfigDraft((p) => ({ ...p, activityEnabled: e.target.checked }))} className="accent-emerald-300" />
              Enable anonymous live buyer popups
            </label>
          </div>
          {configMsg && <p className="text-xs text-amber-200">{configMsg}</p>}
        </div>

        <div className="liquid-glass rounded-3xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-sm font-bold uppercase tracking-wider text-white flex items-center gap-2"><MapPin className="w-4 h-4 text-emerald-300" /> Secret Venue (Classified)</h2>
            <button type="button" onClick={saveVenue} disabled={venueSaving} className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-emerald-300 text-slate-950 text-xs font-bold hover:bg-emerald-200 disabled:opacity-60 cursor-pointer">
              {venueSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />} Save Venue
            </button>
          </div>
          <p className="text-[11px] text-white/60">
            Stored in <span className="font-mono">eventSecrets/main</span> (admin-only). Confirmed passes can see it in the Venue portal only when reveal window is open ({config.revealHoursBefore ?? 48}h before event) or force-reveal is on.
            {' '}Current status: <span className={revealStatus.isOpen ? 'text-emerald-300 font-semibold' : 'text-amber-200 font-semibold'}>{revealStatus.isOpen ? 'REVEAL WINDOW OPEN' : 'LOCKED'}</span>
          </p>
          <div className="space-y-3">
            <label className="space-y-1.5 block">
              <span className="text-xs font-medium text-white/75">Venue Name</span>
              <input value={venueDraft.venueName} onChange={(e) => setVenueDraft((p) => ({ ...p, venueName: e.target.value }))} className="w-full rounded-2xl bg-black/45 border border-white/15 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-300/60" placeholder="Private venue name" />
            </label>
            <label className="space-y-1.5 block">
              <span className="text-xs font-medium text-white/75">Venue Address / Location</span>
              <textarea value={venueDraft.venueAddress} onChange={(e) => setVenueDraft((p) => ({ ...p, venueAddress: e.target.value }))} rows={2} className="w-full rounded-2xl bg-black/45 border border-white/15 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-300/60 resize-none" placeholder="Full address / directions landmark" />
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1.5 block">
                <span className="text-xs font-medium text-white/75">Gate Code / Entry Note (optional)</span>
                <input value={venueDraft.gateCode} onChange={(e) => setVenueDraft((p) => ({ ...p, gateCode: e.target.value }))} className="w-full rounded-2xl bg-black/45 border border-white/15 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-300/60" placeholder="e.g. MASK4-ENTRY" />
              </label>
              <label className="space-y-1.5 block">
                <span className="text-xs font-medium text-white/75">Extra Directions (optional)</span>
                <input value={venueDraft.directionsNote} onChange={(e) => setVenueDraft((p) => ({ ...p, directionsNote: e.target.value }))} className="w-full rounded-2xl bg-black/45 border border-white/15 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-300/60" placeholder="Parking / call on arrival..." />
              </label>
            </div>
          </div>
          {venueMsg && <p className="text-xs text-emerald-200">{venueMsg}</p>}
          {!venueLoaded && <p className="text-xs text-white/45">Loading venue...</p>}
        </div>
      </div>

      <div className="liquid-glass rounded-3xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-bold uppercase tracking-wider text-white flex items-center gap-2"><ShieldCheck className="w-4 h-4 text-amber-300" /> Ticket Reservations & Manual Approval</h2>
          <div className="text-[11px] text-white/55">Confirming updates status live. Email dispatch is marked as "pending integration" for now (wire later).</div>
        </div>
        {ordersError && <div className="rounded-2xl bg-rose-500/15 border border-rose-400/30 px-3.5 py-2.5 text-xs text-rose-200">{ordersError}</div>}

        <div className="space-y-3">
          {orders.length === 0 ? (
            <div className="liquid-glass-dark rounded-2xl p-6 text-center text-sm text-white/60">No reservations yet. They will appear here in real time.</div>
          ) : (
            orders.map((order) => (
              <div key={order.id} className="liquid-glass-dark rounded-2xl p-4 border border-white/10 space-y-3">
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-white">{order.nickname || 'Guest'}</span>
                      <span className="text-xs text-white/45 font-mono">{order.passCode}</span>
                      {order.status === 'confirmed' ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-400/15 border border-emerald-400/30 text-[10px] font-bold text-emerald-200"><CheckCircle2 className="w-3 h-3" /> Confirmed</span>
                      ) : order.status === 'rejected' ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-500/15 border border-rose-400/30 text-[10px] font-bold text-rose-200"><XCircle className="w-3 h-3" /> Rejected</span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-400/15 border border-amber-300/30 text-[10px] font-bold text-amber-200"><Clock className="w-3 h-3" /> Pending</span>
                      )}
                    </div>
                    <div className="text-xs text-white/70">
                      <span className="text-white font-medium">{order.tierName}</span> ({order.categoryName}) {order.roomName && order.roomName !== 'No Room Booking' ? `+ ${order.roomName}` : ''} {order.loungeName && order.loungeName !== 'No Lounge Upgrade' ? `+ ${order.loungeName}` : ''}
                    </div>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-white/60">
                      <span className="inline-flex items-center gap-1"><Mail className="w-3 h-3" /> {order.gmail}</span>
                      <span>{order.phone}</span>
                      <span className="text-amber-200 font-semibold">{formatUsd(order.totalUsd || 0)} USD</span>
                      <span>{order.paymentSymbol} ({order.paymentNetwork})</span>
                    </div>
                    {order.txRef ? <div className="text-[11px] text-white/45 font-mono break-all">Tx/Ref: {order.txRef}</div> : null}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button type="button" onClick={() => copyText(order.gmail || '')} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full bg-white/8 border border-white/15 text-[11px] font-semibold text-white hover:bg-white/12 cursor-pointer">
                      <Copy className="w-3 h-3" /> Copy Gmail
                    </button>
                    {order.status !== 'confirmed' && (
                      <button
                        type="button"
                        disabled={actionBusy === order.id + 'confirmed'}
                        onClick={() => updateOrderStatus(order, 'confirmed')}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full bg-emerald-300 text-slate-950 text-[11px] font-bold hover:bg-emerald-200 disabled:opacity-60 cursor-pointer"
                      >
                        {actionBusy === order.id + 'confirmed' ? <Loader2 className="w-3 h-3 animate-spin" /> : <Send className="w-3 h-3" />}
                        Confirm &amp; Send
                      </button>
                    )}
                    {order.status !== 'rejected' && (
                      <button
                        type="button"
                        disabled={actionBusy === order.id + 'rejected'}
                        onClick={() => updateOrderStatus(order, 'rejected')}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full bg-rose-500/15 border border-rose-400/30 text-[11px] font-semibold text-rose-200 hover:bg-rose-500/20 disabled:opacity-60 cursor-pointer"
                      >
                        {actionBusy === order.id + 'rejected' ? <Loader2 className="w-3 h-3 animate-spin" /> : <XCircle className="w-3 h-3" />}
                        Reject
                      </button>
                    )}
                    {order.status !== 'pending' && (
                      <button
                        type="button"
                        disabled={actionBusy === order.id + 'pending'}
                        onClick={() => updateOrderStatus(order, 'pending')}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full bg-white/8 border border-white/15 text-[11px] font-semibold text-white hover:bg-white/12 disabled:opacity-60 cursor-pointer"
                      >
                        {actionBusy === order.id + 'pending' ? <Loader2 className="w-3 h-3 animate-spin" /> : <RefreshCw className="w-3 h-3" />}
                        Set Pending
                      </button>
                    )}
                  </div>
                </div>
                <div className="text-[10px] text-white/40 flex flex-wrap gap-x-3 gap-y-1">
                  <span>Order: {order.id}</span>
                  <span>Guests: {order.guestCount}</span>
                  <span>Pay to: {order.paymentAddress}</span>
                  {order.emailStatus ? <span>Email: {order.emailStatus}</span> : <span>Email: not wired yet</span>}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}






