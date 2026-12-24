import type {
  BookAccessRecord,
  CurriculumFrameworkConfig,
  DigitalBookItem,
  EducationFrameworkKey,
  NavSection,
  SidebarNavOverride,
  SmartTimetableConfig,
  SmartTimetableEntry,
  SteamApp,
} from '../types/steamhub';

export const DEFAULT_APP_CATEGORIES = [
  'Coding',
  'Robotics',
  'Design',
  'Science',
  'Maths',
  'Skills',
] as const;

export const DEFAULT_OFFLINE_PAYMENT_INSTRUCTIONS =
  'FNB Business Cheque · Account: 6289 4410 225 · Branch: 250655 · Ref: School Name + EFT Code. Send proof to billing@steam4kids.example for fast activation.';

export const DEFAULT_CURRICULUM_FRAMEWORKS: CurriculumFrameworkConfig[] = [
  {
    key: 'cbse',
    name: 'CBSE (India)',
    subtitle: '9-Point Scholastic & Co-Scholastic Grading Framework',
    weightLabel1: 'PT (10)',
    weightMax1: 10,
    weightLabel2: 'NB (5)',
    weightMax2: 5,
    weightLabel3: 'SE (5)',
    weightMax3: 5,
    weightLabel4: 'Term (80)',
    weightMax4: 80,
    passPct: 33,
    termOptions: ['Term 1', 'Term 2', 'Annual Examination'],
    gradeBands: [
      { minPct: 91, label: 'A1', point: '10.0', description: 'Outstanding' },
      { minPct: 81, label: 'A2', point: '9.0', description: 'Excellent' },
      { minPct: 71, label: 'B1', point: '8.0', description: 'Very Good' },
      { minPct: 61, label: 'B2', point: '7.0', description: 'Good' },
      { minPct: 51, label: 'C1', point: '6.0', description: 'Above Average' },
      { minPct: 41, label: 'C2', point: '5.0', description: 'Average' },
      { minPct: 33, label: 'D', point: '4.0', description: 'Pass' },
      { minPct: 0, label: 'E', point: 'Needs Work', description: 'Needs Improvement' },
    ],
  },
  {
    key: 'caps_za',
    name: 'CAPS (South Africa)',
    subtitle: 'DBE National Curriculum Statement · NSC Levels 1–7',
    weightLabel1: 'SBA Task (25)',
    weightMax1: 25,
    weightLabel2: 'Test (25)',
    weightMax2: 25,
    weightLabel3: 'PAT / Prac (10)',
    weightMax3: 10,
    weightLabel4: 'Exam (40)',
    weightMax4: 40,
    passPct: 40,
    termOptions: ['Term 1 (SA)', 'Term 2 (SA)', 'Term 3 (SA)', 'Term 4 Final (NSC)'],
    gradeBands: [
      { minPct: 80, label: 'Level 7 (A)', point: '7', description: 'Outstanding Achievement' },
      { minPct: 70, label: 'Level 6 (B)', point: '6', description: 'Meritorious Achievement' },
      { minPct: 60, label: 'Level 5 (C)', point: '5', description: 'Substantial Achievement' },
      { minPct: 50, label: 'Level 4 (D)', point: '4', description: 'Adequate Achievement' },
      { minPct: 40, label: 'Level 3 (E)', point: '3', description: 'Moderate Achievement' },
      { minPct: 30, label: 'Level 2 (F)', point: '2', description: 'Elementary Achievement' },
      { minPct: 0, label: 'Level 1 (G)', point: '1', description: 'Not Achieved' },
    ],
  },
  {
    key: 'ieb_za',
    name: 'IEB (South Africa)',
    subtitle: 'Independent Examinations Board · Portfolio & Final Assessment',
    weightLabel1: 'SBA / Cass (25)',
    weightMax1: 25,
    weightLabel2: 'Orals / Prac (25)',
    weightMax2: 25,
    weightLabel3: 'Portfolio (10)',
    weightMax3: 10,
    weightLabel4: 'Exam (40)',
    weightMax4: 40,
    passPct: 40,
    termOptions: ['Term 1 (IEB)', 'Term 2 (IEB)', 'Term 3 (IEB)', 'Preliminary', 'Final Matric'],
    gradeBands: [
      { minPct: 80, label: 'A (Distinction)', point: '7', description: 'Distinction' },
      { minPct: 70, label: 'B (Merit)', point: '6', description: 'Meritorious' },
      { minPct: 60, label: 'C (Credit)', point: '5', description: 'Substantial' },
      { minPct: 50, label: 'D (Adequate)', point: '4', description: 'Adequate' },
      { minPct: 40, label: 'E (Pass)', point: '3', description: 'Moderate' },
      { minPct: 30, label: 'F (Elementary)', point: '2', description: 'Elementary' },
      { minPct: 0, label: 'G (Fail)', point: '1', description: 'Not Achieved' },
    ],
  },
  {
    key: 'custom',
    name: 'Custom Framework',
    subtitle: 'School-defined grading scale, weights, and assessment labels',
    weightLabel1: 'Component 1',
    weightMax1: 20,
    weightLabel2: 'Component 2',
    weightMax2: 20,
    weightLabel3: 'Component 3',
    weightMax3: 10,
    weightLabel4: 'Final Exam',
    weightMax4: 50,
    passPct: 50,
    termOptions: ['Term 1', 'Term 2', 'Term 3', 'Term 4'],
    gradeBands: [
      { minPct: 85, label: 'A+', point: '4.0', description: 'Exceptional' },
      { minPct: 70, label: 'A', point: '3.5', description: 'Proficient' },
      { minPct: 55, label: 'B', point: '3.0', description: 'Developing' },
      { minPct: 45, label: 'C', point: '2.0', description: 'Satisfactory' },
      { minPct: 0, label: 'F', point: '0.0', description: 'Support Needed' },
    ],
  },
];

