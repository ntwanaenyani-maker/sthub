import fs from 'node:fs';
import path from 'node:path';
import type {
  AddonConfig,
  BranchRecord,
  HomePageTheme,
  RegionName,
  SchoolCustomHomePage,
  SchoolOrganization,
  SystemPricingConfig,
} from '../src/types/steamhub.ts';
import { isSafeHttpsUrl } from './hubRegistry.ts';

const SCHOOLS_STORE_PATH = path.resolve(process.cwd(), 'server', 'schools.json');
const DEFAULT_HERO_EDITORIAL = '/src/assets/images/home_theme_editorial_1798067367333.jpg';
const DEFAULT_HERO_MIDNIGHT = '/src/assets/images/home_theme_midnight_1798067364794.jpg';

const VALID_SCHOOL_TYPES = new Set<SchoolOrganization['schoolType']>([
  'Primary School',
  'High School',
  'Combined Academy',
  'TVET / College',
  'STEM Center',
]);

const VALID_REGIONS = new Set<Exclude<RegionName, 'All Regions'>>([
  'Gauteng North',
  'Limpopo',
  'Western Cape',
  'KwaZulu-Natal',
]);

function seedDefaultSchools(): SchoolOrganization[] {
  return [
    {
      id: 'sch-steam4kids',
      name: 'STEAM4Kids National Network',
      code: 'S4K-HQ',
      schoolType: 'STEM Center',
      ownerUserId: 'u-super',
      ownerName: 'Thandiwe Nkosi',
      ownerEmail: 'thandiwe@steam4kids.example',
      region: 'Gauteng North',
      city: 'Pretoria',
      phone: '+27 12 555 0110',
      billingCycle: 'annual',
      paidAddonIds: [
        'addon-multi-branch',
        'addon-mobile-portal',
        'addon-online-courses',
        'addon-qr-attendance',
        'addon-zoom-live',
        'addon-gmeet-live',
        'addon-cbse-exam',
        'addon-behaviour-records',
        'addon-two-factor-auth',
        'addon-screen-guard',
        'addon-gemini-assistant',
        'addon-whatsapp-chat',
        'addon-api-integrations',
        'addon-billing',
      ],
      extraBranchesPurchased: 3,
      branchIds: ['br-gn', 'br-lp', 'br-wc', 'br-kzn'],
      websiteMode: 'built_in_homepage',
      customHomePage: {
        theme: 'editorial',
        eyebrow: 'STEAM4Kids · National Network',
        headline: 'One workspace for learning, robotics, and school leadership.',
        subheadline:
          'Protected STEAM video courses, interactive coding studios, and role-scoped analytics across all four campuses.',
        primaryCtaLabel: 'Open Innovator Hub',
        heroImageUrl: DEFAULT_HERO_EDITORIAL,
        footerNote: 'STEAM4Kids National Network · Enterprise Campus Plan',
      },
      subscriptionStatus: 'active',
      lastPaymentRef: 'PAY-HQ-2026-001',
      lastPaymentAmountZar: 38990,
      paidAt: '2026-01-12T08:30:00Z',
      createdAt: '2026-01-10T08:00:00Z',
    },
    {
      id: 'sch-horizon',
      name: 'Horizon Maths & Science Academy',
      code: 'HMSA-01',
      schoolType: 'Combined Academy',
      ownerUserId: 'u-admin-horizon',
      ownerName: 'Naledi Phiri',
      ownerEmail: 'naledi@horizonacademy.example',
      region: 'Western Cape',
      city: 'Stellenbosch',
      phone: '+27 21 555 0240',
      billingCycle: 'monthly',
      paidAddonIds: [
        'addon-online-courses',
        'addon-qr-attendance',
        'addon-cbse-exam',
        'addon-behaviour-records',
        'addon-multi-branch',
      ],
      extraBranchesPurchased: 1,
      branchIds: ['br-hmsa-1'],
      websiteMode: 'external_link',
      externalWebsiteUrl: 'https://horizonacademy.example.org',
      subscriptionStatus: 'active',
      lastPaymentRef: 'PF-884210',
      lastPaymentAmountZar: 3693,
      paidAt: '2026-12-20T09:00:00Z',
      createdAt: '2026-09-14T10:00:00Z',
    },
  ];
}

