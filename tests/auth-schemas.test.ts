import { describe, expect, it } from 'vitest';
import { signInSchema, signUpSchema } from '../src/lib/auth/schemas';

describe('authentication input schemas', () => {
  it('rejects invalid email and empty passwords', () => {
    expect(signInSchema.safeParse({ email: 'nope', password: '' }).success).toBe(false);
  });

  it('requires a sensible account name and password length', () => {
    expect(signUpSchema.safeParse({ name: ' ', email: 'reader@example.com', password: 'short' }).success).toBe(false);
    expect(signUpSchema.safeParse({ name: 'Reader', email: 'reader@example.com', password: 'long-enough-password' }).success).toBe(true);
  });
});
