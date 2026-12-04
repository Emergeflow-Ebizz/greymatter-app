// The API's password rule (register, change and reset): 8 to 128 characters with at least
// one letter and one number. The server checks it too and answers 422 otherwise.
export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 128;
export const PASSWORD_RULE = '8 to 128 characters, with at least one letter and one number.';

// What is wrong with `password`, in words, or '' when it meets the rule.
export function passwordProblem(password) {
  const value = password || '';
  if (value.length < PASSWORD_MIN) return `Use a password of at least ${PASSWORD_MIN} characters.`;
  if (value.length > PASSWORD_MAX) return `Use a password of at most ${PASSWORD_MAX} characters.`;
  if (!/\p{L}/u.test(value)) return 'Add at least one letter to your password.';
  if (!/\p{N}/u.test(value)) return 'Add at least one number to your password.';
  return '';
}
