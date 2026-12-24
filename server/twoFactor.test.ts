import test from 'node:test';
import assert from 'node:assert/strict';
import {
  EmailOtpStore,
  buildTotpOtpAuthUri,
  generateBase32Secret,
  generateTotpCode,
  maskEmailAddress,
  shouldRequireTwoFactor,
  signTwoFactorChallenge,
  verifyTotpCode,
  verifyTwoFactorChallenge,
} from './twoFactor.ts';

test('RFC 6238 TOTP vector and time-window skew validation', () => {
  // Standard RFC 6238 ASCII "12345678901234567890" base32 = GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ
  const rfcSecret = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';
  // T = 59s -> 6-digit SHA1 TOTP is 287082
  const codeAt59 = generateTotpCode(rfcSecret, 59 * 1000);
  assert.equal(codeAt59, '287082');

  assert.equal(verifyTotpCode(rfcSecret, '287082', 59 * 1000), true);
  // Within +1 step skew (at 75s still accepts code from 30..59s window)
  assert.equal(verifyTotpCode(rfcSecret, '287082', 75 * 1000, 1), true);
  assert.equal(verifyTotpCode(rfcSecret, '000000', 59 * 1000), false);
});

test('Base32 secret generation and otpauth URI formatting', () => {
  const secret = generateBase32Secret();
  assert.match(secret, /^[A-Z2-7]{32}$/);
  const uri = buildTotpOtpAuthUri({
    issuer: 'SteamHub',
    accountEmail: 'thandiwe@steam4kids.example',
    secret,
  });
  assert.equal(uri.startsWith('otpauth://totp/SteamHub%3Athandiwe%40steam4kids.example?secret='), true);
  assert.equal(maskEmailAddress('thandiwe@steam4kids.example'), 'th***@steam4kids.example');
});

test('EmailOtpStore verifies valid code once and locks after 5 bad guesses', () => {
  const store = new EmailOtpStore();
  const { code } = store.issue('u-super', 60_000);
  assert.match(code, /^\d{6}$/);

  assert.equal(store.verify('u-super', '123').ok, false);
  assert.equal(store.verify('u-super', code).ok, true);
  // Single use: second verification must fail
  assert.equal(store.verify('u-super', code).ok, false);

  store.issue('u-lock', 60_000);
  for (let i = 0; i < 5; i += 1) {
    assert.equal(store.verify('u-lock', '999999').ok, false);
  }
  assert.match(store.verify('u-lock', '999999').error || '', /Request/i);
});

test('Challenge token integrity rejects tampering and expired tokens', () => {
  const token = signTwoFactorChallenge({
    uid: 'u-super',
    username: 'director.steamhub',
    displayName: 'Thandiwe Nkosi',
    email: 'thandiwe@steam4kids.example',
    role: 'super_admin',
    region: 'Gauteng North',
  });
  const verified = verifyTwoFactorChallenge(token);
  assert.equal(verified?.uid, 'u-super');
  assert.equal(verifyTwoFactorChallenge(`${token}x`), null);

  const expired = signTwoFactorChallenge(
    {
      uid: 'u-super',
      username: 'director.steamhub',
      displayName: 'Thandiwe Nkosi',
      email: 'thandiwe@steam4kids.example',
      role: 'super_admin',
      region: 'Gauteng North',
    },
    -500
  );
  assert.equal(verifyTwoFactorChallenge(expired), null);
});

test('shouldRequireTwoFactor respects addon toggle, enforcement policy, and user enrollment', () => {
  assert.equal(
    shouldRequireTwoFactor({
      addonEnabled: false,
      enforcement: 'all_roles',
      role: 'super_admin',
    }),
    false
  );
  assert.equal(
    shouldRequireTwoFactor({
      addonEnabled: true,
      enforcement: 'staff_and_admin',
      role: 'teacher',
    }),
    true
  );
  assert.equal(
    shouldRequireTwoFactor({
      addonEnabled: true,
      enforcement: 'staff_and_admin',
      role: 'learner',
    }),
    false
  );
  assert.equal(
    shouldRequireTwoFactor({
      addonEnabled: true,
      enforcement: 'optional',
      role: 'learner',
      userState: { emailOtpEnabled: true },
    }),
    true
  );
});
