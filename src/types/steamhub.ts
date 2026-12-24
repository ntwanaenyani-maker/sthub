export type RoleKey =
  | 'super_admin'
  | 'admin'
  | 'regional_manager'
  | 'teacher'
  | 'learner'
  | 'parent'
  | 'billing_officer'
  | 'driver';

export type NavSection =
  | 'home'
  | 'overview'
  | 'analytics'
  | 'branches'
  | 'school_portal'
  | 'hub'
  | 'content'
  | 'courses'
  | 'live_classes'
  | 'attendance'
  | 'cbse_exams'
  | 'behaviour'
  | 'whatsapp_alerts'
  | 'ai_lessons'
  | 'finance_accounting'
  | 'student_portfolio'
  | 'report_cards'
  | 'staff_payroll'
  | 'parent_booking'
  | 'transport_tracker'
  | 'canteen_wallet'
  | 'smart_timetable'
  | 'digital_library'
  | 'alumni_mentorship'
  | 'tutor_marketplace'
  | 'mobile_app'
  | 'pages'
  | 'forms'
  | 'custom_module'
  | 'groups'
  | 'users'
  | 'meetings'
  | 'messages'
  | 'billing'
  | 'leaderboard'
  | 'notifications'
  | 'settings'
  | 'audit'
  | 'profile';

export type RegionName =
  | 'Gauteng North'
  | 'Limpopo'
  | 'Western Cape'
  | 'KwaZulu-Natal'
  | 'All Regions'
  | (string & {});

export interface BranchRecord {
  id: string;
  schoolId?: string;
  code: string;
  name: string;
  region: Exclude<RegionName, 'All Regions'>;
  regions?: string[];
  city: string;
  address: string;
  phone: string;
  principalName: string;
  status: 'active' | 'inactive';
  createdAt: string;
  brandLogoUrl?: string;
  accentColor?: string;
  contactEmail?: string;
  subdomainSlug?: string;
}

export type AppCategory = string;

export interface UserAccessPolicy {
  /** If defined, limits or customizes navigation tabs available to this user profile */
  allowedSections?: NavSection[];
  canViewVideos: boolean;
  canUseAssistant: boolean;
  canSaveOffline: boolean;
  canEditProfile: boolean;
  notes?: string;
}

export interface UserRecord {
  id: string;
  username: string;
  displayName: string;
  nickname?: string;
  email: string;
  role: RoleKey;
  customRoleId?: string;
  status: 'active' | 'disabled';
  region: Exclude<RegionName, 'All Regions'>;
  branchId?: string;
  schoolId?: string;
  twoFactorEnabled?: boolean;
  twoFactorMethod?: 'totp' | 'email';
  avatarEmoji: string;
  avatarUrl?: string;
  bio?: string;
  points: number;
  streakDays: number;
  courseIds: string[];
  appIds: string[];
  linkedLearnerIds: string[];
  accessPolicy?: UserAccessPolicy;
  lastActiveAt: string;
  createdAt: string;
}

export interface SteamApp {
  id: string;
  name: string;
  description: string;
  category: AppCategory;
  /** Only populated for authenticated administrators; omitted for all other roles */
  url?: string;
  framePolicy?: 'direct' | 'restricted' | 'builtin';
  enabled: boolean;
  launchCount: number;
  weeklyDelta: number;
  accentColor: string;
  iconKey: string;
}

export type ContentKind = 'course' | 'lesson' | 'video' | 'homework' | 'quiz';

export interface QuizQuestion {
  id: string;
  prompt: string;
  options: string[];
  correctIndex: number;
}

export interface ContentItem {
  id: string;
  title: string;
  kind: ContentKind;
  courseName: string;
  region: RegionName;
  authorId: string;
  authorName: string;
  summary: string;
  body: string;
  dueDate?: string;
  status: 'published' | 'draft' | 'archived';
  views: number;
  completions: number;
  weeklyDelta: number;
  offlineSaved?: boolean;
  /** Protected streaming video asset ID stored in server media vault */
  videoId?: string;
  videoDurationLabel?: string;
  /** Protected video material cannot be downloaded or cached offline */
  noDownload?: boolean;
  questions?: QuizQuestion[];
  updatedAt: string;
}

export interface SubmissionRecord {
  id: string;
  contentId: string;
  contentTitle: string;
  learnerId: string;
  learnerName: string;
  score: number;
  maxScore: number;
  feedback?: string;
  submittedAt: string;
  status: 'submitted' | 'graded';
}