export function resolveFramework(
  frameworks: CurriculumFrameworkConfig[] | undefined,
  key: EducationFrameworkKey | undefined
): CurriculumFrameworkConfig {
  const list = frameworks && frameworks.length > 0 ? frameworks : DEFAULT_CURRICULUM_FRAMEWORKS;
  return list.find((f) => f.key === key) || list[0] || DEFAULT_CURRICULUM_FRAMEWORKS[0];
}

export function calculateFrameworkGrade(
  percentage: number,
  framework: CurriculumFrameworkConfig
): { grade: string; gradePoint: string; description: string; passed: boolean } {
  const sorted = [...framework.gradeBands].sort((a, b) => b.minPct - a.minPct);
  const match = sorted.find((b) => percentage >= b.minPct) || sorted[sorted.length - 1];
  return {
    grade: match?.label || 'N/A',
    gradePoint: match?.point || '0',
    description: match?.description || '',
    passed: percentage >= framework.passPct,
  };
}

export interface SignupPaymentComputation {
  subscriptionStatus: 'active' | 'trial' | 'pending_payment';
  lastPaymentAmountZar: number;
  paymentMethod: 'online' | 'trial' | 'offline_eft' | 'offline_cash';
  lastPaymentRef: string;
  trialEndsAt?: string;
}

export function buildSchoolSignupPaymentState(params: {
  method: 'online' | 'trial' | 'offline_eft' | 'offline_cash';
  quotedTotalZar: number;
  trialDays?: number;
  offlineReference?: string;
  nowIso?: string;
  stamp?: string;
}): SignupPaymentComputation {
  const now = params.nowIso ? new Date(params.nowIso) : new Date();
  const stamp = params.stamp || now.getTime().toString(36).toUpperCase();

  if (params.method === 'trial') {
    const days = Math.max(1, params.trialDays || 14);
    const ends = new Date(now.getTime() + days * 24 * 60 * 60 * 1000).toISOString();
    return {
      subscriptionStatus: 'trial',
      lastPaymentAmountZar: 0,
      paymentMethod: 'trial',
      lastPaymentRef: `TRIAL-${stamp}`,
      trialEndsAt: ends,
    };
  }

  if (params.method === 'offline_eft' || params.method === 'offline_cash') {
    const prefix = params.method === 'offline_eft' ? 'EFT' : 'CASH';
    const ref = params.offlineReference?.trim() || `${prefix}-${stamp}`;
    return {
      subscriptionStatus: 'pending_payment',
      lastPaymentAmountZar: Math.max(0, params.quotedTotalZar),
      paymentMethod: params.method,
      lastPaymentRef: ref,
    };
  }

  return {
    subscriptionStatus: 'active',
    lastPaymentAmountZar: Math.max(0, params.quotedTotalZar),
    paymentMethod: 'online',
    lastPaymentRef: `PAY-${stamp}`,
  };
}

export function mergeAppCategories(
  customCategories: string[] | undefined,
  apps: SteamApp[]
): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  const pushUnique = (raw: string) => {
    const cleaned = raw.trim();
    if (!cleaned) return;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    out.push(cleaned);
  };
  for (const cat of DEFAULT_APP_CATEGORIES) pushUnique(cat);
  for (const cat of customCategories || []) pushUnique(cat);
  for (const app of apps) pushUnique(app.category);
  return out;
}

export interface TimetableConflict {
  day: string;
  time: string;
  kind: 'teacher' | 'room';
  resource: string;
  subjects: string[];
}

