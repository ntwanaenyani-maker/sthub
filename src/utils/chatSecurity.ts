import type {
  CustomRoleDefinition,
  GroupProject,
  LiveClassSession,
  OnlineCourse,
  RoleKey,
  UserRecord,
} from '../types/steamhub';
import { getLinkedLearnerIds, isAdminRole } from './rbac';

export interface ChatPiiCheckResult {
  blocked: boolean;
  reasons: string[];
}

const DIRECT_EMAIL_RE = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i;
const MAILTO_RE = /\bmailto\s*:/i;
const OBFUSCATED_EMAIL_RE =
  /\b[a-z0-9._%+-]{1,40}\s*(?:\(|\[|\{)?\s*\bat\b\s*(?:\)|\]|\})?\s*[a-z0-9-]{2,40}\s*(?:\(|\[|\{)?\s*(?:\bdot\b|\.)\s*(?:\)|\]|\})?\s*(?:com|org|net|edu|za|co|io|uk|gov|ac)\b/i;
const COMMON_WEBMAIL_AT_RE =
  /\b[a-z0-9._%+-]{1,40}\s*(?:\(|\[|\{)?\s*\bat\b\s*(?:\)|\]|\})?\s*(?:gmail|yahoo|outlook|hotmail|icloud|protonmail|proton)\b/i;

const CONTACT_LINK_RE = /\b(?:tel:|wa\.me\/|t\.me\/|whatsapp\.com\/)/i;
const PHONE_CANDIDATE_RE = /(?:\+?\d[\d\s().-]{5,24}\d)/g;
const ISO_DATE_RE = /^(?:19|20)\d{2}[-/.](?:0?[1-9]|1[0-2])[-/.](?:0?[1-9]|[12]\d|3[01])$/;
const FORMATTED_CURRENCY_RE = /^\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?$/;
const SPOKEN_DIGIT_SEQUENCE_RE =
  /\b(?:(?:zero|one|two|three|four|five|six|seven|eight|nine|oh)(?:[\s,-]+|$)){7,}/i;

export function detectChatContactInfo(text: string): ChatPiiCheckResult {
  const input = (text || '').trim();
  if (!input) {
    return { blocked: false, reasons: [] };
  }

  const reasons: string[] = [];

  if (
    DIRECT_EMAIL_RE.test(input) ||
    MAILTO_RE.test(input) ||
    OBFUSCATED_EMAIL_RE.test(input) ||
    COMMON_WEBMAIL_AT_RE.test(input)
  ) {
    reasons.push('Email addresses cannot be shared in chat messages.');
  }

  let hasPhone = CONTACT_LINK_RE.test(input) || SPOKEN_DIGIT_SEQUENCE_RE.test(input);
  if (!hasPhone) {
    const matches = input.match(PHONE_CANDIDATE_RE) || [];
    for (const raw of matches) {
      const candidate = raw.trim();
      if (ISO_DATE_RE.test(candidate)) continue;
      if (FORMATTED_CURRENCY_RE.test(candidate)) continue;

      const idx = input.indexOf(candidate);
      const prefix = idx > 0 ? input.slice(Math.max(0, idx - 4), idx) : '';
      if (/(?:R|\$|€|£|ZAR)\s*$/i.test(prefix) && candidate.includes('.')) continue;

      const digitsOnly = candidate.replace(/\D/g, '');
      if (digitsOnly.length >= 7 && digitsOnly.length <= 15) {
        hasPhone = true;
        break;
      }
    }
  }

  if (hasPhone) {
    reasons.push('Phone numbers or external contact links cannot be shared in chat messages.');
  }

  return {
    blocked: reasons.length > 0,
    reasons,
  };
}

export function isTutorCustomRole(
  user: UserRecord,
  customRoles?: CustomRoleDefinition[]
): boolean {
  if (!user.customRoleId || !customRoles?.length) return false;
  const cr = customRoles.find((r) => r.id === user.customRoleId);
  if (!cr) return false;
  return /\b(?:tutor|coach|mentor|volunteer|teaching)\b/i.test(cr.name);
}