export function loadSchoolsStore(storePath = SCHOOLS_STORE_PATH): SchoolOrganization[] {
  try {
    if (fs.existsSync(storePath)) {
      const parsed = JSON.parse(fs.readFileSync(storePath, 'utf8'));
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed as SchoolOrganization[];
      }
    }
  } catch {
    // Fallback cleanly to seeded schools
  }
  return seedDefaultSchools();
}

export function saveSchoolsStore(
  schools: SchoolOrganization[],
  storePath = SCHOOLS_STORE_PATH
): SchoolOrganization[] {
  fs.writeFileSync(storePath, JSON.stringify(schools, null, 2), 'utf8');
  return schools;
}

export function getSchoolById(
  schoolId: string,
  storePath = SCHOOLS_STORE_PATH
): SchoolOrganization | undefined {
  return loadSchoolsStore(storePath).find((s) => s.id === schoolId);
}

export function calculateSchoolPlanTotal(params: {
  pricing: SystemPricingConfig;
  addons: AddonConfig[];
  billingCycle: 'monthly' | 'annual';
  selectedAddonIds: string[];
  extraBranches: number;
}): {
  baseZar: number;
  branchesZar: number;
  addonsZar: number;
  totalZar: number;
  billableAddonIds: string[];
} {
  const { pricing, addons, billingCycle, selectedAddonIds, extraBranches } = params;
  if (!pricing.enabled) {
    return {
      baseZar: 0,
      branchesZar: 0,
      addonsZar: 0,
      totalZar: 0,
      billableAddonIds: [...new Set(selectedAddonIds)],
    };
  }
  const safeExtra = Math.max(0, Math.min(50, Math.round(Number(extraBranches) || 0)));
  const baseZar =
    billingCycle === 'annual' ? pricing.baseSystemPriceAnnualZar : pricing.baseSystemPriceMonthlyZar;
  const branchRate =
    billingCycle === 'annual' ? pricing.perBranchPriceAnnualZar : pricing.perBranchPriceMonthlyZar;
  const branchesZar = safeExtra * branchRate;

  const uniqueAddons = [...new Set(selectedAddonIds)];
  let addonsZar = 0;
  const validAddonIds: string[] = [];
  for (const id of uniqueAddons) {
    const found = addons.find((a) => a.id === id && a.enabled);
    if (!found) continue;
    validAddonIds.push(found.id);
    addonsZar +=
      billingCycle === 'annual'
        ? Math.max(0, Number(found.priceAnnualZar ?? 0))
        : Math.max(0, Number(found.priceMonthlyZar ?? 0));
  }

  return {
    baseZar,
    branchesZar,
    addonsZar,
    totalZar: baseZar + branchesZar + addonsZar,
    billableAddonIds: validAddonIds,
  };
}

export function sanitizeSchoolWebsiteInput(input: {
  websiteMode: 'built_in_homepage' | 'external_link';
  externalWebsiteUrl?: string;
  customHomePage?: Partial<SchoolCustomHomePage>;
  schoolName: string;
}): {
  ok: true;
  websiteMode: 'built_in_homepage' | 'external_link';
  externalWebsiteUrl?: string;
  customHomePage?: SchoolCustomHomePage;
} | { ok: false; error: string } {
  if (input.websiteMode === 'external_link') {
    const trimmed = String(input.externalWebsiteUrl || '').trim();
    if (!isSafeHttpsUrl(trimmed)) {
      return {
        ok: false,
        error: 'Provide a valid public HTTPS website URL (e.g. https://yourschool.org).',
      };
    }
    return {
      ok: true,
      websiteMode: 'external_link',
      externalWebsiteUrl: trimmed.slice(0, 300),
      customHomePage: input.customHomePage
        ? sanitizeCustomHome(input.customHomePage, input.schoolName)
        : undefined,
    };
  }
  return {
    ok: true,
    websiteMode: 'built_in_homepage',
    customHomePage: sanitizeCustomHome(input.customHomePage, input.schoolName),
  };
}