export function detectTimetableConflicts(entries: SmartTimetableEntry[]): TimetableConflict[] {
  const conflicts: TimetableConflict[] = [];
  const byDayTimeTeacher = new Map<string, SmartTimetableEntry[]>();
  const byDayTimeRoom = new Map<string, SmartTimetableEntry[]>();

  for (const entry of entries) {
    if (entry.type === 'Break') continue;
    const normalizedTime = entry.time.trim().toLowerCase();
    const teacherName = entry.teacher.trim().toLowerCase();
    const roomName = entry.room.trim().toLowerCase();

    if (teacherName && teacherName !== 'all staff' && teacherName !== 'homeroom') {
      const tk = `${entry.day}||${normalizedTime}||${teacherName}`;
      byDayTimeTeacher.set(tk, [...(byDayTimeTeacher.get(tk) || []), entry]);
    }
    if (roomName) {
      const rk = `${entry.day}||${normalizedTime}||${roomName}`;
      byDayTimeRoom.set(rk, [...(byDayTimeRoom.get(rk) || []), entry]);
    }
  }

  for (const [, list] of byDayTimeTeacher) {
    if (list.length > 1) {
      conflicts.push({
        day: list[0].day,
        time: list[0].time,
        kind: 'teacher',
        resource: list[0].teacher,
        subjects: list.map((e) => e.subject),
      });
    }
  }
  for (const [, list] of byDayTimeRoom) {
    if (list.length > 1) {
      conflicts.push({
        day: list[0].day,
        time: list[0].time,
        kind: 'room',
        resource: list[0].room,
        subjects: list.map((e) => e.subject),
      });
    }
  }
  return conflicts;
}

export const DEFAULT_SMART_TIMETABLES: SmartTimetableConfig[] = [
  {
    id: 'tt-grade-8a',
    cohortName: 'Grade 8A (Combined STEM)',
    termLabel: 'Term 1 · 2027',
    description: 'CAPS + STEAM Robotics integrated morning/afternoon rotation.',
    days: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
    updatedAt: '2026-12-20T08:00:00.000Z',
    entries: [
      { id: 's-m1', day: 'Monday', time: '08:00 - 08:50', subject: 'Mathematics (Algebra)', teacher: 'Mr. Sipho Dlamini', room: 'Room 102', type: 'Core' },
      { id: 's-m2', day: 'Monday', time: '08:55 - 09:45', subject: 'Robotics & STEAM Lab', teacher: 'Mrs. Linda Naidoo', room: 'Innovation Lab A', type: 'Lab' },
      { id: 's-m3', day: 'Monday', time: '09:50 - 10:40', subject: 'Natural Science', teacher: 'Dr. John Mokoena', room: 'Bio Lab', type: 'Core' },
      { id: 's-m4', day: 'Monday', time: '11:00 - 11:50', subject: 'English Home Language', teacher: 'Ms. Chloe van Wyk', room: 'Room 204', type: 'Core' },
      { id: 's-m5', day: 'Monday', time: '11:55 - 12:45', subject: 'Computer Coding (Python)', teacher: 'Ms. Chloe van Wyk', room: 'Tech Lab 1', type: 'Lab' },
      { id: 's-m6', day: 'Monday', time: '13:30 - 14:20', subject: 'Physical Education', teacher: 'Coach Mthembu', room: 'Sports Complex', type: 'Activity' },
      { id: 's-t1', day: 'Tuesday', time: '08:00 - 08:50', subject: 'Natural Science', teacher: 'Dr. John Mokoena', room: 'Bio Lab', type: 'Core' },
      { id: 's-t2', day: 'Tuesday', time: '08:55 - 09:45', subject: 'Mathematics (Geometry)', teacher: 'Mr. Sipho Dlamini', room: 'Room 102', type: 'Core' },
      { id: 's-t3', day: 'Tuesday', time: '09:50 - 10:40', subject: 'Design & Technology', teacher: 'Mrs. Linda Naidoo', room: 'Makerspace 2', type: 'Lab' },
      { id: 's-t4', day: 'Tuesday', time: '11:00 - 11:50', subject: 'Social Sciences', teacher: 'Mr. Ndlovu', room: 'Room 108', type: 'Core' },
      { id: 's-w1', day: 'Wednesday', time: '08:00 - 08:50', subject: 'Computer Coding', teacher: 'Ms. Chloe van Wyk', room: 'Tech Lab 1', type: 'Lab' },
      { id: 's-w2', day: 'Wednesday', time: '08:55 - 09:45', subject: 'Life Orientation (CAPS)', teacher: 'Mr. Khumalo', room: 'Room 105', type: 'Core' },
      { id: 's-w3', day: 'Wednesday', time: '11:00 - 11:50', subject: 'STEAM Innovation Project', teacher: 'Mrs. Linda Naidoo', room: 'Innovation Lab A', type: 'Lab' },
      { id: 's-th1', day: 'Thursday', time: '08:00 - 08:50', subject: 'English Literature', teacher: 'Ms. Chloe van Wyk', room: 'Room 204', type: 'Core' },
      { id: 's-th2', day: 'Thursday', time: '08:55 - 09:45', subject: 'Mathematics Problem Solving', teacher: 'Mr. Sipho Dlamini', room: 'Room 102', type: 'Core' },
      { id: 's-th3', day: 'Thursday', time: '11:00 - 11:50', subject: 'Robotics Workshop', teacher: 'Mrs. Linda Naidoo', room: 'Innovation Lab A', type: 'Lab' },
      { id: 's-f1', day: 'Friday', time: '08:00 - 08:50', subject: 'Mathematics Weekly Review', teacher: 'Mr. Sipho Dlamini', room: 'Room 102', type: 'Core' },
      { id: 's-f2', day: 'Friday', time: '08:55 - 09:45', subject: 'Coding Sprint & Showcases', teacher: 'Ms. Chloe van Wyk', room: 'Tech Lab 1', type: 'Lab' },
      { id: 's-f3', day: 'Friday', time: '11:55 - 12:45', subject: 'School Assembly & Merit Awards', teacher: 'All Staff', room: 'Great Hall', type: 'Activity' },
    ],
  },
  {
    id: 'tt-grade-10-fet',
    cohortName: 'Grade 10 (FET Physical Sciences)',
    termLabel: 'Term 1 · 2027',
    description: 'South African NSC/IEB senior phase sciences and IT stream.',
    days: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
    updatedAt: '2026-12-20T08:00:00.000Z',
    entries: [
      { id: 'f-m1', day: 'Monday', time: '08:00 - 08:55', subject: 'Physical Sciences (Physics)', teacher: 'Dr. John Mokoena', room: 'Physics Lab', type: 'Core' },
      { id: 'f-m2', day: 'Monday', time: '09:00 - 09:55', subject: 'Information Technology', teacher: 'Ms. Chloe van Wyk', room: 'Tech Lab 2', type: 'Lab' },
      { id: 'f-m3', day: 'Monday', time: '10:15 - 11:10', subject: 'Pure Mathematics', teacher: 'Mr. Sipho Dlamini', room: 'Room 201', type: 'Core' },
      { id: 'f-t1', day: 'Tuesday', time: '08:00 - 08:55', subject: 'Chemistry Practical', teacher: 'Dr. John Mokoena', room: 'Chemistry Lab', type: 'Lab' },
      { id: 'f-w1', day: 'Wednesday', time: '08:00 - 08:55', subject: 'English Home Language', teacher: 'Ms. Chloe van Wyk', room: 'Room 204', type: 'Core' },
      { id: 'f-th1', day: 'Thursday', time: '08:00 - 08:55', subject: 'Engineering Graphics & Design', teacher: 'Mrs. Linda Naidoo', room: 'CAD Lab', type: 'Lab' },
      { id: 'f-f1', day: 'Friday', time: '08:00 - 08:55', subject: 'Life Orientation', teacher: 'Mr. Khumalo', room: 'Room 105', type: 'Core' },
    ],
  },
];