export function getEffectiveChatRoleCategory(
  user: UserRecord,
  overrideRole: RoleKey,
  customRoles?: CustomRoleDefinition[],
  activeCustomRoleId?: string | null
): 'admin' | 'educator' | 'learner' | 'parent' | 'billing' | 'driver' {
  if (isAdminRole(overrideRole) || overrideRole === 'regional_manager') {
    return 'admin';
  }
  const activeCustomRole = activeCustomRoleId
    ? customRoles?.find((r) => r.id === activeCustomRoleId)
    : user.customRoleId && user.role === overrideRole
    ? customRoles?.find((r) => r.id === user.customRoleId)
    : undefined;

  if (activeCustomRole && /\b(?:tutor|coach|mentor|volunteer|teaching)\b/i.test(activeCustomRole.name)) {
    return 'educator';
  }
  if (overrideRole === 'teacher') return 'educator';
  if (overrideRole === 'parent') return 'parent';
  if (overrideRole === 'billing_officer') return 'billing';
  if (overrideRole === 'driver') return 'driver';
  return 'learner';
}

export function getClassLinkedLearnerIdsForEducator(
  educator: UserRecord,
  groups: GroupProject[] = [],
  onlineCourses: OnlineCourse[] = [],
  liveClasses: LiveClassSession[] = []
): Set<string> {
  const ids = new Set<string>(getLinkedLearnerIds(educator));

  for (const g of groups) {
    const leadsGroup =
      g.teacherName === educator.displayName || g.memberIds.includes(educator.id);
    if (leadsGroup) {
      for (const mId of g.memberIds) {
        if (mId !== educator.id) ids.add(mId);
      }
    }
  }

  for (const c of onlineCourses) {
    if (c.instructorName === educator.displayName) {
      for (const enr of c.enrollments || []) {
        if (enr.userId !== educator.id) ids.add(enr.userId);
      }
    }
  }

  for (const lc of liveClasses) {
    if (lc.hostName === educator.displayName) {
      for (const jl of lc.joinLogs || []) {
        if (jl.userId !== educator.id) ids.add(jl.userId);
      }
    }
  }

  return ids;
}

export function isGroupAccessibleToChatUser(
  group: GroupProject,
  actorUser: UserRecord,
  actorRole: RoleKey,
  customRoles?: CustomRoleDefinition[],
  activeCustomRoleId?: string | null
): boolean {
  const category = getEffectiveChatRoleCategory(
    actorUser,
    actorRole,
    customRoles,
    activeCustomRoleId
  );

  if (category === 'admin') return true;
  if (category === 'educator') {
    const linkedIds = getLinkedLearnerIds(actorUser);
    return (
      group.teacherName === actorUser.displayName ||
      group.memberIds.includes(actorUser.id) ||
      group.memberIds.some((id) => linkedIds.includes(id))
    );
  }
  if (category === 'parent') {
    const linkedIds = getLinkedLearnerIds(actorUser);
    return group.memberIds.some((id) => linkedIds.includes(id));
  }
  if (category === 'learner') {
    return group.memberIds.includes(actorUser.id);
  }
  return false;
}