function sanitizeCustomHome(
  hp: Partial<SchoolCustomHomePage> | undefined,
  schoolName: string
): SchoolCustomHomePage {
  const theme: HomePageTheme = hp?.theme === 'midnight' ? 'midnight' : 'editorial';
  const fallbackHero = theme === 'midnight' ? DEFAULT_HERO_MIDNIGHT : DEFAULT_HERO_EDITORIAL;
  const heroCandidate = String(hp?.heroImageUrl || '').trim();
  const safeHero =
    heroCandidate.startsWith('/src/assets/') || isSafeHttpsUrl(heroCandidate)
      ? heroCandidate
      : fallbackHero;

  return {
    theme,
    eyebrow: String(hp?.eyebrow || `${schoolName} · Portal`).trim().slice(0, 64),
    headline: String(hp?.headline || `Welcome to ${schoolName}`).trim().slice(0, 160),
    subheadline:
      String(
        hp?.subheadline ||
          'Connected classrooms, verified attendance, and interactive STEAM learning for our school.'
      )
        .trim()
        .slice(0, 400),
    primaryCtaLabel: String(hp?.primaryCtaLabel || 'Open School Hub').trim().slice(0, 48),
    heroImageUrl: safeHero,
    footerNote: String(hp?.footerNote || `${schoolName} · Powered by SteamHub`).trim().slice(0, 160),
  };
}

export function registerSchoolRecord(
  params: {
    name: string;
    schoolType: SchoolOrganization['schoolType'];
    ownerUserId: string;
    ownerName: string;
    ownerEmail: string;
    region: Exclude<RegionName, 'All Regions'>;
    city: string;
    phone: string;
    billingCycle: 'monthly' | 'annual';
    paidAddonIds: string[];
    extraBranchesPurchased: number;
    websiteMode: 'built_in_homepage' | 'external_link';
    externalWebsiteUrl?: string;
    customHomePage?: Partial<SchoolCustomHomePage>;
    pricing: SystemPricingConfig;
    addons: AddonConfig[];
  },
  storePath = SCHOOLS_STORE_PATH
): { ok: true; school: SchoolOrganization; primaryBranch: BranchRecord } | { ok: false; error: string } {
  const name = String(params.name || '').trim().slice(0, 100);
  const city = String(params.city || '').trim().slice(0, 64);
  if (name.length < 3 || city.length < 2) {
    return { ok: false, error: 'Enter a valid school name and city.' };
  }

  const websiteCheck = sanitizeSchoolWebsiteInput({
    websiteMode: params.websiteMode,
    externalWebsiteUrl: params.externalWebsiteUrl,
    customHomePage: params.customHomePage,
    schoolName: name,
  });
  if (!websiteCheck.ok) {
    return websiteCheck;
  }

  const region = VALID_REGIONS.has(params.region) ? params.region : 'Gauteng North';
  const schoolType = VALID_SCHOOL_TYPES.has(params.schoolType)
    ? params.schoolType
    : 'Combined Academy';
  const safeExtraBranches = Math.max(0, Math.min(50, Math.round(params.extraBranchesPurchased || 0)));

  const quote = calculateSchoolPlanTotal({
    pricing: params.pricing,
    addons: params.addons,
    billingCycle: params.billingCycle,
    selectedAddonIds: params.paidAddonIds,
    extraBranches: safeExtraBranches,
  });

  const stamp = Date.now().toString(36).toUpperCase();
  const schoolId = `sch-${Date.now().toString(36)}`;
  const branchId = `br-${Date.now().toString(36)}`;
  const codePrefix = name
    .replace(/[^A-Za-z]/g, '')
    .toUpperCase()
    .slice(0, 4) || 'SCH';

  const school: SchoolOrganization = {
    id: schoolId,
    name,
    code: `${codePrefix}-${stamp.slice(-3)}`,
    schoolType,
    ownerUserId: params.ownerUserId,
    ownerName: params.ownerName.trim().slice(0, 80),
    ownerEmail: params.ownerEmail.trim().toLowerCase().slice(0, 140),
    region,
    city,
    phone: String(params.phone || '+27 10 555 0100').trim().slice(0, 32),
    billingCycle: params.billingCycle,
    paidAddonIds: quote.billableAddonIds,
    extraBranchesPurchased: safeExtraBranches,
    branchIds: [branchId],
    websiteMode: websiteCheck.websiteMode,
    externalWebsiteUrl: websiteCheck.externalWebsiteUrl,
    customHomePage: websiteCheck.customHomePage,
    subscriptionStatus: 'active',
    lastPaymentRef: `PAY-${stamp}`,
    lastPaymentAmountZar: quote.totalZar,
    paidAt: new Date().toISOString(),
    createdAt: new Date().toISOString(),
  };

  const primaryBranch: BranchRecord = {
    id: branchId,
    schoolId,
    code: `${codePrefix}-01`,
    name: `${name} · Main Campus`,
    region,
    city,
    address: `${city} Main Campus`,
    phone: school.phone,
    principalName: school.ownerName,
    status: 'active',
    createdAt: new Date().toISOString(),
  };

  const list = loadSchoolsStore(storePath);
  saveSchoolsStore([school, ...list], storePath);
  return { ok: true, school, primaryBranch };
}