export const DEFAULT_DIGITAL_BOOKS: DigitalBookItem[] = [
  {
    id: 'lib-1',
    title: 'Python for Young Innovators: Building Real-World Apps',
    author: 'Dr. Chloe van Wyk',
    category: 'Computer Science',
    pages: 142,
    format: 'Protected Reader',
    rating: 4.9,
    priceZar: 149,
    curriculumTag: 'CAPS IT / STEAM',
    description: 'Comprehensive curriculum guide covering loops, lists, dictionaries, API calls, and GUI development using Python.',
    chapters: [
      {
        id: 'ch-1',
        title: 'Chapter 1: Thinking Like a Programmer',
        pages: [
          'Every real-world app starts by breaking a large challenge into clear, testable steps. In Python, readable syntax helps young innovators move rapidly from idea to prototype.\n\nVariables store information such as a learner name, sensor reading, or quiz score. Choosing descriptive names makes your programs effortless for teammates to understand and debug.',
          'Control flow lets your program make decisions with if / elif / else statements. Combine conditions with logical operators (and, or, not) to respond cleanly to edge cases.\n\nPractice Prompt: Write a temperature check script that turns on a cooling fan above 28°C and displays a calm green status otherwise.',
        ],
      },
      {
        id: 'ch-2',
        title: 'Chapter 2: Loops, Lists & Sensor Data',
        pages: [
          'Lists hold ordered sequences of items — perfect for storing daily weather logs, bus stop coordinates, or scores across multiple Robotics lab trials.\n\nUse a for-loop when you know how many items you are processing, and a while-loop when waiting for a sensor threshold or user action.',
          'Checkpoint Challenge: Calculate the average of five ultrasonic distance measurements stored in a Python list, ignoring any negative error values.',
        ],
      },
    ],
  },
  {
    id: 'lib-2',
    title: 'CAPS Grade 8 & 9 Natural Sciences Study Guide',
    author: 'SA Curriculum Editorial Team',
    category: 'Science',
    pages: 88,
    format: 'Protected Reader',
    rating: 4.8,
    priceZar: 0,
    isFree: true,
    curriculumTag: 'CAPS South Africa',
    description: 'Term 1 to Term 4 consolidated South African CAPS review with worked examples, diagrams, and exam revision checkpoints.',
    chapters: [
      {
        id: 'ch-1',
        title: 'Strand 1: Life & Living — Photosynthesis & Ecosystems',
        pages: [
          'Green plants transform sunlight, carbon dioxide, and water into glucose and oxygen. This process sustains food webs across every South African biome, from the Fynbos of the Western Cape to the Lowveld savanna.\n\nKey Equation: 6CO₂ + 6H₂O + Light Energy → C₆H₁₂O₆ + 6O₂.',
          'Conservation Focus: Explain how removing a top predator changes herbivore populations and soil erosion rates in a protected reserve.',
        ],
      },
      {
        id: 'ch-2',
        title: 'Strand 2: Matter & Materials — Periodic Table Essentials',
        pages: [
          'Elements are arranged by atomic number. Metals on the left conduct electricity and heat, non-metals on the right form covalent molecules, and metalloids bridge the two groups.\n\nRemember: Group 1 alkali metals react vigorously with water, whereas Group 18 noble gases are stable and unreactive.',
        ],
      },
    ],
  },
  {
    id: 'lib-3',
    title: 'Robotics & Microcontroller Circuits with Arduino',
    author: 'STEAM Curriculum Lab',
    category: 'Robotics',
    pages: 110,
    format: 'Protected Reader',
    rating: 4.9,
    priceZar: 179,
    curriculumTag: 'IEB / Robotics',
    description: 'Step-by-step schematics for breadboard wiring, ultrasonic sensor distance measuring, and autonomous rover motor shields.',
    chapters: [
      {
        id: 'ch-1',
        title: 'Module 1: Breadboards, Ohm’s Law & Safe Wiring',
        pages: [
          'Ohm’s Law (V = I × R) protects delicate LEDs and microcontrollers from over-current damage. Always wire a 220Ω resistor in series with standard 5mm LEDs.\n\nPower rails run horizontally along the edges of a solderless breadboard, while terminal strips connect vertically in groups of five.',
        ],
      },
      {
        id: 'ch-2',
        title: 'Module 2: Ultrasonic Obstacle Avoidance',
        pages: [
          'The HC-SR04 sensor emits a short ultrasonic pulse and measures the echo return time. Distance (cm) ≈ duration_microseconds × 0.0343 / 2.\n\nPair two DC motors with an L298N driver board so your rover pivots smoothly whenever an obstacle comes within 20 cm.',
        ],
      },
    ],
  },
  {
    id: 'lib-4',
    title: 'CBSE & NSC Mathematics Exemplar: Algebra & Geometry',
    author: 'Joint Board Council',
    category: 'Mathematics',
    pages: 215,
    format: 'Protected Reader',
    rating: 4.7,
    priceZar: 129,
    curriculumTag: 'CBSE / CAPS NSC',
    description: 'Exemplar problem sets covering quadratic equations, trigonometry, Euclidean geometry proofs, and probability.',
    chapters: [
      {
        id: 'ch-1',
        title: 'Unit 1: Quadratic Equations & Discriminants',
        pages: [
          'Every quadratic equation takes the standard form ax² + bx + c = 0 (a ≠ 0). Its discriminant Δ = b² − 4ac tells you whether the equation has two distinct real roots (Δ > 0), one repeated real root (Δ = 0), or no real roots (Δ < 0).',
          'Worked Example: Solve x² − 5x + 6 = 0 by factoring into (x − 2)(x − 3) = 0, yielding x = 2 or x = 3. Verify both solutions by substituting back into the original equation.',
        ],
      },
      {
        id: 'ch-2',
        title: 'Unit 2: Euclidean Proofs & Parallel Lines',
        pages: [
          'Always state the geometric reason beside each step of a proof (e.g., corresponding angles equal, alternate interior angles equal, angles in a triangle sum to 180°). Clear reasoning earns full marks in both CBSE and South African NSC exams.',
        ],
      },
    ],
  },
];

