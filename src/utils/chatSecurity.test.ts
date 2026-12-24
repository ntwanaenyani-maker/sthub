import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canSendDirectMessage,
  detectChatContactInfo,
  getAllowedChatPeers,
  isGroupAccessibleToChatUser,
} from './chatSecurity';
import { createSeedData } from '../data/seedData';
import type { CustomRoleDefinition, UserRecord } from '../types/steamhub';

test('detectChatContactInfo blocks direct and obfuscated emails', () => {
  assert.equal(detectChatContactInfo('Reach me at student@gmail.com please').blocked, true);
  assert.equal(detectChatContactInfo('Email john.doe@school.co.za after class').blocked, true);
  assert.equal(detectChatContactInfo('Message me: john (at) gmail dot com').blocked, true);
  assert.equal(detectChatContactInfo('mailto:teacher@example.org').blocked, true);
  assert.equal(detectChatContactInfo('Great work on the robotics lab today!').blocked, false);
});

test('detectChatContactInfo blocks phone numbers and messaging links without blocking normal dates or currency', () => {
  assert.equal(detectChatContactInfo('Call me on 082 555 0192').blocked, true);
  assert.equal(detectChatContactInfo('WhatsApp +27-82-555-0148 tonight').blocked, true);
  assert.equal(detectChatContactInfo('My cell is 0821234567').blocked, true);
  assert.equal(detectChatContactInfo('Text wa.me/27825550148').blocked, true);
  assert.equal(
    detectChatContactInfo('zero eight two five five five zero one nine two').blocked,
    true
  );

  // Normal classroom numbers/dates/fees should be permitted
  assert.equal(detectChatContactInfo('Next showcase is on 2027-01-20 at 15:00').blocked, false);
  assert.equal(detectChatContactInfo('Course material fee is R 1,250.00').blocked, false);
  assert.equal(detectChatContactInfo('Score: 95/100 in Coding Foundations').blocked, false);
});

test('students and teachers can only communicate with allocated people', () => {
  const seed = createSeedData();
  const teacherSipho = seed.users.find((u) => u.id === 'u-teacher-1')!;
  const teacherNomsa = seed.users.find((u) => u.id === 'u-teacher-2')!;
  const learnerAva = seed.users.find((u) => u.id === 'u-learner-1')!; // Linked to Sipho only
  const learnerMia = seed.users.find((u) => u.id === 'u-learner-3')!; // Linked to Nomsa only

  const siphoPeers = getAllowedChatPeers({
    actorUser: teacherSipho,
    actorRole: 'teacher',
    users: seed.users,
    groups: seed.groups,
    onlineCourses: seed.onlineCourses,
    liveClasses: seed.liveClasses,
  }).map((u) => u.id);

  assert.equal(siphoPeers.includes(learnerAva.id), true);
  assert.equal(siphoPeers.includes(learnerMia.id), false);
  assert.equal(siphoPeers.includes(teacherNomsa.id), false);

  const avaPeers = getAllowedChatPeers({
    actorUser: learnerAva,
    actorRole: 'learner',
    users: seed.users,
    groups: [seed.groups[0]],
    onlineCourses: [seed.onlineCourses[0]],
    liveClasses: [seed.liveClasses[0]],
  }).map((u) => u.id);

  assert.equal(avaPeers.includes(teacherSipho.id), true);
  assert.equal(avaPeers.includes(teacherNomsa.id), false);
  assert.equal(avaPeers.includes(learnerMia.id), false);
});

test('tutors with custom roles can only chat with allocated learners or class learners', () => {
  const seed = createSeedData();
  const tutorRole: CustomRoleDefinition = {
    id: 'cr-math-tutor',
    name: 'Peer Math Tutor',
    description: 'Supports allocated math learners',
    baseRole: 'teacher',
    allowedSections: ['home', 'overview', 'courses', 'messages', 'groups', 'profile'],
    canViewVideos: true,
    canUseAssistant: true,
    canSaveOffline: false,
    canEditProfile: true,
    permissions: [],
    recommendationsApplied: [],
    createdAt: '2026-12-01T00:00:00Z',
    updatedAt: '2026-12-01T00:00:00Z',
  };
  const tutorUser: UserRecord = {
    id: 'u-tutor-1',
    username: 'tutor.kagiso',
    displayName: 'Kagiso Tutor',
    email: 'tutor@steam4kids.example',
    role: 'teacher',
    customRoleId: tutorRole.id,
    status: 'active',
    region: 'Gauteng North',
    avatarEmoji: '🎓',
    points: 0,
    streakDays: 3,
    courseIds: ['Robotics 1'],
    appIds: ['scratch'],
    linkedLearnerIds: ['u-learner-2'],
    lastActiveAt: new Date().toISOString(),
    createdAt: new Date().toISOString(),
  };

  // Also add an online course taught by Kagiso Tutor with Ava enrolled
  const courseWithAva = {
    ...seed.onlineCourses[0],
    id: 'crs-tutor-robotics',
    instructorName: 'Kagiso Tutor',
    enrollments: [
      {
        userId: 'u-learner-1',
        userName: 'Ava Mokoena',
        branchId: 'br-gn',
        enrolledAt: new Date().toISOString(),
        paidAmountZar: 0,
        completedLessonIds: [],
      },
    ],
  };

  const peers = getAllowedChatPeers({
    actorUser: tutorUser,
    actorRole: 'teacher',
    users: [...seed.users, tutorUser],
    groups: seed.groups,
    onlineCourses: [courseWithAva],
    liveClasses: [],
    customRoles: [tutorRole],
  }).map((u) => u.id);

  assert.equal(peers.includes('u-learner-2'), true); // Direct linked learner
  assert.equal(peers.includes('u-learner-1'), true); // Enrolled in tutor's course
  assert.equal(peers.includes('u-learner-3'), false); // Unallocated learner cannot be messaged

  const blockedCheck = canSendDirectMessage({
    actorUser: tutorUser,
    actorRole: 'teacher',
    recipientId: 'u-learner-2',
    subject: 'Homework help',
    body: 'Call 082 555 0199 after school',
    users: [...seed.users, tutorUser],
    customRoles: [tutorRole],
  });
  assert.equal(blockedCheck.allowed, false);
});

test('groups are strictly scoped to participating learners and allocated teachers', () => {
  const seed = createSeedData();
  const group = seed.groups[0]; // memberIds includes u-learner-1, u-learner-2; teacher Sipho Dlamini
  const learnerMia = seed.users.find((u) => u.id === 'u-learner-3')!;
  const learnerAva = seed.users.find((u) => u.id === 'u-learner-1')!;
  const teacherNomsa = seed.users.find((u) => u.id === 'u-teacher-2')!;

  assert.equal(isGroupAccessibleToChatUser(group, learnerAva, 'learner'), true);
  assert.equal(isGroupAccessibleToChatUser(group, learnerMia, 'learner'), false);
  assert.equal(isGroupAccessibleToChatUser(group, teacherNomsa, 'teacher'), false);
});
