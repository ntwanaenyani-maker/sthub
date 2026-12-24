import test from 'node:test';
import assert from 'node:assert/strict';
import { validateOutboundWebhookUrl } from './integrationsStore.ts';

test('validateOutboundWebhookUrl permits public HTTPS endpoints and rejects SSRF targets', () => {
  assert.equal(validateOutboundWebhookUrl('https://hooks.slack.com/services/T0/B0/abc').ok, true);
  assert.equal(validateOutboundWebhookUrl('http://hooks.example.org/webhook').ok, false);
  assert.equal(validateOutboundWebhookUrl('https://127.0.0.1/hook').ok, false);
  assert.equal(validateOutboundWebhookUrl('https://localhost:3000/api').ok, false);
  assert.equal(validateOutboundWebhookUrl('https://169.254.169.254/latest/meta-data').ok, false);
  assert.equal(validateOutboundWebhookUrl('https://10.0.0.15/internal').ok, false);
  assert.equal(validateOutboundWebhookUrl('https://192.168.1.50/hook').ok, false);
  assert.equal(validateOutboundWebhookUrl('https://user:pass@example.org/hook').ok, false);
});