export interface GroupProject {
  id: string;
  name: string;
  courseName: string;
  region: Exclude<RegionName, 'All Regions'>;
  branchId?: string;
  teacherName: string;
  memberIds: string[];
  notes: string;
  messages: {
    id: string;
    senderName: string;
    text: string;
    sentAt: string;
  }[];
}

export interface InvoiceRecord {
  id: string;
  accountCode: string;
  learnerId: string;
  learnerName: string;
  parentId?: string;
  branchId?: string;
  courseName: string;
  amountZar: number;
  status: 'paid' | 'pending' | 'overdue';
  dueDate: string;
  paidAt?: string;
  category?: 'tuition' | 'transport';
  farePlanId?: string;
  issuedBy?: string;
  notes?: string;
}

export interface MeetingRecord {
  id: string;
  requesterId: string;
  requesterName: string;
  learnerName: string;
  topic: string;
  preferredDate: string;
  region: Exclude<RegionName, 'All Regions'>;
  branchId?: string;
  status: 'requested' | 'approved' | 'declined';
  createdAt: string;
}

export interface DirectMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderRole: RoleKey;
  recipientId: string;
  recipientName: string;
  subject: string;
  body: string;
  read: boolean;
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  body: string;
  targetRole: 'all' | RoleKey;
  targetRegion: RegionName;
  targetUserId?: string;
  severity: 'info' | 'success' | 'warning';
  senderId: string;
  senderName: string;
  readBy: string[];
  createdAt: string;
}

export interface ActiveSession {
  id: string;
  userId: string;
  userName: string;
  role: RoleKey;
  region: Exclude<RegionName, 'All Regions'>;
  device: 'Desktop' | 'Mobile' | 'Tablet';
  browser: string;
  currentView: string;
  status: 'active' | 'idle' | 'revoked';
  durationMinutes: number;
  startedAt: string;
  lastActiveAt: string;
}

export interface ActivityPoint {
  date: string;
  activeUsers: number;
  sessions: number;
  learners: number;
  teachers: number;
  contentViews: number;
  completions: number;
}

export interface AuditLogEntry {
  id: string;
  actorId: string;
  actorName: string;
  action: string;
  target: string;
  detail: string;
  createdAt: string;
}

export interface OfflineQueueItem {
  id: string;
  type: 'save_lesson' | 'submit_quiz' | 'update_profile' | 'send_message' | 'group_note';
  label: string;
  payload: Record<string, unknown>;
  createdAt: string;
}

export type HomePageTheme = 'editorial' | 'midnight' | 'flagship_landing';

export interface HomePageSection {
  id: string;
  kind: 'highlight' | 'announcement' | 'video_spotlight' | 'callout';
  title: string;
  body: string;
  badge: string;
  ctaLabel?: string;
  ctaTarget?: NavSection;
  visible: boolean;
}

export interface HomeHeaderMenuItem {
  id: string;
  label: string;
  target: string;
}

export interface HomeHeroSlide {
  id: string;
  eyebrow: string;
  headline: string;
  subheadline: string;
  imageUrl: string;
  caption?: string;
  badge?: string;
  ctaLabel?: string;
  ctaTarget?: string;
}

export interface HomeFeatureCard {
  id: string;
  badge: string;
  title: string;
  description: string;
  iconKey?: 'sparkles' | 'shield' | 'code' | 'users' | 'video' | 'award';
}

export interface HomeCarouselSlide {
  id: string;
  imageUrl: string;
  title: string;
  caption: string;
  badge?: string;
}

export interface HomeFactItem {
  id: string;
  value: string;
  label: string;
  detail?: string;
}

export interface HomePageConfig {
  theme: HomePageTheme;
  eyebrow: string;
  headline: string;
  subheadline: string;
  primaryCtaLabel: string;
  primaryCtaTarget: NavSection;
  secondaryCtaLabel: string;
  secondaryCtaTarget: NavSection;
  heroImageUrl: string;
  editorialThemeImageUrl?: string;
  midnightThemeImageUrl?: string;
  flagshipThemeImageUrl?: string;
  heroImageCaption?: string;
  heroImageBadge?: string;
  sectionsHeading?: string;
  sectionsCountSuffix?: string;
  videosHeading?: string;
  videosSubheading?: string;
  videosCtaLabel?: string;
  stats: { label: string; value: string }[];
  sections: HomePageSection[];
  footerNote: string;
  footerSupportText?: string;
  showPublicLandingBeforeLogin?: boolean;
  signInButtonLabel?: string;
  signUpButtonLabel?: string;
  headerMenus?: HomeHeaderMenuItem[];
  heroSlides?: HomeHeroSlide[];
  carouselAutoPlay?: boolean;
  featuresHeading?: string;
  featuresSubheading?: string;
  features?: HomeFeatureCard[];
  carouselHeading?: string;
  carouselSubheading?: string;
  carouselSlides?: HomeCarouselSlide[];
  factsHeading?: string;
  factsSubheading?: string;
  facts?: HomeFactItem[];
  updatedAt: string;
}

