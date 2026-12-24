import assert from 'node:assert/strict';
import test from 'node:test';
import {
  escapeHtml,
  getHubApp,
  isSafeHttpsUrl,
  listHubApps,
  registerHubApp,
  removeHubApp,
  renderRestrictedNoticeHtml,
} from './hubRegistry.ts';

test('isSafeHttpsUrl accepts public HTTPS URLs and blocks HTTP/private/localhost', () => {
  assert.equal(isSafeHttpsUrl('https://makecode.microbit.org/'), true);
  assert.equal(isSafeHttpsUrl('https://phet.colorado.edu/sims/html/test'), true);
  assert.equal(isSafeHttpsUrl('http://makecode.microbit.org/'), false);
  assert.equal(isSafeHttpsUrl('https://localhost:3000/secret'), false);
  assert.equal(isSafeHttpsUrl('https://127.0.0.1/admin'), false);
  assert.equal(isSafeHttpsUrl('https://10.0.0.1/internal'), false);
  assert.equal(isSafeHttpsUrl('https://192.168.1.5/router'), false);
  assert.equal(isSafeHttpsUrl('https://user:pass@example.com/'), false);
  assert.equal(isSafeHttpsUrl('javascript:alert(1)'), false);
});

test('listHubApps hides url field when includeUrls is false and reveals only when true', () => {
  const hidden = listHubApps(false);
  assert.ok(hidden.length >= 14);
  for (const app of hidden) {
    assert.equal('url' in app, false);
    assert.equal('embedUrl' in app, false);
    assert.equal(app.url, undefined);
  }
  const visible = listHubApps(true);
  const makecode = visible.find((a) => a.id === 'makecode');
  assert.equal(makecode?.url, 'https://makecode.microbit.org/');
  const tinkercad = getHubApp('tinkercad');
  assert.equal(tinkercad?.url, 'https://www.tinkercad.com/joinclass/BUHAXP8AA');
  assert.equal(tinkercad?.embedUrl, undefined);
});

test('registerHubApp and removeHubApp manage allowlisted apps safely', () => {
  assert.throws(() =>
    registerHubApp({ id: 'bad', name: 'Bad', url: 'http://example.com', framePolicy: 'direct' })
  );
  const added = registerHubApp({
    id: 'geogebra-test',
    name: 'GeoGebra Test',
    url: 'https://www.geogebra.org/',
    framePolicy: 'direct',
  });
  assert.equal(getHubApp(added.id)?.name, 'GeoGebra Test');
  assert.equal(removeHubApp(added.id), true);
  assert.equal(getHubApp(added.id), undefined);
});

test('renderRestrictedNoticeHtml escapes app name and never includes raw URLs', () => {
  const html = renderRestrictedNoticeHtml('Scratch <script>alert(1)</script>', 'dark');
  assert.ok(html.includes(escapeHtml('Scratch <script>alert(1)</script>')));
  assert.equal(html.includes('scratch.mit.edu'), false);
  assert.equal(html.includes('https://'), false);
});