/** Strict enforcement: books can ONLY be opened in the Book Reader when bought or borrowed. */
export function canUserReadBook(access: BookAccessRecord | undefined | null): boolean {
  if (!access) return false;
  if (access.accessType === 'bought') return true;
  if (access.accessType === 'borrowed') {
    if (!access.dueDate) return true;
    return new Date(access.dueDate).getTime() >= Date.now() - 24 * 60 * 60 * 1000;
  }
  return false;
}

export function computeBookProgressPct(
  book: DigitalBookItem,
  chapterIdx: number,
  pageIdx: number
): number {
  const totalPages = book.chapters.reduce((sum, ch) => sum + Math.max(1, ch.pages.length), 0);
  if (totalPages === 0) return 0;
  let passed = 0;
  for (let c = 0; c < Math.min(chapterIdx, book.chapters.length); c++) {
    passed += Math.max(1, book.chapters[c].pages.length);
  }
  const currentPos = Math.min(totalPages, passed + pageIdx + 1);
  return Math.round((currentPos / totalPages) * 100);
}

export function applySidebarNavOverrides(
  sections: NavSection[],
  overrides: Partial<Record<NavSection, SidebarNavOverride>> | undefined,
  isAdmin: boolean
): NavSection[] {
  if (!overrides) return sections;
  const visible = sections.filter((key) => {
    const ov = overrides[key];
    if (!ov?.hidden) return true;
    // Never let admins lock themselves out of settings
    if (isAdmin && key === 'settings') return true;
    return false;
  });
  return [...visible].sort((a, b) => {
    const oa = overrides[a]?.order ?? sections.indexOf(a);
    const ob = overrides[b]?.order ?? sections.indexOf(b);
    return oa - ob;
  });
}