export interface CustomRoleDefinition {
  id: string;
  name: string;
  description: string;
  baseRole: Exclude<RoleKey, 'super_admin'>;
  allowedSections: NavSection[];
  permissions: string[];
  canViewVideos: boolean;
  canUseAssistant: boolean;
  canSaveOffline: boolean;
  canEditProfile: boolean;
  requireTwoFactor?: boolean;
  auditTagged?: boolean;
  recommendationsApplied: string[];
  createdAt: string;
  updatedAt: string;
}

export type CustomPageBlockKind = 'hero' | 'text' | 'callout' | 'faq' | 'links' | 'form';

export interface CustomPageBlockItem {
  label: string;
  value: string;
}

export interface CustomPageBlock {
  id: string;
  kind: CustomPageBlockKind;
  title: string;
  body: string;
  items?: CustomPageBlockItem[];
  formId?: string;
  ctaLabel?: string;
  ctaTarget?: string;
}

export interface CustomPageConfig {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  navLabel: string;
  published: boolean;
  showInSidebar: boolean;
  allowedRoles: 'all' | RoleKey[];
  blocks: CustomPageBlock[];
  updatedAt: string;
}

export type FormFieldType =
  | 'text'
  | 'email'
  | 'phone'
  | 'textarea'
  | 'select'
  | 'checkbox'
  | 'rating';

export interface FormFieldConfig {
  id: string;
  label: string;
  type: FormFieldType;
  required: boolean;
  placeholder?: string;
  options?: string[];
}

export interface CustomFormConfig {
  id: string;
  title: string;
  description: string;
  submitLabel: string;
  successMessage: string;
  published: boolean;
  sendToWhatsApp?: boolean;
  fields: FormFieldConfig[];
  updatedAt: string;
}

export interface FormSubmissionRecord {
  id: string;
  formId: string;
  formTitle: string;
  submittedBy: string;
  submittedByRole?: string;
  answers: Record<string, string | boolean>;
  createdAt: string;
}

export interface WhatsAppConfig {
  enabled: boolean;
  phoneNumber: string;
  displayName: string;
  welcomeMessage: string;
  prefillTemplate: string;
  buttonLabel: string;
  allowedRoles: 'all' | RoleKey[];
  showOnLoginPage: boolean;
}

export interface LoginPageConfig {
  eyebrow: string;
  title: string;
  subtitle: string;
  showcaseHeadline: string;
  showcaseBody: string;
  showcaseImageUrl: string;
  googleButtonLabel: string;
  showStaffLogin: boolean;
  showDemoPreview: boolean;
  noticeBanner: string;
  footerSupportText: string;
}

export type ApiIntegrationKind = 'webhook' | 'rest_api' | 'whatsapp_cloud' | 'lms_sync' | 'ai_bridge';
export type ApiIntegrationTrigger =
  | 'all'
  | 'form_submitted'
  | 'user_created'
  | 'quiz_completed'
  | 'manual_test';

export interface ApiIntegrationSummary {
  id: string;
  name: string;
  kind: ApiIntegrationKind;
  endpointUrl: string;
  eventTrigger: ApiIntegrationTrigger;
  enabled: boolean;
  hasAuthSecret: boolean;
  lastStatus?: string;
  lastTestedAt?: string;
  createdAt: string;
}

export type AiBuilderProviderId = 'gemini' | 'opencode' | 'kilo';