export function upgradeSchoolSubscription(
  params: {
    schoolId: string;
    addAddonIds?: string[];
    addExtraBranches?: number;
    billingCycle?: 'monthly' | 'annual';
    pricing: SystemPricingConfig;
    addons: AddonConfig[];
  },
  storePath = SCHOOLS_STORE_PATH
): { ok: true; school: SchoolOrganization; chargedZar: number } | { ok: false; error: string } {
  const list = loadSchoolsStore(storePath);
  const target = list.find((s) => s.id === params.schoolId);
  if (!target) {
    return { ok: false, error: 'School account not found.' };
  }

  const cycle = params.billingCycle || target.billingCycle;
  const incomingAddons = (params.addAddonIds || []).filter(
    (id) => !target.paidAddonIds.includes(id) && params.addons.some((a) => a.id === id && a.enabled)
  );
  const extraAdded = Math.max(0, Math.min(25, Math.round(params.addExtraBranches || 0)));

  let chargedZar = 0;
  if (params.pricing.enabled) {
    const branchRate =
      cycle === 'annual'
        ? params.pricing.perBranchPriceAnnualZar
        : params.pricing.perBranchPriceMonthlyZar;
    chargedZar += extraAdded * branchRate;
    for (const id of incomingAddons) {
      const a = params.addons.find((item) => item.id === id);
      if (a) {
        chargedZar +=
          cycle === 'annual'
            ? Math.max(0, Number(a.priceAnnualZar ?? 0))
            : Math.max(0, Number(a.priceMonthlyZar ?? 0));
      }
    }
  }

  const nextPaidAddons = [...new Set([...target.paidAddonIds, ...incomingAddons])];
  const updated: SchoolOrganization = {
    ...target,
    billingCycle: cycle,
    paidAddonIds: nextPaidAddons,
    extraBranchesPurchased: target.extraBranchesPurchased + extraAdded,
    lastPaymentRef: `UPG-${Date.now().toString(36).toUpperCase()}`,
    lastPaymentAmountZar: chargedZar,
    paidAt: new Date().toISOString(),
  };

  saveSchoolsStore(
    list.map((s) => (s.id === target.id ? updated : s)),
    storePath
  );
  return { ok: true, school: updated, chargedZar };
}

export function updateSchoolWebsite(
  params: {
    schoolId: string;
    websiteMode: 'built_in_homepage' | 'external_link';
    externalWebsiteUrl?: string;
    customHomePage?: Partial<SchoolCustomHomePage>;
  },
  storePath = SCHOOLS_STORE_PATH
): { ok: true; school: SchoolOrganization } | { ok: false; error: string } {
  const list = loadSchoolsStore(storePath);
  const target = list.find((s) => s.id === params.schoolId);
  if (!target) {
    return { ok: false, error: 'School account not found.' };
  }

  const check = sanitizeSchoolWebsiteInput({
    websiteMode: params.websiteMode,
    externalWebsiteUrl: params.externalWebsiteUrl,
    customHomePage: params.customHomePage,
    schoolName: target.name,
  });
  if (!check.ok) {
    return check;
  }

  const updated: SchoolOrganization = {
    ...target,
    websiteMode: check.websiteMode,
    externalWebsiteUrl: check.externalWebsiteUrl,
    customHomePage: check.customHomePage || target.customHomePage,
  };
  saveSchoolsStore(
    list.map((s) => (s.id === target.id ? updated : s)),
    storePath
  );
  return { ok: true, school: updated };
}