export interface ResolvedDropdownOption {
  value: string;
  label: string;
  isCustom: boolean;
}

export function resolveDropdownOptions(
  defaultValues: string[],
  override?: {
    renamedItems?: Record<string, string>;
    customItems?: string[];
    hiddenItems?: string[];
  }
): ResolvedDropdownOption[] {
  const hidden = new Set((override?.hiddenItems || []).map((v) => v.toLowerCase()));
  const renamed = override?.renamedItems || {};
  const seen = new Set<string>();
  const out: ResolvedDropdownOption[] = [];

  for (const val of defaultValues) {
    if (hidden.has(val.toLowerCase())) continue;
    const key = val.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      value: val,
      label: renamed[val]?.trim() || val,
      isCustom: false,
    });
  }

  for (const custom of override?.customItems || []) {
    const trimmed = custom.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key) || hidden.has(key)) continue;
    seen.add(key);
    out.push({
      value: trimmed,
      label: renamed[trimmed]?.trim() || trimmed,
      isCustom: true,
    });
  }

  return out;
}

export const SHARED_DROPDOWN_KEYS = new Set<string>([
  'regions',
  'courses',
  'frameworks',
  'terms',
  'slot_types',
  'days',
  'statuses',
  'fare_types',
  'levels',
  'content_kinds',
  'record_types',
  'field_types',
]);

export const PAGE_DEFAULT_DROPDOWNS: Partial<
  Record<NavSection, Array<{ key: string; label: string; items: string[] }>>
> = {
  hub: [{ key: 'categories', label: 'App Categories Dropdown', items: [...DEFAULT_APP_CATEGORIES] }],
  cbse_exams: [
    { key: 'frameworks', label: 'Curriculum Frameworks', items: ['CBSE (India)', 'CAPS (South Africa)', 'IEB (South Africa)', 'Custom Framework'] },
    { key: 'terms', label: 'Exam Terms', items: ['Term 1', 'Term 2', 'Term 3', 'Term 4 Final'] },
  ],
  report_cards: [
    { key: 'frameworks', label: 'Education Framework', items: ['CBSE (India)', 'CAPS (South Africa)', 'IEB (South Africa)', 'Custom Framework'] },
    { key: 'terms', label: 'Report Terms', items: ['Term 1 (2026)', 'Term 2 (2026)', 'Term 3 (2026)', 'Final Year Summary 2026'] },
  ],
  smart_timetable: [
    { key: 'slot_types', label: 'Slot Category Dropdown', items: ['Core', 'Lab', 'Activity', 'Break'] },
    { key: 'days', label: 'Schedule Days', items: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] },
  ],
  digital_library: [
    { key: 'categories', label: 'Book Categories Filter', items: ['Computer Science', 'Science', 'Robotics', 'Mathematics'] },
  ],
  forms: [{ key: 'field_types', label: 'Form Field Types', items: ['Short Text', 'Email', 'Phone / WhatsApp', 'Long Text', 'Dropdown Select', 'Consent Checkbox', '1–5 Rating'] }],
  behaviour: [{ key: 'record_types', label: 'Behaviour Record Types', items: ['Merit', 'Issue', 'Commendation', 'Follow-up'] }],
  transport_tracker: [{ key: 'fare_types', label: 'Bus Fare Plans', items: ['Monthly Return', 'One-Way Morning', 'Per-Trip Flexible'] }],
  content: [
    { key: 'regions', label: 'Regions (Global)', items: ['Gauteng North', 'Limpopo', 'Western Cape', 'KwaZulu-Natal'] },
    { key: 'courses', label: 'Courses (Global)', items: ['Coding Foundations', 'Robotics 1', 'AI Explorers', 'Web Design'] },
    { key: 'content_kinds', label: 'Content Types', items: ['Lesson', 'Video', 'Worksheet', 'Guide'] },
  ],
  courses: [
    { key: 'courses', label: 'Courses (Global)', items: ['Coding Foundations', 'Robotics 1', 'AI Explorers', 'Web Design'] },
    { key: 'levels', label: 'Course Levels', items: ['Beginner', 'Intermediate', 'Advanced'] },
  ],
  users: [
    { key: 'regions', label: 'Regions (Global)', items: ['Gauteng North', 'Limpopo', 'Western Cape', 'KwaZulu-Natal'] },
    { key: 'courses', label: 'Courses (Global)', items: ['Coding Foundations', 'Robotics 1', 'AI Explorers', 'Web Design'] },
    { key: 'statuses', label: 'Account Statuses', items: ['Active', 'Suspended', 'Pending Verification'] },
  ],
  notifications: [
    { key: 'regions', label: 'Regions (Global)', items: ['Gauteng North', 'Limpopo', 'Western Cape', 'KwaZulu-Natal'] },
  ],
  analytics: [
    { key: 'regions', label: 'Regions (Global)', items: ['Gauteng North', 'Limpopo', 'Western Cape', 'KwaZulu-Natal'] },
  ],
  branches: [
    { key: 'regions', label: 'Regions (Global)', items: ['Gauteng North', 'Limpopo', 'Western Cape', 'KwaZulu-Natal'] },
  ],
  school_portal: [
    { key: 'regions', label: 'Regions (Global)', items: ['Gauteng North', 'Limpopo', 'Western Cape', 'KwaZulu-Natal'] },
  ],
  profile: [
    { key: 'regions', label: 'Regions (Global)', items: ['Gauteng North', 'Limpopo', 'Western Cape', 'KwaZulu-Natal'] },
  ],
  settings: [
    { key: 'regions', label: 'Regions (Global)', items: ['Gauteng North', 'Limpopo', 'Western Cape', 'KwaZulu-Natal'] },
    { key: 'courses', label: 'Courses (Global)', items: ['Coding Foundations', 'Robotics 1', 'AI Explorers', 'Web Design'] },
  ],
  billing: [
    { key: 'courses', label: 'Courses (Global)', items: ['Coding Foundations', 'Robotics 1', 'AI Explorers', 'Web Design'] },
    { key: 'statuses', label: 'Invoice Statuses', items: ['Paid', 'Pending', 'Overdue'] },
  ],
};