export interface AiSiteEditPlan {
  summary: string;
  provider: AiBuilderProviderId;
  model: string;
  homePagePatch?: {
    theme?: HomePageTheme;
    eyebrow?: string;
    headline?: string;
    subheadline?: string;
    primaryCtaLabel?: string;
    footerNote?: string;
    addSections?: Array<{
      kind: HomePageSection['kind'];
      badge: string;
      title: string;
      body: string;
      ctaLabel?: string;
      ctaTarget?: NavSection;
    }>;
  };
  loginPagePatch?: Partial<LoginPageConfig>;
  whatsappPatch?: Partial<Pick<WhatsAppConfig, 'enabled' | 'displayName' | 'welcomeMessage' | 'buttonLabel'>>;
  newCustomPage?: {
    title: string;
    subtitle: string;
    navLabel: string;
    slug: string;
    showInSidebar?: boolean;
    blocks: Array<{
      kind: Exclude<CustomPageBlockKind, 'form'>;
      title: string;
      body: string;
      items?: CustomPageBlockItem[];
    }>;
  };
  newCustomForm?: {
    title: string;
    description: string;
    submitLabel: string;
    successMessage: string;
    fields: Array<{
      label: string;
      type: FormFieldType;
      required: boolean;
      placeholder?: string;
      options?: string[];
    }>;
  };
  newAddon?: {
    name: string;
    category: AddonConfig['category'];
    description: string;
    configSummary?: string;
  };
  generalPatch?: {
    brandName?: string;
    organizationTagline?: string;
    accentColor?: AccentThemeKey;
    supportEmail?: string;
    maintenanceBannerEnabled?: boolean;
    maintenanceBannerText?: string;
    addCourses?: string[];
  };
  infrastructurePatch?: {
    environmentLabel?: string;
    defaultTimezone?: string;
    defaultLocale?: string;
    currencyCode?: InfrastructureSettings['currencyCode'];
    maxUploadSizeMb?: number;
    apiRateLimitPerMinute?: number;
    mediaCacheTtlSeconds?: number;
    auditLogRetentionDays?: number;
    backupFrequency?: InfrastructureSettings['backupFrequency'];
    featureFlags?: Partial<InfrastructureFeatureFlags>;
    addCustomSettings?: Array<{
      key: string;
      label: string;
      value: string;
      category: CustomRuntimeSetting['category'];
    }>;
    addNavLinks?: Array<{
      label: string;
      target: string;
    }>;
    addInfrastructureModules?: Array<{
      name: string;
      description: string;
      kind: InfrastructureModuleKind;
      regionScope: string;
      enabled?: boolean;
    }>;
  };
  newCustomModule?: {
    name: string;
    slug: string;
    navLabel: string;
    description: string;
    category: CustomModuleConfig['category'];
    moduleType: CustomModuleConfig['moduleType'];
    showInSidebar?: boolean;
    kpis: CustomModuleKpi[];
    checklistItems: Array<{ label: string; owner?: string }>;
    fields: CustomModuleField[];
    seedEntries?: Array<{
      status: CustomModuleEntry['status'];
      values: Record<string, string>;
    }>;
    quickActions?: Array<{ label: string; target: string }>;
  };
  newCustomRole?: {
    name: string;
    description: string;
    baseRole: Exclude<RoleKey, 'super_admin'>;
    allowedSections: NavSection[];
    permissions?: string[];
  };
}

export interface TwoFactorPolicy {
  enforcement: 'optional' | 'staff_and_admin' | 'all_roles';
  allowTotp: boolean;
  allowEmailOtp: boolean;
  issuerName: string;
}

export type CourseLessonSource = 'html5_vault' | 'youtube' | 'vimeo' | 'pdf' | 'quiz';

export interface OnlineCourseLesson {
  id: string;
  title: string;
  source: CourseLessonSource;
  durationMinutes: number;
  /** Safe HTTPS YouTube/Vimeo embed URL or protected vault videoId or PDF summary text */
  resourceUrl?: string;
  vaultVideoId?: string;
  summary: string;
  quizQuestion?: {
    prompt: string;
    options: string[];
    correctIndex: number;
  };
}

export interface OnlineCourseSection {
  id: string;
  title: string;
  lessons: OnlineCourseLesson[];
}

export interface OnlineCourseEnrollment {
  userId: string;
  userName: string;
  branchId: string;
  paidAmountZar: number;
  completedLessonIds: string[];
  enrolledAt: string;
}

export interface OnlineCourse {
  id: string;
  title: string;
  category: AppCategory;
  branchId: string | 'all';
  instructorName: string;
  description: string;
  pricingType: 'free' | 'paid';
  priceZar: number;
  published: boolean;
  sections: OnlineCourseSection[];
  enrollments: OnlineCourseEnrollment[];
  updatedAt: string;
}

