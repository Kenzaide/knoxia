import React, { useEffect, useRef, useState } from 'react';
import { NavLink } from 'react-router-dom';
import { Camera, Trash2, AlertCircle, Info } from 'lucide-react';
import { useProfile, saveAuthenticatedProfile, saveAuthenticatedAvatar, profileError, YEARS, BIO_MAX } from './accounts.js';
import { fileToAvatar, AVATAR_ACCEPT } from './avatar.js';
import { toast } from './materials.jsx';
import { Select } from './ui.jsx';
import { SubjectPicker } from './subjectPicker.jsx';

/** The signed-in person's picture, or their initials when they have not uploaded one. Pass `profile` to show someone else. */
export function UserAvatar({ size = 'md', online = false, profile }) {
  const mine = useProfile(); const p = profile || mine;
  return <div className={`avatar ${size}`}>{p.avatar ? <img src={p.avatar} alt="" /> : p.initials}{online && <i />}</div>;
}

const memberSince = (t) => (t ? new Date(t).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }) : '');
const Field = ({ label, optional, hint, children }) => <label className="afield"><span className="field-label">{label}{optional && <em> (optional)</em>}</span>{children}{hint && <small className="field-hint">{hint}</small>}</label>;
const TEXT_FIELDS = ['first', 'middle', 'last', 'suffix', 'username', 'bio', 'sid', 'school', 'college', 'course', 'year', 'section', 'avatar'];
const FIELDS = [...TEXT_FIELDS, 'subjects'];
/** Every editable profile field, filled from a profile. Anything that saves a profile should start from this so it never wipes the fields it did not touch. */
export const profileFields = (p) => ({ ...Object.fromEntries(TEXT_FIELDS.map((k) => [k, p[k] || ''])), subjects: Array.isArray(p.subjects) ? p.subjects : [] });
const sameValue = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** Edit your own profile: photo, name, username, bio and academic details. Used in Settings > Profile. */
export function ProfileEditor() {
  const p = useProfile();
  // Remount when the saved profile changes (after saving, or an edit from another tab) so the form always starts from what is stored.
  return <ProfileForm key={p.id || 'new'} p={p} />;
}

