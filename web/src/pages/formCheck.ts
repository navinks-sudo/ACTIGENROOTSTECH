// Checks a sign-in form before it is sent, so an empty or mistyped address is named on the Email field, not under Password.

export interface FieldProblem {
  /** the field's key, as the server names it */
  field: 'email' | 'password';
  text: string;
}

/** Most mistakes in an address: no @, nothing before or after it, no dot in the part after it, or a space. */
export const looksLikeEmail = (s: string): boolean => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.trim());

/** The first thing to fix in a sign-in form, or null when it can be sent. */
export function signInProblem(email: string, password: string): FieldProblem | null {
  if (!email.trim()) return { field: 'email', text: 'Enter your email address.' };
  if (!looksLikeEmail(email)) return { field: 'email', text: 'Enter an email address like name@example.com.' };
  if (!password) return { field: 'password', text: 'Enter your password.' };
  return null;
}