export interface QrAttendanceRecord {
  id: string;
  userId: string;
  userName: string;
  role: RoleKey;
  branchId: string;
  cardCode: string;
  date: string;
  clockInAt: string;
  clockOutAt?: string;
  status: 'on_time' | 'late';
  scanMethod: 'webcam_qr' | 'external_scanner' | 'manual_id';
  hoursWorked?: number;
}

export type LiveClassProvider = 'zoom' | 'gmeet';

export interface LiveJoinLog {
  id: string;
  userId: string;
  userName: string;
  role: RoleKey;
  branchId: string;
  joinedAt: string;
}

export interface LiveClassSession {
  id: string;
  provider: LiveClassProvider;
  title: string;
  courseName: string;
  branchId: string;
  hostName: string;
  targetGrade: string;
  targetRoles: RoleKey[];
  scheduledFor: string;
  durationMinutes: number;
  meetingUrl: string;
  meetingCode: string;
  status: 'scheduled' | 'live' | 'ended';
  joinLogs: LiveJoinLog[];
}

export type CbseGrade = 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2' | 'D' | 'E' | string;

export type EducationFrameworkKey = 'cbse' | 'caps_za' | 'ieb_za' | 'custom';

export interface CurriculumGradeBand {
  minPct: number;
  label: string;
  point: string;
  description: string;
}

export interface CurriculumFrameworkConfig {
  key: EducationFrameworkKey;
  name: string;
  subtitle: string;
  weightLabel1: string;
  weightMax1: number;
  weightLabel2: string;
  weightMax2: number;
  weightLabel3: string;
  weightMax3: number;
  weightLabel4: string;
  weightMax4: number;
  passPct: number;
  termOptions: string[];
  gradeBands: CurriculumGradeBand[];
}

export interface CbseSubjectScore {
  id: string;
  subject: string;
  periodicTest10: number;
  notebook5: number;
  enrichment5: number;
  termExam80: number;
  comment?: string;
}

export interface CbseExamRecord {
  id: string;
  learnerId: string;
  learnerName: string;
  rollNumber: string;
  gradeSection: string;
  branchId: string;
  frameworkKey?: EducationFrameworkKey;
  term: string;
  termWeightPct: number;
  attendancePct: number;
  teacherRemarks: string;
  coScholasticGrade: 'A' | 'B' | 'C';
  schoolNameOverride?: string;
  principalName?: string;
  dateIssued?: string;
  subjects: CbseSubjectScore[];
  updatedAt: string;
}

export interface BehaviourCategory {
  id: string;
  label: string;
  kind: 'merit' | 'issue';
  points: number;
}

export interface BehaviourRecord {
  id: string;
  learnerId: string;
  learnerName: string;
  branchId: string;
  categoryLabel: string;
  kind: 'merit' | 'issue';
  points: number;
  notes: string;
  recordedBy: string;
  createdAt: string;
}

export interface TransportRoute {
  id: string;
  routeName: string;
  branchId: string;
  vehiclePlate: string;
  driverName: string;
  driverPhone: string;
  stops: string[];
  etaLabel: string;
}

export interface TimetableSlot {
  id: string;
  day: 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri';
  time: string;
  subject: string;
  room: string;
  teacherName: string;
  branchId: string;
}

export type SmartTimetableDay = 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday' | 'Saturday';

export interface SmartTimetableEntry {
  id: string;
  day: SmartTimetableDay;
  time: string;
  subject: string;
  teacher: string;
  room: string;
  type: 'Core' | 'Lab' | 'Activity' | 'Break';
}

export interface SmartTimetableConfig {
  id: string;
  cohortName: string;
  termLabel: string;
  branchId?: string;
  description?: string;
  days: SmartTimetableDay[];
  entries: SmartTimetableEntry[];
  updatedAt: string;
}

export interface DigitalBookChapter {
  id: string;
  title: string;
  pages: string[];
}

export interface DigitalBookItem {
  id: string;
  title: string;
  author: string;
  category: string;
  pages: number;
  format: string;
  rating: number;
  priceZar: number;
  isFree?: boolean;
  curriculumTag?: string;
  description: string;
  chapters: DigitalBookChapter[];
}

export interface BookAccessRecord {
  bookId: string;
  userId: string;
  accessType: 'bought' | 'borrowed';
  acquiredAt: string;
  dueDate?: string;
  pricePaidZar?: number;
  savedOffline?: boolean;
  savedOfflineAt?: string;
  lastChapterIndex?: number;
  lastPageIndex?: number;
  bookmarks?: string[];
}