function normalizeSharedKey(rawKey: string, groupLabel?: string): string {
  const k = rawKey.trim().toLowerCase();
  const label = (groupLabel || '').trim().toLowerCase();
  if (k === 'region' || k === 'regions' || k === 'province' || k === 'provinces' || /\b(region|province)s?\b/.test(label)) {
    return 'regions';
  }
  if (k === 'course' || k === 'courses' || /\bcourses?\b/.test(label)) {
    return 'courses';
  }
  if (k === 'framework' || k === 'frameworks') return 'frameworks';
  if (k === 'term' || k === 'terms') return 'terms';
  return rawKey;
}

function applyResolvedStringList(
  baseList: string[],
  override?: {
    renamedItems?: Record<string, string>;
    customItems?: string[];
    hiddenItems?: string[];
  }
): string[] {
  const opts = resolveDropdownOptions(baseList, override);
  const seen = new Set<string>();
  const out: string[] = [];
  for (const opt of opts) {
    const label = opt.label.trim();
    if (!label) continue;
    const key = label.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(label);
  }
  return out;
}

/**
 * Propagates dropdown edits made on a single page across the entire web app:
 * - Regions edits update `customRegions` and every page with a `regions` selector.
 * - Courses edits update `customCourses` and every page with a `courses` selector.
 * - Hub Categories edits update `customAppCategories`.
 * - Shared dropdown keys (frameworks, terms, statuses, slot_types, etc.) mirror across
 *   all pages declaring or customizing that same key.
 */
export function propagateGlobalOptionChanges<
  T extends {
    customRegions?: string[];
    customCourses?: string[];
    customAppCategories?: string[];
    pageDropdownOverrides?: Partial<
      Record<
        NavSection,
        Record<
          string,
          {
            groupLabel?: string;
            renamedItems?: Record<string, string>;
            customItems?: string[];
            hiddenItems?: string[];
          }
        >
      >
    >;
  },