export function getAllowedChatPeers(params: {
  actorUser: UserRecord;
  actorRole: RoleKey;
  users: UserRecord[];
  groups?: GroupProject[];
  onlineCourses?: OnlineCourse[];
  liveClasses?: LiveClassSession[];
  customRoles?: CustomRoleDefinition[];
  activeCustomRoleId?: string | null;
}): UserRecord[] {
  const {
    actorUser,
    actorRole,
    users,
    groups = [],
    onlineCourses = [],
    liveClasses = [],
    customRoles = [],
    activeCustomRoleId = null,
  } = params;

  const actorCat = getEffectiveChatRoleCategory(
    actorUser,
    actorRole,
    customRoles,
    activeCustomRoleId
  );

  const educatorCache = new Map<string, Set<string>>();
  const getEducatorLearnerIds = (edu: UserRecord) => {
    let cached = educatorCache.get(edu.id);
    if (!cached) {
      cached = getClassLinkedLearnerIdsForEducator(edu, groups, onlineCourses, liveClasses);
      educatorCache.set(edu.id, cached);
    }
    return cached;
  };

  const actorEducatorLearnerIds =
    actorCat === 'educator' ? getEducatorLearnerIds(actorUser) : new Set<string>();
  const actorDirectLinkedIds = new Set(getLinkedLearnerIds(actorUser));

  return users.filter((candidate) => {
    if (candidate.id === actorUser.id) return false;
    if (candidate.status === 'disabled') return false;

    const candCat = getEffectiveChatRoleCategory(candidate, candidate.role, customRoles, null);

    // Admins & regional managers oversee operations and can coordinate across campus
    if (actorCat === 'admin') {
      return true;
    }

    // Platform support admins/regional managers remain reachable for safeguarding/support
    if (candCat === 'admin') {
      if (candidate.role === 'regional_manager') {
        return candidate.region === actorUser.region;
      }
      return true;
    }

    if (actorCat === 'educator') {
      if (candCat === 'learner') {
        return (
          actorEducatorLearnerIds.has(candidate.id) ||
          getLinkedLearnerIds(candidate).includes(actorUser.id)
        );
      }
      if (candCat === 'parent') {
        return getLinkedLearnerIds(candidate).some((lid) => actorEducatorLearnerIds.has(lid));
      }
      if (candCat === 'driver') {
        return true;
      }
      return false;
    }

    if (actorCat === 'learner') {
      if (candCat === 'educator') {
        const eduLearners = getEducatorLearnerIds(candidate);
        return eduLearners.has(actorUser.id) || actorDirectLinkedIds.has(candidate.id);
      }
      if (candCat === 'parent') {
        return getLinkedLearnerIds(candidate).includes(actorUser.id);
      }
      // Students cannot initiate 1:1 chats with unallocated students
      return false;
    }

    if (actorCat === 'parent') {
      if (candCat === 'learner') {
        return actorDirectLinkedIds.has(candidate.id);
      }
      if (candCat === 'educator') {
        const eduLearners = getEducatorLearnerIds(candidate);
        return [...actorDirectLinkedIds].some((lid) => eduLearners.has(lid));
      }
      if (candCat === 'billing' || candCat === 'driver') {
        return true;
      }
      return false;
    }

    if (actorCat === 'billing') {
      return candCat === 'parent' || (candCat as string) === 'admin' || candCat === 'educator';
    }

    if (actorCat === 'driver') {
      return candCat === 'parent' || candCat === 'educator' || candCat === 'billing' || (candCat as string) === 'admin';
    }

    return false;
  });
}

export function canSendDirectMessage(params: {
  actorUser: UserRecord;
  actorRole: RoleKey;
  recipientId: string;
  subject: string;
  body: string;
  users: UserRecord[];
  groups?: GroupProject[];
  onlineCourses?: OnlineCourse[];
  liveClasses?: LiveClassSession[];
  customRoles?: CustomRoleDefinition[];
  activeCustomRoleId?: string | null;
}): { allowed: boolean; reason?: string } {
  const allowedPeers = getAllowedChatPeers(params);
  if (!allowedPeers.some((p) => p.id === params.recipientId)) {
    return {
      allowed: false,
      reason: 'You can only send messages to people allocated to your classes or profile.',
    };
  }

  const piiCheck = detectChatContactInfo(`${params.subject}\n${params.body}`);
  if (piiCheck.blocked) {
    return {
      allowed: false,
      reason: piiCheck.reasons[0],
    };
  }

  return { allowed: true };
}
