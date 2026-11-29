import React, { useState } from 'react';
import { Plus } from 'lucide-react';
import { SUBJECT_OPTIONS, MAX_SUBJECTS, MAX_SUBJECT_LENGTH, cleanSubjects, addSubject, removeSubject } from './subjects.js';

/**
 * Pick the subjects you study: the preset chips plus any you add yourself.
 * Used by Onboarding and Settings > Profile so both ask the same question the same way.
 * `value` is a list of names; `onChange` receives the new list.
 */
export function SubjectPicker({ value, onChange, label = 'Subjects you\u2019re studying' }) {
  const selected = cleanSubjects(value); const [draft, setDraft] = useState(''); const [note, setNote] = useState('');
  const isOn = (name) => selected.some((s) => s.toLowerCase() === name.toLowerCase());
  const custom = selected.filter((s) => !SUBJECT_OPTIONS.some((o) => o.toLowerCase() === s.toLowerCase()));
  const toggle = (name) => {
    if (isOn(name)) { setNote(''); return onChange(removeSubject(selected, name)); }
    const r = addSubject(selected, name); setNote(r.error || ''); if (!r.error) onChange(r.subjects);
  };
  const addDraft = () => { const r = addSubject(selected, draft); setNote(r.error || ''); if (!r.error) { onChange(r.subjects); setDraft(''); } };
  return <div className="subject-picker">
    <span className="field-label" id="subjects-label">{label} <em>(optional)</em></span>
    <div className="subject-chips" role="group" aria-labelledby="subjects-label">
      {[...SUBJECT_OPTIONS, ...custom].map((name) => <label key={name} className={isOn(name) ? 'on' : ''}><input type="checkbox" checked={isOn(name)} onChange={() => toggle(name)} />{name}</label>)}
    </div>
    <div className="subject-add">
      <input className="field" aria-label="Add another subject" placeholder="Add another subject" maxLength={MAX_SUBJECT_LENGTH} value={draft}
        onChange={(e) => { setDraft(e.target.value); setNote(''); }}
        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addDraft(); } }} />
      <button type="button" className="btn outline" disabled={!draft.trim()} onClick={addDraft}><Plus size={16} /><span>Add</span></button>
    </div>
    <small className={note ? 'field-error' : 'field-hint'} role={note ? 'alert' : undefined}>{note || `${selected.length} of ${MAX_SUBJECTS} selected`}</small>
  </div>;
}
