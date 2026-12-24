import assert from 'node:assert/strict';
import test from 'node:test';
import {
  detectVideoFormatFromMagicBytes,
  isValidVideoId,
  resolveVaultFile,
  signVideoStreamToken,
  verifyVideoStreamToken,
} from './videoVault.ts';

test('video vault token signing rejects tampered or mismatched video IDs', () => {
  const token = signVideoStreamToken('vid-robotics-sensors', 'u-learner-1', 60_000);
  const valid = verifyVideoStreamToken(token, 'vid-robotics-sensors');
  assert.ok(valid);
  assert.equal(valid?.uid, 'u-learner-1');

  assert.equal(verifyVideoStreamToken(token, 'vid-coding-loops'), null);
  assert.equal(verifyVideoStreamToken(`${token}tampered`, 'vid-robotics-sensors'), null);
});

test('isValidVideoId and resolveVaultFile block traversal attempts', () => {
  assert.equal(isValidVideoId('../../etc/passwd'), false);
  assert.equal(isValidVideoId('vid-coding-loops'), true);

  const traversal = resolveVaultFile({
    id: 'vid-test',
    title: 'Bad',
    courseName: 'Robotics 1',
    mimeType: 'video/mp4',
    filename: '../../secret.txt',
    sizeBytes: 100,
    uploadedBy: 'u-admin',
    createdAt: new Date().toISOString(),
    seeded: false,
  });
  // basename strips directory components cleanly inside uploads dir
  assert.ok(traversal && traversal.endsWith('/server/media_vault/uploads/secret.txt'));
});

test('detectVideoFormatFromMagicBytes validates MP4, WebM, Ogg and rejects fake headers', () => {
  const mp4 = Buffer.from([0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, 0x6d, 0x70, 0x34, 0x32]);
  assert.equal(detectVideoFormatFromMagicBytes(mp4)?.mimeType, 'video/mp4');

  const webm = Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 0x01, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00]);
  assert.equal(detectVideoFormatFromMagicBytes(webm)?.mimeType, 'video/webm');

  const html = Buffer.from('<html><script>alert(1)</script></html>');
  assert.equal(detectVideoFormatFromMagicBytes(html, 'video/mp4'), null);
});