export interface SidebarNavOverride {
  label?: string;
  hidden?: boolean;
  order?: number;
}

export interface SectionPageHeaderOverride {
  title?: string;
  subtitle?: string;
  eyebrow?: string;
}

export interface AddonConfig {
  id: string;
  name: string;
  description: string;
  category: 'AI' | 'Security' | 'Media' | 'Learning' | 'Operations' | 'Custom';
  enabled: boolean;
  builtin: boolean;
  superAdminOnly?: boolean;
  priceMonthlyZar?: number;
  priceAnnualZar?: number;
  configSummary?: string;
}

export type MultiBranchAdminAccessMode = 'super_admin_only' | 'tier_or_paid' | 'all_admins';

export interface PricingTierConfig {
  id: string;
  name: string;
  description?: string;
  monthlyPriceZar: number;
  annualPriceZar: number;
  includedBranches: number;
  maxRegionsPerBranch: number;
  allowMultiBranchAdmin: boolean;
  allowMultiRegionBranches: boolean;
  includedAddonIds: string[];
}

export interface SystemPricingConfig {
  enabled: boolean;
  currency: 'ZAR';
  defaultBillingCycle: 'monthly' | 'annual';
  baseSystemPriceMonthlyZar: number;
  baseSystemPriceAnnualZar: number;
  perBranchPriceMonthlyZar: number;
  perBranchPriceAnnualZar: number;
  perRegionPriceMonthlyZar?: number;
  perRegionPriceAnnualZar?: number;
  includedBranches: number;
  trialDays: number;
  allowTrialSignup?: boolean;
  allowOfflinePaymentSignup?: boolean;
  offlinePaymentInstructions?: string;
  allowSchoolSelfSignup: boolean;
  paymentGatewayLabel: string;
  multiBranchAdminAccess?: MultiBranchAdminAccessMode;
  multiBranchMinTierId?: string;
  tiers?: PricingTierConfig[];
}

export interface SchoolCustomHomePage {
  theme: HomePageTheme;
  eyebrow: string;
  headline: string;
  subheadline: string;
  primaryCtaLabel: string;
  heroImageUrl: string;
  footerNote: string;
}

export interface SchoolOrganization {
  id: string;
  name: string;
  code: string;
  schoolType: 'Primary School' | 'High School' | 'Combined Academy' | 'TVET / College' | 'STEM Center';
  ownerUserId: string;
  ownerName: string;
  ownerEmail: string;
  region: Exclude<RegionName, 'All Regions'>;
  city: string;
  phone: string;
  billingCycle: 'monthly' | 'annual';
  pricingTierId?: string;
  paidAddonIds: string[];
  extraBranchesPurchased: number;
  extraRegionsPurchased?: number;
  allowMultiBranchAdminOverride?: boolean;
  branchIds: string[];
  websiteMode: 'built_in_homepage' | 'external_link';
  externalWebsiteUrl?: string;
  customHomePage?: SchoolCustomHomePage;
  subscriptionStatus: 'active' | 'pending_payment' | 'trial' | 'suspended';
  paymentMethod?: 'online' | 'trial' | 'offline_eft' | 'offline_cash';
  paymentNotes?: string;
  trialEndsAt?: string;
  lastPaymentRef?: string;
  lastPaymentAmountZar: number;
  paidAt?: string;
  createdAt: string;
}

export interface SecuritySettings {
  screenshotProtection: boolean;
  blurOnAppSwitch: boolean;
  blockContextMenuAndSelection: boolean;
  watermarkVideosAndPages: boolean;
  blockPrinting: boolean;
  sessionTimeoutMinutes: number;
}

export type InfrastructureModuleKind =
  | 'cdn_cache'
  | 'backup_snapshot'
  | 'sso_bridge'
  | 'domain_routing'
  | 'webhook_retry'
  | 'waf_rate_limit'
  | 'audit_archiver'
  | 'realtime_sync'
  | 'custom';

export interface InfrastructureModuleConfig {
  id: string;
  name: string;
  description: string;
  kind: InfrastructureModuleKind;
  enabled: boolean;
  builtin?: boolean;
  regionScope: string;
  configNotes?: string;
}

export interface InfrastructureFeatureFlags {
  enablePublicPortal: boolean;
  enableApiAccess: boolean;
  enableCustomModules: boolean;
  enableAuditExport: boolean;
  enableWebhookRetries: boolean;
  readOnlyMaintenanceMode: boolean;
}

