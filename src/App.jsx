import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { LogIn, LogOut, Shield, UserRound } from 'lucide-react';
import { doc, getDoc } from 'firebase/firestore';
import LiquidBottomNav from './components/LiquidBottomNav';
import LiveBuyerActivity from './components/LiveBuyerActivity';
import HomeView from './components/HomeView';
import MenuView from './components/MenuView';
import TicketsView from './components/TicketsView';
import VenueAccessView from './components/VenueAccessView';
import VibeView from './components/VibeView';
import AdminView from './components/AdminView';
import AuthModal from './components/AuthModal';
import { useEventConfig } from './hooks/useEventData';
import { auth, db } from './lib/firebase';
import { getSavedLocalPass } from './lib/passUtils';
import { EVENT_DEFAULTS } from './data/eventCatalog';
import { signOut } from 'firebase/auth';

export default function App() {
  const { config, loading, firestoreConnected } = useEventConfig();
  const [activeTab, setActiveTab] = useState('home');
  const [ticketSelection, setTicketSelection] = useState({
    categoryId: 'regular',
    tierId: 'reg-individual',
    roomId: 'none',
    loungeId: 'none',
  });
  const [savedPass, setSavedPass] = useState(() => getSavedLocalPass());
  const [adminUser, setAdminUser] = useState(null);
  const [userProfile, setUserProfile] = useState(null);
  const [profileLoading, setProfileLoading] = useState(true);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [pendingTab, setPendingTab] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [publicExtraSold, setPublicExtraSold] = useState(0);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setAdminUser(user);
      if (!user) {
        setUserProfile(null);
        setIsAdmin(false);
        setProfileLoading(false);
        return;
      }
      try {
        const snap = await getDoc(doc(db, 'users', user.uid));
        if (snap.exists()) {
          setUserProfile(snap.data());
        } else {
          // fallback profile from auth record
          setUserProfile({
            uid: user.uid,
            nickname: user.displayName || '',
            phone: '',
            gmail: (user.email || '').toLowerCase(),
            isAdmin: false,
          });
        }
      } catch {
        setUserProfile({
          uid: user.uid,
          nickname: user.displayName || '',
          phone: '',
          gmail: (user.email || '').toLowerCase(),
          isAdmin: false,
        });
      } finally {
        setProfileLoading(false);
      }
    });
    return () => unsub();
  }, []);

  // Determine admin visibility from Firestore (admins collection or users/{uid}.isAdmin)
  useEffect(() => {
    let cancelled = false;
    async function checkAdmin() {
      if (!adminUser) {
        if (!cancelled) setIsAdmin(false);
        return;
      }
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
        const userIsAdmin = (userSnap?.exists?.() && userSnap.data().isAdmin === true) ||
          (userEmailSnap?.exists?.() && userEmailSnap.data().isAdmin === true);
        const adminEmailDoc = emailSnap?.exists?.() ? emailSnap.data() : null;
        const adminEmailOk = Boolean(emailSnap?.exists?.()) && (adminEmailDoc?.isAdmin === true || adminEmailDoc?.role === 'admin' || Object.keys(adminEmailDoc || {}).length >= 0);
        const ok = Boolean(uidSnap?.exists?.()) || adminEmailOk || Boolean(matchByDoc) || userIsAdmin;
        if (!cancelled) setIsAdmin(ok);
      } catch {
        if (!cancelled) setIsAdmin(false);
      }
    }
    checkAdmin();
    return () => { cancelled = true; };
  }, [adminUser]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [activeTab]);

  // Prevent non-admins from landing on admin tab
  useEffect(() => {
    if (!isAdmin && activeTab === 'admin') setActiveTab('home');
  }, [isAdmin, activeTab]);

  const displayConfig = useMemo(() => ({ ...config, ticketsSold: Math.max(0, Number(config.ticketsSold ?? 0)) + publicExtraSold }), [config, publicExtraSold]);

  const badges = useMemo(() => {
    const remaining = Math.max(
      0,
      Number(displayConfig.totalCapacity ?? EVENT_DEFAULTS.totalCapacity) -
        Number(displayConfig.ticketsSold ?? 0)
    );
    return {
      tickets: remaining > 0 && remaining <= 50 ? remaining : remaining > 0 ? '!' : null,
      venue: savedPass?.status === 'confirmed' ? true : null,
    };
  }, [displayConfig.totalCapacity, displayConfig.ticketsSold, savedPass?.status]);

  const navigate = (tab) => {
    if (tab === 'tickets' && !adminUser) {
      setPendingTab('tickets');
      setAuthModalOpen(true);
      return;
    }
    if (tab === 'admin' && !isAdmin) return;
    setActiveTab(tab);
  };

  const handleSelectTicket = (categoryId, tierId) => {
    setTicketSelection((prev) => ({ ...prev, categoryId, tierId }));
    navigate('tickets');
  };

  const handleSelectRoom = (roomId) => {
    setTicketSelection((prev) => ({ ...prev, roomId }));
    navigate('tickets');
  };

  const handleSelectLounge = (loungeId) => {
    setTicketSelection((prev) => ({ ...prev, loungeId }));
    navigate('tickets');
  };

  const handlePassSaved = (pass) => {
    setSavedPass(pass);
  };

  const handleAuthed = (profile) => {
    if (profile) setUserProfile(profile);
    setProfileLoading(false);
    const dest = pendingTab || 'tickets';
    setPendingTab(null);
    setAuthModalOpen(false);
    setActiveTab(dest);
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setUserProfile(null);
    setIsAdmin(false);
    setActiveTab('home');
  };

  return (
    <div className="min-h-dvh relative text-white">
      <div className="ambient-backdrop" aria-hidden="true">
        <div className="ambient-orb w-72 h-72 bg-emerald-500/25 top-[-40px] left-[-60px]" />
        <div className="ambient-orb w-80 h-80 bg-amber-400/20 top-[18%] right-[-80px]" style={{ animationDelay: '2s' }} />
        <div className="ambient-orb w-72 h-72 bg-rose-500/15 bottom-[18%] left-[10%]" style={{ animationDelay: '4s' }} />
        <div className="ambient-orb w-64 h-64 bg-cyan-400/15 bottom-[5%] right-[15%]" style={{ animationDelay: '1s' }} />
      </div>

      <LiveBuyerActivity
        enabled={config.activityEnabled !== false}
        perHour={config.activityPerHour ?? EVENT_DEFAULTS.activityPerHour}
        onFakePurchase={(qty = 1) => setPublicExtraSold((n) => n + Math.max(1, Number(qty) || 1))}
      />

      <div className="relative z-10 mx-auto w-full max-w-6xl px-4 sm:px-6 pt-5 sm:pt-8 pb-32">
        <header className="flex items-center justify-between gap-3 mb-6 sm:mb-8">
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className="flex items-center gap-3 text-left cursor-pointer"
            aria-label="Go to home"
          >
            <div className="w-10 h-10 rounded-2xl liquid-glass flex items-center justify-center border border-amber-300/30">
              <span className="font-display text-lg font-bold text-amber-200">M4</span>
            </div>
            <div className="leading-tight">
              <div className="text-[10px] uppercase tracking-[0.24em] text-amber-300/90 font-semibold">
                The Masked Pride Collective
              </div>
              <div className="font-display text-lg sm:text-xl font-bold text-white">
                The Masked Experience 4.0
              </div>
            </div>
          </button>

          <div className="flex items-center gap-2">
            <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/5 border border-white/10 text-[11px] text-white/70">
              <span className={`w-1.5 h-1.5 rounded-full ${firestoreConnected ? 'bg-emerald-400' : 'bg-amber-300'} animate-pulse`} />
              <span>{firestoreConnected ? 'Live Sync' : 'Preview Mode'}</span>
            </div>

            {adminUser ? (
              <div className="flex items-center gap-2">
                <div className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/5 border border-white/10 text-[11px] text-white/80 max-w-[180px]">
                  <UserRound className="w-3.5 h-3.5 text-amber-200 shrink-0" />
                  <span className="truncate">{userProfile?.nickname || adminUser.email}</span>
                </div>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full border text-[11px] font-semibold bg-white/5 text-white/75 border-white/15 hover:bg-white/10 transition-all cursor-pointer"
                  title="Sign out"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Sign out</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => { setPendingTab(null); setAuthModalOpen(true); }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full border text-[11px] font-semibold bg-white/5 text-white/75 border-white/15 hover:bg-white/10 transition-all cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Sign in</span>
              </button>
            )}

            {isAdmin && (
              <button
                type="button"
                onClick={() => setActiveTab('admin')}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-full border text-[11px] font-semibold transition-all cursor-pointer ${
                  activeTab === 'admin'
                    ? 'bg-amber-300 text-slate-950 border-amber-200'
                    : 'bg-white/5 text-white/75 border-white/15 hover:bg-white/10'
                }`}
                aria-label="Open admin portal"
                title="Admin portal"
              >
                <Shield className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Admin</span>
              </button>
            )}
          </div>
        </header>

        <main>
          {activeTab === 'home' && <HomeView config={displayConfig} onNavigate={navigate} />}
          {activeTab === 'menu' && (
            <MenuView
              onSelectTicket={handleSelectTicket}
              onSelectRoom={handleSelectRoom}
              onSelectLounge={handleSelectLounge}
            />
          )}
          {activeTab === 'tickets' && (
            <TicketsView
              config={displayConfig}
              selection={ticketSelection}
              onSelectionChange={setTicketSelection}
              onPassSaved={handlePassSaved}
              onNavigate={navigate}
              onRealPurchase={(qty = 1) => setPublicExtraSold((n) => n + Math.max(1, Number(qty) || 1))}
              user={adminUser}
              userProfile={userProfile}
              onRequireAuth={() => { setPendingTab('tickets'); setAuthModalOpen(true); }}
            />
          )}
          {activeTab === 'venue' && (
            <VenueAccessView config={config} savedPass={savedPass} onNavigate={navigate} />
          )}
          {activeTab === 'vibe' && <VibeView config={displayConfig} onNavigate={navigate} />}
          {activeTab === 'admin' && isAdmin && (
            <AdminView
              config={config}
              adminUser={adminUser}
              firestoreConnected={firestoreConnected}
            />
          )}
        </main>

        <footer className="mt-10 pb-2 text-center space-y-2">
          <p className="text-[11px] uppercase tracking-[0.22em] text-white/45">
            The Masked Experience 4.0 • Masked Event • Private Anonymous End-of-Year Party
          </p>
          <p className="text-[11px] text-white/35">
            © {new Date().getFullYear()} The Masked Pride Collective. All reservations subject to admin confirmation.
          </p>
        </footer>
      </div>

      <LiquidBottomNav activeTab={activeTab === 'admin' ? 'home' : activeTab} onChangeTab={navigate} badges={badges} />

      <AuthModal
        open={authModalOpen}
        onClose={() => { setAuthModalOpen(false); setPendingTab(null); }}
        onAuthed={handleAuthed}
        initialMode="signup"
      />
    </div>
  );
}



