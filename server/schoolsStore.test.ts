import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createDefaultSiteConfig } from '../src/data/defaultSiteConfig.ts';
import {
  calculateSchoolPlanTotal,
  registerSchoolRecord,
  updateSchoolWebsite,
  upgradeSchoolSubscription,
} from './schoolsStore.ts';

function tempSchoolsPath() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'steamhub-schools-'));
  return path.join(dir, 'schools.json');
}

test('calculateSchoolPlanTotal calculates base, extra branches, and selected addons accurately', () => {
  const cfg = createDefaultSiteConfig();
  const quote = calculateSchoolPlanTotal({
    pricing: cfg.pricing,
    addons: cfg.addons,
    billingCycle: 'monthly',
    selectedAddonIds: ['addon-online-courses', 'addon-qr-attendance'],
    extraBranches: 2,
  });
  assert.equal(quote.baseZar, 1499);
  assert.equal(quote.branchesZar, 998);
  assert.equal(quote.addonsZar > 0, true);
  assert.equal(quote.totalZar, quote.baseZar + quote.branchesZar + quote.addonsZar);

  const freeMode = calculateSchoolPlanTotal({
    pricing: { ...cfg.pricing, enabled: false },
    addons: cfg.addons,
    billingCycle: 'monthly',
    selectedAddonIds: ['addon-online-courses'],
    extraBranches: 2,
  });
  assert.equal(freeMode.totalZar, 0);
});

test('registerSchoolRecord creates school, primary branch, rejects javascript: links, and supports upgrades', () => {
  const file = tempSchoolsPath();
  const cfg = createDefaultSiteConfig();

  const badSite = registerSchoolRecord(
    {
      name: 'Unsafe School',
      schoolType: 'Primary School',
      ownerUserId: 'u-1',
      ownerName: 'Ada Admin',
      ownerEmail: 'ada@unsafe.org',
      region: 'Gauteng North',
      city: 'Pretoria',
      phone: '+27 12 000 0000',
      billingCycle: 'monthly',
      paidAddonIds: ['addon-online-courses'],
      extraBranchesPurchased: 0,
      websiteMode: 'external_link',
      externalWebsiteUrl: 'javascript:alert(1)',
      pricing: cfg.pricing,
      addons: cfg.addons,
    },
    file
  );
  assert.equal(badSite.ok, false);

  const okRes = registerSchoolRecord(
    {
      name: 'Sunrise STEM Academy',
      schoolType: 'Combined Academy',
      ownerUserId: 'u-sunrise',
      ownerName: 'Thabo Mbele',
      ownerEmail: 'thabo@sunrisestem.org',
      region: 'Limpopo',
      city: 'Polokwane',
      phone: '+27 15 555 0900',
      billingCycle: 'monthly',
      paidAddonIds: ['addon-online-courses'],
      extraBranchesPurchased: 1,
      websiteMode: 'external_link',
      externalWebsiteUrl: 'https://sunrisestem.org',
      pricing: cfg.pricing,
      addons: cfg.addons,
    },
    file
  );
  assert.equal(okRes.ok, true);
  if (!okRes.ok) return;

  assert.equal(okRes.school.branchIds.length, 1);
  assert.equal(okRes.school.extraBranchesPurchased, 1);
  assert.equal(okRes.school.websiteMode, 'external_link');

  const upgraded = upgradeSchoolSubscription(
    {
      schoolId: okRes.school.id,
      addAddonIds: ['addon-qr-attendance'],
      addExtraBranches: 1,
      pricing: cfg.pricing,
      addons: cfg.addons,
    },
    file
  );
  assert.equal(upgraded.ok, true);
  if (upgraded.ok) {
    assert.equal(upgraded.school.paidAddonIds.includes('addon-qr-attendance'), true);
    assert.equal(upgraded.school.extraBranchesPurchased, 2);
    assert.equal(upgraded.chargedZar > 0, true);
  }

  const siteChanged = updateSchoolWebsite(
    {
      schoolId: okRes.school.id,
      websiteMode: 'built_in_homepage',
      customHomePage: {
        theme: 'midnight',
        headline: 'Sunrise STEM Future Lab',
      },
    },
    file
  );
  assert.equal(siteChanged.ok, true);
  if (siteChanged.ok) {
    assert.equal(siteChanged.school.websiteMode, 'built_in_homepage');
    assert.equal(siteChanged.school.customHomePage?.theme, 'midnight');
    assert.equal(siteChanged.school.customHomePage?.headline, 'Sunrise STEM Future Lab');
  }
});
