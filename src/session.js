
/** Supabase authentication with optional development-only local demo sessions. */
import { useSyncExternalStore } from 'react';
import { supabase, LOCAL_DEMO_ENABLED } from './lib/supabase.js';

export const REMEMBER_DAYS = 30;
const DEMO_SESSION_KEY = 'knoxia-local-demo-session';
const PUBLIC = new Set(['/', '/terms', '/privacy', '/reset-password', '/verify-email']);
const GUEST = new Set(['/login', '/register', '/forgot-password']);

export const normalizePath = p => p.replace(/\/+$/, '') || '/';

export function accessFor(pathname) {
  const p = normalizePath(pathname);
  return GUEST.has(p) ? 'guest' : PUBLIC.has(p) ? 'public' : 'private';
}

export function safeRedirect(from, fallback = '/dashboard') {
  if (!from || typeof from.pathname !== 'string') return fallback;
  const { pathname } = from;
  if (!pathname.startsWith('/') || pathname.startsWith('//') || accessFor(pathname) !== 'private') return fallback;
  const search = typeof from.search === 'string' && from.search.startsWith('?') ? from.search : '';
  const hash = typeof from.hash === 'string' && from.hash.startsWith('#') ? from.hash : '';
  return pathname + search + hash;
}

for (const key of ['knoxia-session', 'knoxia-remember']) {
  try {
    window.localStorage.removeItem(key);
    window.sessionStorage.removeItem(key);
  } catch { /* storage blocked */ }
}

function readDemoSession() {
  if (!LOCAL_DEMO_ENABLED || supabase) return null;

  try {
    const saved = JSON.parse(
      window.localStorage.getItem(DEMO_SESSION_KEY) || 'null'
    );
    return saved?.user?.id?.startsWith('local-demo:') ? saved : null;
  } catch {
    return null;
  }
}

const listeners = new Set();
let current = readDemoSession();
let ready = !supabase;

const notify = () => listeners.forEach(fn => fn());

const userFrom = session => session?.user ? {
  email: session.user.email || '',
  name: session.user.user_metadata?.full_name || session.user.email?.split('@')[0] || '',
  id: session.user.id,
  metadata: session.user.user_metadata || {},
  createdAt: session.user.created_at,
  verified: !!session.user.email_confirmed_at
} : null;

const sameUser = (a, b) =>
  (a?.id || null) === (b?.id || null) &&
  (a?.email || '') === (b?.email || '') &&
  (a?.name || '') === (b?.name || '') &&
  a?.verified === b?.verified &&
  JSON.stringify(a?.metadata) === JSON.stringify(b?.metadata);

async function loadAdminRole(user) {
  let isAdmin = false;

  if (supabase && user?.id) {
    try {
      const { data, error } = await supabase
        .from('user_roles')
        .select('role')
        .eq('user_id', user.id)
        .eq('role', 'admin')
        .maybeSingle();

      isAdmin = !error && !!data;
    } catch {
      isAdmin = false;
    }
  }

  if (
    current?.user?.id === user?.id &&
    (current?.user?.isAdmin === true) !== isAdmin
  ) {
    current = { user: { ...current.user, isAdmin } };
    notify();
  }
}

function applySession(session) {
  const user = userFrom(session);

  if (!user) {
    if (current !== null || !ready) {
      current = null;
      ready = true;
      notify();
    }
    return;
  }

  if (!current || !sameUser(current.user, user) || !ready) {
    const keepAdmin =
      current?.user?.id === user.id &&
      current.user.isAdmin === true;

    current = { user: { ...user, isAdmin: keepAdmin } };
    ready = true;
    notify();
    loadAdminRole(user);
  }
}

function applyDemoSession(session) {
  current = session;
  ready = true;

  try {
    if (session) {
      window.localStorage.setItem(
        DEMO_SESSION_KEY,
        JSON.stringify(session)
      );
    } else {
      window.localStorage.removeItem(DEMO_SESSION_KEY);
    }
  } catch { /* current tab session remains available */ }

  notify();
}

export const isAdminSession = () =>
  current?.user?.isAdmin === true;

if (supabase) {
  supabase.auth.onAuthStateChange((_event, session) => {
    applySession(session);
  });

  supabase.auth.getSession().then(({ data, error }) => {
    if (error) console.error('KNOXIA authentication:', error.message);
    applySession(error ? null : data.session);
  }).catch(err => {
    console.error('KNOXIA authentication:', err);
    applySession(null);
  });
}

function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

const getSnapshot = () => current;
const getReady = () => ready;

export const getSession = () => current;

export async function login({ email, password }) {
  if (!email || !password) {
    throw new Error('Enter your email and password.');
  }

  if (!supabase && LOCAL_DEMO_ENABLED) {
    const normalizedEmail = email.trim().toLowerCase();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      throw new Error('Enter a valid email address.');
    }

    const isAdmin = normalizedEmail === 'admin@knoxia.local';

    const localName = normalizedEmail
      .split('@')[0]
      .split(/[._-]+/)
      .filter(Boolean)
      .map(part => part.charAt(0).toUpperCase() + part.slice(1))
      .join(' ') || 'Demo Student';

    const user = {
      id: `local-demo:${normalizedEmail}`,
      email: normalizedEmail,
      name: localName,
      metadata: {
        full_name: localName,
        username: normalizedEmail.split('@')[0],
        profile_details: {}
      },
      createdAt: new Date().toISOString(),
      verified: true,
      isAdmin
    };

    const session = { user, demo: true };
    applyDemoSession(session);
    return session;
  }

  if (!supabase) {
    throw new Error(
      'Supabase is not configured. Enable local demo mode in .env.local.'
    );
  }

  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim(),
    password
  });

  if (error) throw error;

  if (!data.session) {
    throw new Error('Please verify your email before signing in.');
  }

  applySession(data.session);
  return data.session;
}

export async function logout() {
  if (current?.demo) {
    applyDemoSession(null);
    return;
  }

  if (supabase) {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  }

  applySession(null);
}

export function useAuth() {
  const session = useSyncExternalStore(
    subscribe,
    getSnapshot,
    () => null
  );

  const authReady = useSyncExternalStore(
    subscribe,
    getReady,
    () => false
  );

  return {
    session,
    role: session?.user?.isAdmin ? 'admin' : 'student',
    user: session?.user || null,
    isAuthenticated: !!session,
    ready: authReady,
    login,
    logout
  };
}
