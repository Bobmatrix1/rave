const SAVED_PASS_KEY = 'masked_exp_4_saved_pass';

export function generatePassCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(8);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  const part1 = Array.from(bytes.slice(0, 4), (b) => alphabet[b % alphabet.length]).join('');
  const part2 = Array.from(bytes.slice(4, 8), (b) => alphabet[b % alphabet.length]).join('');
  return `MSK-${part1}-${part2}`;
}

export async function computeAccessHash(gmail, passCode) {
  const normalized = `${String(gmail || '').trim().toLowerCase()}|${String(passCode || '').trim().toUpperCase()}`;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoded = new TextEncoder().encode(normalized);
    const digest = await crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  let hash = 5381;
  for (let i = 0; i < normalized.length; i += 1) {
    hash = (hash * 33) ^ normalized.charCodeAt(i);
  }
  return `fallback-${Math.abs(hash).toString(16)}`;
}

export function saveLocalPass(passInfo) {
  try {
    localStorage.setItem(SAVED_PASS_KEY, JSON.stringify(passInfo));
  } catch {
    // Ignore storage errors in private browsing
  }
}

export function getSavedLocalPass() {
  try {
    const raw = localStorage.getItem(SAVED_PASS_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function clearSavedLocalPass() {
  try {
    localStorage.removeItem(SAVED_PASS_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function getCountdownParts(targetISO, nowMs = Date.now()) {
  const targetMs = new Date(targetISO).getTime();
  if (Number.isNaN(targetMs)) {
    return { totalMs: 0, days: 0, hours: 0, minutes: 0, seconds: 0, isPast: false };
  }
  const diff = Math.max(0, targetMs - nowMs);
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const minutes = Math.floor((diff / (1000 * 60)) % 60);
  const seconds = Math.floor((diff / 1000) % 60);
  return {
    totalMs: diff,
    days,
    hours,
    minutes,
    seconds,
    isPast: targetMs <= nowMs,
  };
}

export function getVenueRevealStatus(eventDateISO, revealHoursBefore = 48, forceReveal = false, nowMs = Date.now()) {
  const eventMs = new Date(eventDateISO).getTime();
  const revealMs = eventMs - Number(revealHoursBefore || 48) * 60 * 60 * 1000;
  const isOpen = Boolean(forceReveal) || (!Number.isNaN(revealMs) && nowMs >= revealMs);
  return {
    isOpen,
    revealDateISO: Number.isNaN(revealMs) ? eventDateISO : new Date(revealMs).toISOString(),
    countdownToReveal: getCountdownParts(
      Number.isNaN(revealMs) ? eventDateISO : new Date(revealMs).toISOString(),
      nowMs
    ),
  };
}

export function formatEventDisplayDate(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '27 DECEMBER 2026 • 5 PM TILL DAWN';
  const datePart = d
    .toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    })
    .toUpperCase();
  const timePart = d
    .toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    })
    .replace(':00', '')
    .toUpperCase();
  return `${datePart} • ${timePart} TILL DAWN`;
}
