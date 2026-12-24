import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import {
  HOME_IMAGE_MAX_BYTES,
  detectImageFormatFromMagicBytes,
  isSafeHomeImageFilename,
  isValidHomeImageSlot,
  resolveHomeImageFile,
  saveUploadedHomeImage,
} from './homeImageStore.ts';
import { sanitizePlatformSettings } from './siteStore.ts';

test('detectImageFormatFromMagicBytes accepts PNG, JPEG, WebP and rejects SVG/HTML/empty', () => {
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);
  const jpg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01]);
  const webp = Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WEBP'), Buffer.alloc(4)]);
  const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
  const html = Buffer.from('<html><body>not an image</body></html>');

  assert.deepEqual(detectImageFormatFromMagicBytes(png), { mimeType: 'image/png', ext: 'png' });
  assert.deepEqual(detectImageFormatFromMagicBytes(jpg), { mimeType: 'image/jpeg', ext: 'jpg' });
  assert.deepEqual(detectImageFormatFromMagicBytes(webp), { mimeType: 'image/webp', ext: 'webp' });
  assert.equal(detectImageFormatFromMagicBytes(svg), null);
  assert.equal(detectImageFormatFromMagicBytes(html), null);
  assert.equal(detectImageFormatFromMagicBytes(Buffer.alloc(4)), null);
});

test('isSafeHomeImageFilename and resolveHomeImageFile block path traversal and non-raster extensions', () => {
  assert.equal(isValidHomeImageSlot('hero'), true);
  assert.equal(isValidHomeImageSlot('editorial'), true);
  assert.equal(isValidHomeImageSlot('midnight'), true);
  assert.equal(isValidHomeImageSlot('login_showcase'), true);
  assert.equal(isValidHomeImageSlot('../etc'), false);

  assert.equal(isSafeHomeImageFilename('hero_1234_abcdef01.png'), true);
  assert.equal(isSafeHomeImageFilename('../secret.png'), false);
  assert.equal(isSafeHomeImageFilename('hero_1234.svg'), false);
  assert.equal(isSafeHomeImageFilename('hero/1234.jpg'), false);
  assert.equal(resolveHomeImageFile('../../package.json'), null);
  assert.equal(resolveHomeImageFile('hero.svg'), null);

  const ok = resolveHomeImageFile('hero_170000_abcd1234.webp');
  assert.ok(ok);
  assert.equal(ok.mimeType, 'image/webp');
});

test('saveUploadedHomeImage persists valid image, cleans up previous slot image, and rejects oversized buffer', () => {
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52]);
  const first = saveUploadedHomeImage({ slot: 'hero', buffer: png });
  assert.ok(first.imageUrl.startsWith('/api/media/home/hero_'));
  const firstFile = resolveHomeImageFile(first.filename);
  assert.ok(firstFile && fs.existsSync(firstFile.filePath));

  const second = saveUploadedHomeImage({ slot: 'hero', buffer: png, previousUrl: first.imageUrl });
  const secondFile = resolveHomeImageFile(second.filename);
  assert.ok(secondFile && fs.existsSync(secondFile.filePath));
  assert.equal(fs.existsSync(firstFile.filePath), false);

  // Clean up test artifact
  fs.unlinkSync(secondFile.filePath);

  assert.throws(
    () => saveUploadedHomeImage({ slot: 'hero', buffer: Buffer.alloc(HOME_IMAGE_MAX_BYTES + 1) }),
    /5 MB/
  );
});

test('sanitizePlatformSettings accepts safe uploaded URLs and blocks javascript/svg data URLs', () => {
  const sanitized = sanitizePlatformSettings({
    homePage: {
      theme: 'editorial',
      eyebrow: 'Test',
      headline: 'Headline',
      subheadline: 'Sub',
      primaryCtaLabel: 'Go',
      primaryCtaTarget: 'hub',
      secondaryCtaLabel: 'See',
      secondaryCtaTarget: 'content',
      heroImageUrl: '/api/media/home/hero_1234_abcd1234.png',
      editorialThemeImageUrl: 'javascript:alert(1)',
      midnightThemeImageUrl: 'data:image/svg+xml;base64,PHN2Zz4=',
      stats: [],
      sections: [],
      footerNote: 'Footer',
      updatedAt: new Date().toISOString(),
    },
  });

  assert.equal(sanitized.homePage.heroImageUrl, '/api/media/home/hero_1234_abcd1234.png');
  assert.equal(sanitized.homePage.editorialThemeImageUrl, undefined);
  assert.equal(sanitized.homePage.midnightThemeImageUrl, undefined);
});

test('brand_logo upload slot validation and sanitizePlatformSettings customRoles hardening', () => {
  assert.equal(isValidHomeImageSlot('brand_logo'), true);
  assert.equal(isSafeHomeImageFilename('brand_logo_170000_abcd1234.png'), true);

  const sanitized = sanitizePlatformSettings({
    brandLogoUrl: '/api/media/home/brand_logo_170000_abcd1234.png',
    customRoles: [
      {
        id: 'role-driver',
        name: 'Bus Driver',
        description: 'Operates school transport',
        baseRole: 'teacher',
        allowedSections: ['home', 'transport_tracker', 'settings', 'audit', 'profile'],
        permissions: ['*', 'notifications:send'],
        canViewVideos: false,
        canUseAssistant: true,
        canSaveOffline: true,
        canEditProfile: true,
        requireTwoFactor: true,
        auditTagged: true,
        recommendationsApplied: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    ],
  });

  assert.equal(sanitized.brandLogoUrl, '/api/media/home/brand_logo_170000_abcd1234.png');
  assert.equal(sanitized.customRoles?.length, 1);
  const role = sanitized.customRoles![0];
  assert.equal(role.permissions.includes('*'), false);
  assert.equal(role.permissions.includes('notifications:send'), true);
  assert.equal(role.allowedSections.includes('settings'), false);
  assert.equal(role.allowedSections.includes('audit'), false);
  assert.equal(role.allowedSections.includes('transport_tracker'), true);
});

