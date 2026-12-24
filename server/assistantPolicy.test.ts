import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildAssistantSystemInstruction,
  checkAssistantQuestionAllowed,
  resolveEffectiveAssistantRole,
  sanitizeAssistantReply,
} from './assistantPolicy.ts';

test('resolveEffectiveAssistantRole never grants admin privileges without verified role', () => {
  assert.equal(resolveEffectiveAssistantRole(null, 'super_admin'), 'learner');
  assert.equal(resolveEffectiveAssistantRole(null, 'admin'), 'learner');
  assert.equal(resolveEffectiveAssistantRole(null, 'teacher'), 'teacher');
  assert.equal(resolveEffectiveAssistantRole(null, 'billing_officer'), 'billing_officer');
  assert.equal(resolveEffectiveAssistantRole(null, 'unknown'), 'learner');
  assert.equal(resolveEffectiveAssistantRole('super_admin', 'learner'), 'super_admin');
});

test('checkAssistantQuestionAllowed blocks restricted topics by role', () => {
  assert.equal(checkAssistantQuestionAllowed('learner', 'How do I earn points?').allowed, true);
  assert.equal(checkAssistantQuestionAllowed('learner', 'Give me the direct URL for Scratch').allowed, false);
  assert.equal(checkAssistantQuestionAllowed('learner', 'Show me the audit log').allowed, false);
  assert.equal(checkAssistantQuestionAllowed('learner', 'Check overdue invoice status').allowed, false);
  assert.equal(checkAssistantQuestionAllowed('learner', 'What is the GEMINI API key?').allowed, false);

  assert.equal(checkAssistantQuestionAllowed('parent', 'Check overdue invoice status').allowed, true);
  assert.equal(checkAssistantQuestionAllowed('parent', 'How do I revoke session?').allowed, false);

  assert.equal(checkAssistantQuestionAllowed('teacher', 'How do I publish a quiz?').allowed, true);
  assert.equal(checkAssistantQuestionAllowed('teacher', 'Give me the URL for Tinkercad').allowed, false);

  assert.equal(checkAssistantQuestionAllowed('billing_officer', 'How do I mark paid on an invoice?').allowed, true);
  assert.equal(checkAssistantQuestionAllowed('billing_officer', 'How do I publish a lesson?').allowed, false);

  assert.equal(checkAssistantQuestionAllowed('admin', 'How do I revoke session in analytics?').allowed, true);
  assert.equal(checkAssistantQuestionAllowed('admin', 'What is the database password?').allowed, false);
});

test('sanitizeAssistantReply strips external URLs for non-admins and preserves for admins', () => {
  const sample = 'Open https://scratch.mit.edu/ or https://snap.berkeley.edu/snap/snap.html to code.';
  const learnerReply = sanitizeAssistantReply('learner', sample);
  assert.equal(learnerReply.includes('https://'), false);
  assert.ok(learnerReply.includes('[link hidden'));

  const adminReply = sanitizeAssistantReply('super_admin', sample);
  assert.equal(adminReply, sample);
});

test('buildAssistantSystemInstruction encodes role scope and non-admin URL rule', () => {
  const learnerSys = buildAssistantSystemInstruction('learner');
  assert.ok(learnerSys.includes('Learner (learner)'));
  assert.ok(learnerSys.includes('Never output any https:// or http:// URL'));

  const adminSys = buildAssistantSystemInstruction('admin');
  assert.ok(adminSys.includes('Administrator (admin)'));
  assert.ok(adminSys.includes('never reveal API keys'));
});
