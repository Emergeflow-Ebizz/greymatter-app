import { PASSWORD_RULE, passwordProblem } from './password';

test('accepts 8 to 128 characters with a letter and a number', () => {
  expect(passwordProblem('abcdefg1')).toBe('');
  expect(passwordProblem('1234567a')).toBe('');
  expect(passwordProblem(`a1${'x'.repeat(126)}`)).toBe('');
});

test('rejects short, long, letterless and numberless passwords', () => {
  expect(passwordProblem('')).toMatch(/at least 8/);
  expect(passwordProblem('abc123')).toMatch(/at least 8/);
  expect(passwordProblem(`a1${'x'.repeat(127)}`)).toMatch(/at most 128/);
  expect(passwordProblem('12345678')).toMatch(/letter/);
  expect(passwordProblem('abcdefgh')).toMatch(/number/);
  expect(passwordProblem(undefined)).toMatch(/at least 8/);
});

test('the rule reads the same as the server rule', () => {
  expect(PASSWORD_RULE).toBe('8 to 128 characters, with at least one letter and one number.');
});
