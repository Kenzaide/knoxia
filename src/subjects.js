/**
 * Subjects a student is studying. One list and one set of rules, shared by Onboarding and Settings > Profile,
 * so both screens offer the same choices and save the same shape. Pure functions only (covered by `npm test`).
 */
export const SUBJECT_OPTIONS = ['Machine Learning', 'Automata Theory', 'Computer Architecture', 'Cybersecurity', 'Networks', 'Software Engineering'];
export const MAX_SUBJECTS = 12;
export const MAX_SUBJECT_LENGTH = 30;

/** A clean list of subject names: trimmed, no blanks, no case-insensitive duplicates, capped in count and length. */
export function cleanSubjects(list) {
  const out = []; const seen = new Set();
  for (const raw of Array.isArray(list) ? list : []) {
    if (typeof raw !== 'string') continue;
    const name = raw.replace(/\s+/g, ' ').trim().slice(0, MAX_SUBJECT_LENGTH).trim();
    const key = name.toLowerCase();
    if (!name || seen.has(key)) continue;
    seen.add(key); out.push(name);
    if (out.length >= MAX_SUBJECTS) break;
  }
  return out;
}

/** Add a subject to a list. Returns { subjects } or { subjects, error } when it cannot be added. */
export function addSubject(list, name) {
  const current = cleanSubjects(list); const [clean] = cleanSubjects([name]);
  if (!clean) return { subjects: current, error: 'Type a subject name first.' };
  if (current.some((s) => s.toLowerCase() === clean.toLowerCase())) return { subjects: current };
  if (current.length >= MAX_SUBJECTS) return { subjects: current, error: `You can pick up to ${MAX_SUBJECTS} subjects.` };
  return { subjects: [...current, clean] };
}

export const removeSubject = (list, name) => cleanSubjects(list).filter((s) => s.toLowerCase() !== String(name).toLowerCase());
