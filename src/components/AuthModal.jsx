import { useState } from 'react';
import { Loader2, Lock, Mail, Phone, User, X } from 'lucide-react';
import { createUserWithEmailAndPassword, signInWithEmailAndPassword, updateProfile } from 'firebase/auth';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db } from '../lib/firebase';

export default function AuthModal({ open, onClose, onAuthed, initialMode = 'signup' }) {
  const [mode, setMode] = useState(initialMode); // 'signup' | 'login'
  const [form, setForm] = useState({ nickname: '', phone: '', gmail: '', password: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!open) return null;

  const set = (patch) => setForm((p) => ({ ...p, ...patch }));

  const handleSignup = async (e) => {
    e.preventDefault();
    setError('');
    const nickname = form.nickname.trim();
    const phone = form.phone.trim();
    const gmail = form.gmail.trim().toLowerCase();
    const password = form.password;
    if (nickname.length < 2) return setError('Enter a nickname (at least 2 characters).');
    if (!/^\+?[0-9\s-]{8,16}$/.test(phone)) return setError('Enter a valid phone number.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(gmail)) return setError('Enter a valid email address.');
    if (password.length < 6) return setError('Password must be at least 6 characters.');
    setLoading(true);
    try {
      const cred = await createUserWithEmailAndPassword(auth, gmail, password);
      await updateProfile(cred.user, { displayName: nickname });
      await setDoc(doc(db, 'users', cred.user.uid), {
        uid: cred.user.uid,
        nickname,
        phone,
        gmail,
        isAdmin: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }, { merge: true });
      onAuthed?.({ uid: cred.user.uid, nickname, phone, gmail, isAdmin: false });
      onClose?.();
    } catch (err) {
      console.error(err);
      const code = err?.code || '';
      if (code === 'auth/email-already-in-use') setError('This email is already registered. Try signing in.');
      else if (code === 'auth/invalid-email') setError('Enter a valid email address.');
      else if (code === 'auth/weak-password') setError('Password is too weak (min 6 characters).');
      else setError('Could not create account. Check your connection and try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    const gmail = form.gmail.trim().toLowerCase();
    const password = form.password;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(gmail)) return setError('Enter a valid email address.');
    if (!password) return setError('Enter your password.');
    setLoading(true);
    try {
      await signInWithEmailAndPassword(auth, gmail, password);
      onAuthed?.();
      onClose?.();
    } catch (err) {
      console.error(err);
      setError('Sign-in failed. Check your email and password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center px-4 py-6">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} aria-hidden="true" />
      <div className="relative w-full max-w-md liquid-glass rounded-3xl p-5 sm:p-6 border border-white/20 shadow-2xl tab-enter">
        <button type="button" onClick={onClose} className="absolute top-3 right-3 w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white/80 cursor-pointer" aria-label="Close">
          <X className="w-4 h-4" />
        </button>

        <div className="text-center space-y-2 mb-5 pr-6">
          <div className="rainbow-pill inline-flex items-center justify-center px-4 py-1.5 rounded-full text-[10px] uppercase tracking-[0.2em] text-white/90 font-semibold">
            {mode === 'signup' ? 'Quick signup' : 'Welcome back'}
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
            {mode === 'signup' ? 'Create your account' : 'Sign in'}
          </h2>
          <p className="text-xs text-white/65">
            {mode === 'signup'
              ? 'So we can save your pass and send your ticket when it’s confirmed.'
              : 'Sign in to continue to tickets.'}
          </p>
        </div>

        <form onSubmit={mode === 'signup' ? handleSignup : handleLogin} className="space-y-3">
          {mode === 'signup' && (
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-white/75">Nickname</span>
              <div className="relative">
                <User className="w-4 h-4 text-white/35 absolute left-3 top-1/2 -translate-y-1/2" />
                <input value={form.nickname} onChange={(e) => set({ nickname: e.target.value })} placeholder="What should we call you?" className="w-full rounded-2xl bg-black/40 border border-white/15 pl-9 pr-3.5 py-2.5 text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-white/40" required />
              </div>
            </label>
          )}

          {mode === 'signup' && (
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-white/75">Phone number</span>
              <div className="relative">
                <Phone className="w-4 h-4 text-white/35 absolute left-3 top-1/2 -translate-y-1/2" />
                <input value={form.phone} onChange={(e) => set({ phone: e.target.value })} placeholder="+234..." className="w-full rounded-2xl bg-black/40 border border-white/15 pl-9 pr-3.5 py-2.5 text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-white/40" required />
              </div>
            </label>
          )}

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-white/75">Email</span>
            <div className="relative">
              <Mail className="w-4 h-4 text-white/35 absolute left-3 top-1/2 -translate-y-1/2" />
              <input type="email" value={form.gmail} onChange={(e) => set({ gmail: e.target.value })} placeholder="you@gmail.com" className="w-full rounded-2xl bg-black/40 border border-white/15 pl-9 pr-3.5 py-2.5 text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-white/40" required />
            </div>
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-white/75">Password {mode === 'signup' ? '(min 6 characters)' : ''}</span>
            <div className="relative">
              <Lock className="w-4 h-4 text-white/35 absolute left-3 top-1/2 -translate-y-1/2" />
              <input type="password" value={form.password} onChange={(e) => set({ password: e.target.value })} placeholder="••••••••" className="w-full rounded-2xl bg-black/40 border border-white/15 pl-9 pr-3.5 py-2.5 text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-white/40" required />
            </div>
          </label>

          {error && <div className="rounded-2xl bg-rose-500/15 border border-rose-400/30 px-3.5 py-2.5 text-xs text-rose-200">{error}</div>}

          <button type="submit" disabled={loading} className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-white text-slate-950 text-sm font-bold hover:bg-amber-100 transition-all disabled:opacity-60 cursor-pointer">
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{loading ? 'Please wait...' : mode === 'signup' ? 'Create account' : 'Sign in'}</span>
          </button>
        </form>

        <p className="text-xs text-white/60 text-center mt-4">
          {mode === 'signup' ? (
            <>Already have an account? <button type="button" onClick={() => { setMode('login'); setError(''); }} className="text-white font-semibold underline underline-offset-2 cursor-pointer">Sign in</button></>
          ) : (
            <>New here? <button type="button" onClick={() => { setMode('signup'); setError(''); }} className="text-white font-semibold underline underline-offset-2 cursor-pointer">Create an account</button></>
          )}
        </p>
      </div>
    </div>
  );
}
