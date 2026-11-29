import React, { useState } from 'react';
import { KeyRound } from 'lucide-react';
import { useProfile } from './accounts.js';
import { supabase } from './lib/supabase.js';

const since = (t) => (t ? new Date(t).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }) : 'Unavailable');

/** Settings > Account: who you are signed in as, plus the one account action that really works today (a password reset link). */
export function AccountSettings() {
  const me = useProfile(); const [busy, setBusy] = useState(false); const [msg, setMsg] = useState(''); const [err, setErr] = useState('');
  const sendReset = async () => {
    if (busy) return; setBusy(true); setMsg(''); setErr('');
    try {
      if (!supabase) throw new Error('Sign-in is not configured.');
      const { error } = await supabase.auth.resetPasswordForEmail(me.email, { redirectTo: window.location.origin + '/reset-password' });
      if (error) throw error;
      setMsg(`We sent a password reset link to ${me.email}. Check your inbox and spam folder.`);
    } catch (e) { setErr(e.message || 'Could not send the reset link. Please try again.'); } finally { setBusy(false); }
  };
  return <div className="profile-form">
    <h3>Account</h3>
    <p className="settings-sub">You are signed in with your KNOXIA account. Change your name, username and academic details in the Profile tab.</p>
    <fieldset><legend>Sign-in details</legend>
      <dl className="account-facts">
        <div><dt>Email address</dt><dd>{me.email}</dd></div>
        <div><dt>Account status</dt><dd>{me.verified ? 'Email verified' : 'Email not verified'}</dd></div>
        <div><dt>Member since</dt><dd>{since(me.createdAt)}</dd></div>
      </dl>
    </fieldset>
    <fieldset><legend>Password</legend>
      <p className="muted-sm" style={{ margin: '0 0 var(--s-3)' }}>We will email you a link to choose a new password.</p>
      <button type="button" className="btn outline" disabled={busy} onClick={sendReset}><KeyRound size={16} /><span>{busy ? 'Sending…' : 'Send password reset link'}</span></button>
      {msg && <div className="notice" role="status" style={{ marginTop: 'var(--s-3)' }}>{msg}</div>}
      {err && <div className="notice error" role="alert" style={{ marginTop: 'var(--s-3)' }}>{err}</div>}
    </fieldset>
    <p className="muted-sm">Changing your email address or deleting your account is not available in the app yet. Contact the KNOXIA administrator to request either.</p>
  </div>;
}
