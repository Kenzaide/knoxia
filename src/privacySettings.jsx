/**
 * Settings > Privacy: the one place to control what others can see.
 * (Before, privacy lived here AND in a "Privacy and sharing" panel on the Profile page, and two of the toggles did nothing.)
 *
 *  - Who can see my learning activity: stored per account in this browser (profileStore.js).
 *  - Appear on leaderboards: stored on the profiles row (profiles.show_on_leaderboard) so the leaderboard queries
 *    can leave you out on the server. Needs migration 202611290001_leaderboard_privacy.sql.
 *  - Materials on my profile: stored per account in this browser (profileStore.js).
 */
import React, { useEffect, useState } from 'react';
import { toast, useMaterials } from './materials.jsx';
import { VISIBILITY, MAX_SHARED } from './profileCalc.js';
import { useMySocial } from './profileStore.js';
import { useAuth } from './session.js';
import { supabase } from './lib/supabase.js';

const MIGRATION_HINT = 'Apply the leaderboard_privacy SQL migration in Supabase to use this setting.';
const loadError = (e) => (/show_on_leaderboard|column/i.test(e?.message || '') ? MIGRATION_HINT : 'Could not load this setting. Please try again.');

/** Whether the signed-in person shows up on the leaderboards. Defaults to yes, like before. */
function useLeaderboardOptIn() {
  const { user } = useAuth(); const [state, setState] = useState({ loading: true, saving: false, value: true, error: '' });
  useEffect(() => {
    let live = true;
    if (!supabase || !user?.id) { setState({ loading: false, saving: false, value: true, error: 'Sign in to change this setting.' }); return undefined; }
    setState((s) => ({ ...s, loading: true, error: '' }));
    supabase.from('profiles').select('show_on_leaderboard').eq('id', user.id).maybeSingle().then(({ data, error }) => {
      if (!live) return;
      setState(error ? { loading: false, saving: false, value: true, error: loadError(error) } : { loading: false, saving: false, value: data?.show_on_leaderboard !== false, error: '' });
    });
    return () => { live = false; };
  }, [user?.id]);
  const set = async (next) => {
    if (!supabase || !user?.id || state.saving) return;
    const before = state.value; setState((s) => ({ ...s, value: next, saving: true }));
    const { error } = await supabase.from('profiles').update({ show_on_leaderboard: next }).eq('id', user.id).select('id').single();
    if (error) { setState((s) => ({ ...s, value: before, saving: false })); toast(loadError(error) === MIGRATION_HINT ? MIGRATION_HINT : 'Could not save. Please try again.'); return; }
    setState((s) => ({ ...s, saving: false })); toast(next ? 'You will appear on leaderboards' : 'You are hidden from leaderboards');
  };
  return { ...state, set };
}

export function PrivacySettings() {
  const { social, setVisibility, toggleShare } = useMySocial(); const lib = useMaterials(); const board = useLeaderboardOptIn();
  const hint = VISIBILITY.find((o) => o.key === social.visibility).hint;
  return <div className="profile-form profile-privacy privacy-form">
    <h3>Privacy &amp; visibility</h3>
    <p className="settings-sub">Everything on this page saves as soon as you change it.</p>

    <fieldset><legend>Your profile</legend>
      <p className="field-label" id="vis-label">Who can see my learning activity, achievements and shared materials</p>
      <div className="segmented" role="radiogroup" aria-labelledby="vis-label">{VISIBILITY.map((o) => <button type="button" key={o.key} role="radio" aria-checked={social.visibility === o.key} className={social.visibility === o.key ? 'selected' : ''}
        onClick={() => { setVisibility(o.key); toast(`Visible to: ${o.label.toLowerCase()}`); }}>{o.label}</button>)}</div>
      <p className="muted-sm">{hint} Your posts on the Learning Feed are always public.</p>
    </fieldset>

    <fieldset><legend>Leaderboards</legend>
      <label className="phase6-setting"><span><b>Appear on leaderboards</b><small>When this is off, you are left out of the Quiz XP and Challenge leaderboards for everyone else. You still see your own results.</small></span>
        <input type="checkbox" checked={board.value} disabled={board.loading || board.saving || !!board.error} onChange={(e) => board.set(e.target.checked)} /></label>
      {board.error && <small className="field-error" role="alert">{board.error}</small>}
    </fieldset>

    <fieldset><legend>Materials on my profile <span className="muted-sm">{social.shared.length} of {MAX_SHARED} shared</span></legend>
      {lib.items.length === 0 ? <p className="muted">You have no materials yet.</p>
        : <ul className="profile-share-list">{lib.items.map((m) => <li key={m.id}><label><input type="checkbox" checked={social.shared.includes(m.id)} onChange={() => { const out = toggleShare(m.id); if (out.error) toast(out.error); }} /> <span>{m.name}</span></label><small>{m.type}</small></li>)}</ul>}
    </fieldset>

    <p className="muted-sm">Your visibility choice and shared materials are saved on this device for now.</p>
  </div>;
}