function ProfileForm({ p }) {
  const base = profileFields(p); const [f, setF] = useState(base); const [err, setErr] = useState(''); const [photoErr, setPhotoErr] = useState(''); const [busy, setBusy] = useState(false); const file = useRef(null);
  useEffect(()=>{setF(v=>({...v,avatar:p.avatar||''}));},[p.avatar]);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const dirty = FIELDS.some((k) => !sameValue(f[k], base[k]));
  const preview = { ...p, avatar: f.avatar, initials: ((f.first[0] || '') + (f.last[0] || f.first[1] || '')).toUpperCase() || p.initials };

  const choose = async (e) => {
    const x = e.target.files && e.target.files[0]; e.target.value = ''; if (!x) return;
    setPhotoErr(''); setBusy(true);
    try { const url = await fileToAvatar(x); setF((v) => ({ ...v, avatar: url })); const result = await saveAuthenticatedAvatar(url); if(result.error) throw new Error(result.error); toast('Profile photo updated'); } catch (ex) { setF(v=>({...v,avatar:p.avatar||''})); setPhotoErr(ex.message || 'That picture could not be used.'); }
    setBusy(false);
  };
  const submit = async (e) => {
    e.preventDefault(); if (!dirty) return;
    const msg = profileError(f, p.id); if (msg) return setErr(msg);
    setBusy(true); let r; try { r = await saveAuthenticatedProfile(f); } catch (e) { r = {error:e.message}; } finally { setBusy(false); } if (r.error) return setErr(r.error);
    setErr(''); toast('Profile updated');
  };

  return <form className="profile-form" onSubmit={submit}>
    <h3>Profile information</h3>
    <p className="settings-sub">This is how you appear across KNOXIA. Changes show up everywhere as soon as you save.</p>
    <div className="profile-edit">
      <UserAvatar size="xl" profile={preview} />
      <div><b>Profile photo</b><small>PNG, JPEG or WebP, up to 5 MB. It is cropped to a square and saved automatically.</small>{photoErr && <small className="field-error" role="alert">{photoErr}</small>}</div>
      <div className="profile-edit-actions">
        <input ref={file} type="file" accept={AVATAR_ACCEPT} hidden onChange={choose} />
        <button type="button" className="btn outline" disabled={busy} onClick={() => file.current && file.current.click()}><Camera size={16} /><span>{f.avatar ? 'Change' : 'Upload'}</span></button>
        {f.avatar && <button type="button" className="btn outline" disabled={busy} onClick={async () => {setBusy(true);setPhotoErr('');try{const r=await saveAuthenticatedAvatar('');if(r.error)throw new Error(r.error);setF(v=>({...v,avatar:''}));toast('Profile photo removed');}catch(e){setPhotoErr(e.message)}finally{setBusy(false)}}}><Trash2 size={16} /><span>Remove</span></button>}
      </div>
    </div>

    <fieldset><legend>Personal information</legend>
      <div className="form-grid name-row">
        <Field label="First name"><input className="field" required autoComplete="given-name" value={f.first} onChange={set('first')} /></Field>
        <Field label="Middle name" optional><input className="field" autoComplete="additional-name" value={f.middle} onChange={set('middle')} /></Field>
        <Field label="Last name"><input className="field" required autoComplete="family-name" value={f.last} onChange={set('last')} /></Field>
        <Field label="Suffix" optional><input className="field" value={f.suffix} onChange={set('suffix')} /></Field>
      </div>
      <Field label="Bio" optional hint={`${f.bio.length}/${BIO_MAX}`}><textarea className="field" rows={3} maxLength={BIO_MAX} placeholder="Tell others a little about how you like to study." value={f.bio} onChange={set('bio')} /></Field>
    </fieldset>

    <fieldset><legend>Academic details</legend>
      <div className="form-grid">
        <Field label="University / School"><input className="field wide-field" autoComplete="organization" value={f.school} onChange={set('school')} /></Field>
        <Field label="Student ID number"><input className="field" value={f.sid} onChange={set('sid')} /></Field>
        <Field label="College / Department"><input className="field" value={f.college} onChange={set('college')} /></Field>
        <Field label="Course / Program"><input className="field" value={f.course} onChange={set('course')} /></Field>
        <Field label="Year level"><Select value={f.year} onChange={set('year')}><option value="">Not set</option>{YEARS.map((y) => <option key={y}>{y}</option>)}</Select></Field>
        <Field label="Section" optional><input className="field" value={f.section} onChange={set('section')} /></Field>
      </div>
      <SubjectPicker value={f.subjects} onChange={(subjects) => setF((x) => ({ ...x, subjects }))} />
    </fieldset>

    <fieldset><legend>Account information</legend>
      <div className="form-grid">
        <Field label="Username" hint="Your public handle. Others find you as @username."><input className="field" required autoComplete="username" value={f.username} onChange={set('username')} /></Field>
        <Field label="Email address" hint="Your sign-in email. Changing it will need email verification."><input className="field" type="email" value={p.email} readOnly disabled /></Field>
      </div>
      <dl className="account-facts">
        <div><dt>Member since</dt><dd>{memberSince(p.createdAt) || 'Unavailable'}</dd></div>
        <div><dt>Account status</dt><dd>{p.verified ? 'Email verified' : 'Email not verified'}</dd></div>
      </dl>
    </fieldset>

    {err && <div className="notice error" role="alert"><AlertCircle size={16} />{err}</div>}
    <div className="form-actions">
      <button type="submit" className="btn primary" disabled={!dirty || busy}><span>Save changes</span></button>
      <button type="button" className="btn outline" disabled={!dirty} onClick={() => { setF(base); setErr(''); setPhotoErr(''); }}><span>Discard</span></button>
    </div>
  </form>;
}

/** Top card of a profile page. `mine` shows an Edit button; otherwise `action` (e.g. Add friend). */
export const isProfileIncomplete = (p) => !p.school || !p.course || !p.year;

export function ProfileHeader({ p, mine, action }) {
  const incomplete = mine && isProfileIncomplete(p);
  return <div className="panel profile-cover">
    <div className="profile-avatar"><UserAvatar size="xl" profile={p} /></div>
    <div className="profile-info"><h1>{p.displayName}</h1><p>@{p.username}{p.academic ? ` · ${p.academic}` : ''}</p>{p.bio && <span>{p.bio}</span>}</div>
    {mine ? <NavLink to="/settings?tab=profile" className={`btn ${incomplete ? 'primary' : 'outline'}`}>{incomplete ? 'Complete profile' : 'Edit profile'}</NavLink> : action}
  </div>;
}

/** Academic and account details. Private details (student ID, email) only show on your own profile. */
export function ProfileDetails({ p, mine }) {
  const rows = [['University / School', p.school], ['College / Department', p.college], ['Course / Program', p.course], ['Year level', p.year], ['Section', p.section], ['Subjects', Array.isArray(p.subjects) ? p.subjects.join(', ') : ''],
    ...(mine ? [['Student ID', p.sid], ['Email', p.email]] : []), ['Member since', memberSince(p.createdAt)]].filter(([, v]) => v);
  const incomplete = mine && isProfileIncomplete(p);
  return <div className="panel profile-details">
    <h3>About</h3>
    {incomplete && <div className="notice" role="note"><Info size={16} /><span>Add your academic details so classmates can find you.</span></div>}
    {rows.length ? <dl>{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl> : <p className="muted">No details shared yet.</p>}
  </div>;
}
