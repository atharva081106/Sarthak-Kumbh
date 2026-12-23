import { generateTotpCode, generateTotpSecret, verifyTotpCode } from './totp.util';

describe('TOTP MFA Utility (RFC 6238)', () => {
  it('generates a valid base32 secret and verifies its 6-digit code', () => {
    const secret = generateTotpSecret();
    expect(secret.length).toBeGreaterThanOrEqual(16);
    const now = 1_798_000_000_000;
    const code = generateTotpCode(secret, now);
    expect(code).toMatch(/^\d{6}$/);
    expect(verifyTotpCode(secret, code, now)).toBe(true);
    expect(verifyTotpCode(secret, '000000', now)).toBe(false);
  });
});
