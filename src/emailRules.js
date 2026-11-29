/**
 * Sign-up email rule. Any address that looks like an email is accepted, including school and work addresses.
 * Whether the address really belongs to the person is proved by the verification code Supabase emails to it,
 * not by the domain. (Sign-up used to accept @gmail.com only, which locked out school emails.)
 */
export const EMAIL_RE = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/;
export const EMAIL_HELP = 'Enter a valid email address.';

export const normalizeEmail = (value) => String(value || '').trim().toLowerCase();
export const isValidEmail = (value) => { const e = normalizeEmail(value); return e.length <= 254 && EMAIL_RE.test(e); };