export interface CustomNavLink {
  id: string;
  label: string;
  target: string;
  allowedRoles: 'all' | RoleKey[];
}

export interface CustomRuntimeSetting {
  id: string;
  key: string;
  label: string;
  value: string;
  category: 'Infrastructure' | 'Compliance' | 'Operations' | 'Feature';
}

export interface InfrastructureSettings {
  environmentLabel: string;
  defaultTimezone: string;
  defaultLocale: string;
  currencyCode: 'ZAR' | 'USD' | 'EUR' | 'GBP';
  maxUploadSizeMb: number;
  apiRateLimitPerMinute: number;
  mediaCacheTtlSeconds: number;
  auditLogRetentionDays: number;
  backupFrequency: 'daily' | 'weekly' | 'manual';
  featureFlags: InfrastructureFeatureFlags;
  customNavLinks: CustomNavLink[];
  customSettings: CustomRuntimeSetting[];
  infrastructureModules: InfrastructureModuleConfig[];
  deployButtonLabel?: string;
}

export interface CustomModuleKpi {
  label: string;
  value: string;
  hint?: string;
}

export interface CustomModuleChecklistItem {
  id: string;
  label: string;
  completed: boolean;
  owner?: string;
}

export interface CustomModuleField {
  id: string;
  label: string;
  type: 'text' | 'number' | 'select' | 'date';
  required?: boolean;
  options?: string[];
}

export interface CustomModuleEntry {
  id: string;
  createdAt: string;
  status: 'Active' | 'Pending' | 'Completed';
  values: Record<string, string>;
}

export interface CustomModuleConfig {
  id: string;
  slug: string;
  name: string;
  navLabel: string;
  description: string;
  category: 'Operations' | 'Infrastructure' | 'Learning' | 'Security' | 'Finance' | 'Community';
  moduleType: 'tracker' | 'checklist' | 'directory' | 'metrics_hub';
  enabled: boolean;
  showInSidebar: boolean;
  allowedRoles: 'all' | RoleKey[];
  kpis: CustomModuleKpi[];
  checklistItems: CustomModuleChecklistItem[];
  fields: CustomModuleField[];
  seedEntries: CustomModuleEntry[];
  quickActions?: Array<{ label: string; target: string }>;
  updatedAt: string;
}

export interface PageDropdownGroupOverride {
  groupLabel?: string;
  renamedItems?: Record<string, string>;
  customItems?: string[];
  hiddenItems?: string[];
}

export interface PageCustomItemConfig {
  id: string;
  label: string;
  value: string;
  kind: 'link' | 'note' | 'badge';
}

export type CustomNavLinkConfig = CustomNavLink & { placement?: 'sidebar' | 'header' | 'footer' };

export type AccentThemeKey = 'cobalt' | 'teal' | 'amber' | 'crimson';

export interface PlatformSettings {
  brandName: string;
  brandLogoUrl?: string;
  organizationTagline: string;
  accentColor: AccentThemeKey;
  defaultColorMode: 'light' | 'dark';
  supportEmail: string;
  maintenanceBannerEnabled: boolean;
  maintenanceBannerText: string;
  onboardingChecklistEnabled: boolean;
  quickSupportLinksEnabled: boolean;
  allowInAppRolePreview: boolean;
  customCourses: string[];
  customAppCategories?: string[];
  customRegions?: string[];
  customRoles?: CustomRoleDefinition[];
  sidebarNavOverrides?: Partial<Record<NavSection, SidebarNavOverride>>;
  sectionPageOverrides?: Partial<Record<NavSection, SectionPageHeaderOverride>>;
  pageDropdownOverrides?: Partial<Record<NavSection, Record<string, PageDropdownGroupOverride>>>;
  pageCustomItems?: Partial<Record<NavSection, PageCustomItemConfig[]>>;
  curriculumFrameworks?: CurriculumFrameworkConfig[];
  activeFrameworkKey?: EducationFrameworkKey;
  security: SecuritySettings;
  twoFactor: TwoFactorPolicy;
  pricing: SystemPricingConfig;
  infrastructure?: InfrastructureSettings;
  customModules?: CustomModuleConfig[];
  homePage: HomePageConfig;
  loginPage: LoginPageConfig;
  whatsapp: WhatsAppConfig;
  customPages: CustomPageConfig[];
  customForms: CustomFormConfig[];
  addons: AddonConfig[];
  chatModeration?: ChatModerationPolicy;
  updatedAt: string;
}