>(
  siteConfig: T,
  sourceSection: NavSection,
  sectionDropdowns: Record<
    string,
    {
      groupLabel?: string;
      renamedItems?: Record<string, string>;
      customItems?: string[];
      hiddenItems?: string[];
    }
  >
): {
  nextDropdownOverrides: NonNullable<T['pageDropdownOverrides']>;
  nextCustomRegions?: string[];
  nextCustomCourses?: string[];
  nextCustomAppCategories?: string[];
} {
  const nextOverrides: NonNullable<T['pageDropdownOverrides']> = JSON.parse(
    JSON.stringify(siteConfig.pageDropdownOverrides || {})
  );
  nextOverrides[sourceSection] = JSON.parse(JSON.stringify(sectionDropdowns));

  let nextCustomRegions = siteConfig.customRegions ? [...siteConfig.customRegions] : undefined;
  let nextCustomCourses = siteConfig.customCourses ? [...siteConfig.customCourses] : undefined;
  let nextCustomAppCategories = siteConfig.customAppCategories
    ? [...siteConfig.customAppCategories]
    : undefined;

  const mirrorToAllMatchingSections = (
    sharedKey: string,
    groupOverride: {
      groupLabel?: string;
      renamedItems?: Record<string, string>;
      customItems?: string[];
      hiddenItems?: string[];
    }
  ) => {
    const targetSections = new Set<NavSection>();
    for (const [sec, groups] of Object.entries(PAGE_DEFAULT_DROPDOWNS)) {
      if ((groups || []).some((g) => g.key === sharedKey)) {
        targetSections.add(sec as NavSection);
      }
    }
    for (const [sec, secMap] of Object.entries(nextOverrides)) {
      if (secMap && Object.prototype.hasOwnProperty.call(secMap, sharedKey)) {
        targetSections.add(sec as NavSection);
      }
    }
    for (const sec of targetSections) {
      if (sec === sourceSection) continue;
      nextOverrides[sec] = {
        ...(nextOverrides[sec] || {}),
        [sharedKey]: JSON.parse(JSON.stringify(groupOverride)),
      };
    }
  };

  for (const [rawKey, ov] of Object.entries(sectionDropdowns)) {
    const canonical = normalizeSharedKey(rawKey, ov?.groupLabel);
    if (canonical === 'regions') {
      const baseRegions =
        siteConfig.customRegions && siteConfig.customRegions.length > 0
          ? siteConfig.customRegions
          : ['Gauteng North', 'Limpopo', 'Western Cape', 'KwaZulu-Natal'];
      const merged = applyResolvedStringList(baseRegions, ov).filter(
        (r) => r !== 'All Regions'
      );
      if (merged.length > 0) {
        nextCustomRegions = merged;
      }
      // Clear stale hidden/renamed deltas after materializing into customRegions
      const cleanMirror = {
        groupLabel: ov.groupLabel || 'Regions (Global)',
        renamedItems: {},
        hiddenItems: [],
        customItems: [],
      };
      nextOverrides[sourceSection]![rawKey] = cleanMirror;
      mirrorToAllMatchingSections('regions', cleanMirror);
      continue;
    }

    if (canonical === 'courses') {
      const baseCourses =
        siteConfig.customCourses && siteConfig.customCourses.length > 0
          ? siteConfig.customCourses
          : ['Coding Foundations', 'Robotics 1', 'AI Explorers', 'Web Design'];
      const merged = applyResolvedStringList(baseCourses, ov);
      if (merged.length > 0) {
        nextCustomCourses = merged;
      }
      const cleanMirror = {
        groupLabel: ov.groupLabel || 'Courses (Global)',
        renamedItems: {},
        hiddenItems: [],
        customItems: [],
      };
      nextOverrides[sourceSection]![rawKey] = cleanMirror;
      mirrorToAllMatchingSections('courses', cleanMirror);
      continue;
    }

    if (sourceSection === 'hub' && rawKey === 'categories') {
      const customs = (ov.customItems || []).map((s) => s.trim()).filter(Boolean);
      const hiddenLower = new Set((ov.hiddenItems || []).map((s) => s.toLowerCase()));
      const existing = (siteConfig.customAppCategories || []).filter(
        (c) => !hiddenLower.has(c.toLowerCase())
      );
      const seen = new Set<string>();
      const out: string[] = [];
      for (const c of [...existing, ...customs]) {
        const k = c.toLowerCase();
        if (seen.has(k)) continue;
        seen.add(k);
        out.push(c);
      }
      nextCustomAppCategories = out;
      continue;
    }

    if (SHARED_DROPDOWN_KEYS.has(canonical)) {
      mirrorToAllMatchingSections(canonical, ov);
    }
  }

  return {
    nextDropdownOverrides: nextOverrides,
    nextCustomRegions,
    nextCustomCourses,
    nextCustomAppCategories,
  };
}

/** Ensures any global region change (e.g. Admin Settings or Branches) clears stale overrides everywhere. */
export function syncGlobalListToOverrides<
  T extends {
    pageDropdownOverrides?: Partial<
      Record<
        NavSection,
        Record<
          string,
          {
            groupLabel?: string;
            renamedItems?: Record<string, string>;
            customItems?: string[];
            hiddenItems?: string[];
          }
        >
      >
    >;
  },
>(siteConfig: T, key: 'regions' | 'courses'): T['pageDropdownOverrides'] {
  if (!siteConfig.pageDropdownOverrides) return siteConfig.pageDropdownOverrides;
  const next: NonNullable<T['pageDropdownOverrides']> = JSON.parse(
    JSON.stringify(siteConfig.pageDropdownOverrides)
  );
  for (const secMap of Object.values(next)) {
    if (secMap && secMap[key]) {
      secMap[key] = {
        ...secMap[key],
        renamedItems: {},
        hiddenItems: [],
        customItems: [],
      };
    }
  }
  return next;
}