export interface AppStateData {
  users: UserRecord[];
  schools: SchoolOrganization[];
  branches: BranchRecord[];
  apps: SteamApp[];
  content: ContentItem[];
  onlineCourses: OnlineCourse[];
  attendanceLogs: QrAttendanceRecord[];
  liveClasses: LiveClassSession[];
  cbseExams: CbseExamRecord[];
  behaviourRecords: BehaviourRecord[];
  behaviourCategories: BehaviourCategory[];
  transportRoutes: TransportRoute[];
  timetableSlots: TimetableSlot[];
  smartTimetables?: SmartTimetableConfig[];
  digitalBooks?: DigitalBookItem[];
  bookAccessRecords?: BookAccessRecord[];
  submissions: SubmissionRecord[];
  formSubmissions: FormSubmissionRecord[];
  customModuleEntries?: Record<string, CustomModuleEntry[]>;
  customModuleChecklistState?: Record<string, Record<string, boolean>>;
  groups: GroupProject[];
  invoices: InvoiceRecord[];
  meetings: MeetingRecord[];
  messages: DirectMessage[];
  notifications: NotificationItem[];
  sessions: ActiveSession[];
  activityTimeline: ActivityPoint[];
  auditLogs: AuditLogEntry[];
  offlineQueue: OfflineQueueItem[];
  transportStudents?: TransportStudentRecord[];
  absenceRequests?: TransportAbsenceRequest[];
  transportFares?: TransportFarePlan[];
  transportSignups?: TransportSignupRequest[];
  transportTrafficAlerts?: TransportTrafficAlert[];
  chatFlags?: ChatFlagRecord[];
  onboardingProgress?: Record<string, Record<string, boolean>>;
  siteConfig: PlatformSettings;
}

export interface TransportStudentRecord {
  id: string;
  learnerId?: string;
  parentId?: string;
  parentName?: string;
  name: string;
  grade: string;
  address: string;
  lat: number;
  lng: number;
  branchId?: string;
  assignedDriverId?: string;
  farePlanId?: string;
  billingStatus?: 'paid' | 'pending' | 'overdue';
  avatarEmoji?: string;
  avatarUrl?: string;
  status: 'created' | 'collected' | 'not_collected' | 'dropped_off' | 'absent';
  lastUpdatedAt?: string;
  geofenceAlerted?: boolean;
}

export interface TransportFarePlan {
  id: string;
  name: string;
  routeName: string;
  tripType: 'one_way' | 'round_trip' | 'per_day';
  monthlyFeeZar: number;
  termFeeZar: number;
  effectiveDate: string;
  notes?: string;
  active: boolean;
  updatedAt: string;
}

export interface TransportSignupRequest {
  id: string;
  learnerId?: string;
  learnerName: string;
  grade: string;
  parentId?: string;
  parentName: string;
  pickupAddress: string;
  preferredPlanId?: string;
  preferredRouteName?: string;
  notes?: string;
  status: 'pending' | 'approved' | 'declined';
  createdAt: string;
}

export interface TransportTrafficAlert {
  id: string;
  kind: 'traffic' | 'accident' | 'roadwork' | 'closure' | 'better_route';
  severity: 'low' | 'moderate' | 'high';
  title: string;
  roadName: string;
  lat: number;
  lng: number;
  delayMinutes: number;
  alternateRouteSummary: string;
  source: 'driver_report' | 'school_dispatch' | 'live_traffic';
  status: 'active' | 'resolved';
  reportedBy: string;
  createdAt: string;
}

export interface TransportAbsenceRequest {
  id: string;
  studentId?: string;
  learnerId?: string;
  learnerName: string;
  parentId: string;
  parentName: string;
  date: string;
  reason: string;
  status: 'submitted' | 'acknowledged';
  createdAt: string;
}

export interface ChatFlagRecord {
  id: string;
  senderId: string;
  senderName: string;
  senderRole: RoleKey;
  recipientId: string;
  recipientName: string;
  reasons: string[];
  snippet: string;
  status: 'open' | 'reviewed' | 'dismissed';
  createdAt: string;
}

export interface ChatModerationPolicy {
  quietHoursEnabled: boolean;
  quietStart: string; // HH:MM
  quietEnd: string;   // HH:MM
  quietRoles: RoleKey[];
  mutedUserIds: string[];
}
