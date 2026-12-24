import React, { useState } from 'react';
import {
  GraduationCap,
  Heart,
  Search,
  Filter,
  Calendar,
  Clock,
  Star,
  ShieldCheck,
  CheckCircle2,
  DollarSign,
  Users,
  Video,
  Award,
  BookOpen,
  Dumbbell,
  Sparkles,
  Plus,
} from 'lucide-react';
import type { UserRecord, SchoolOrganization } from '../types/steamhub';
import { detectChatContactInfo } from '../utils/chatSecurity';

interface TutorMarketplaceViewProps {
  activeUser: UserRecord | null;
  activeSchool: SchoolOrganization | null;
}

export type TutorCategory =
  | 'All'
  | 'Academic Tutoring'
  | 'Teacher Coaching'
  | 'Sports & PET Coaches'
  | 'Peer Student Tutors'
  | 'Big Brother / Big Sister (Charity)';

export interface TutorProfile {
  id: string;
  name: string;
  roleBadge: string;
  category: TutorCategory;
  hourlyRateZar: number;
  isVolunteer: boolean;
  rating: number;
  reviewsCount: number;
  avatar: string;
  specialties: string[];
  bio: string;
  institution: string;
  verifiedPoliceClearance: boolean;
}

export const TutorMarketplaceView: React.FC<TutorMarketplaceViewProps> = ({
  activeUser,
  activeSchool,
}) => {
  const [activeTab, setActiveTab] = useState<'browse' | 'charity' | 'register'>('browse');
  const [selectedCategory, setSelectedCategory] = useState<TutorCategory>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTutor, setSelectedTutor] = useState<TutorProfile | null>(null);
  const [bookingDate, setBookingDate] = useState('2026-01-12');
  const [bookingTime, setBookingTime] = useState('15:30');
  const [bookingCallType, setBookingCallType] = useState<'google_meet' | 'zoom' | 'campus'>('google_meet');
  const [bookingNotice, setBookingNotice] = useState<string | null>(null);

  // Registration Form State
  const [regName, setRegName] = useState(activeUser?.displayName || '');
  const [regRole, setRegRole] = useState('Fresh B.Ed Graduate');
  const [regCategory, setRegCategory] = useState<TutorCategory>('Academic Tutoring');
  const [regRate, setRegRate] = useState('150');
  const [regSpecialties, setRegSpecialties] = useState('Mathematics & Physical Science');
  const [regBio, setRegBio] = useState(
    'Passionate about empowering young learners with tailored problem-solving strategies and interactive practice.'
  );
  const [regIsVolunteer, setRegIsVolunteer] = useState(false);
  const [regNotice, setRegNotice] = useState<string | null>(null);

  const [tutors, setTutors] = useState<TutorProfile[]>([
    {
      id: 'tut-1',
      name: 'Nolwazi Mthembu, B.Ed',
      roleBadge: 'Fresh College Graduate Teacher',
      category: 'Academic Tutoring',
      hourlyRateZar: 140,
      isVolunteer: false,
      rating: 5.0,
      reviewsCount: 38,
      avatar: '👩🏾‍🏫',
      specialties: ['Grade 8–10 Mathematics', 'Exam Prep', 'Algebra & Geometry'],
      bio: 'Recent University of Pretoria B.Ed graduate looking to assist high school learners build strong math foundations.',
      institution: 'University of Pretoria (Class of 2026)',
      verifiedPoliceClearance: true,
    },
    {
      id: 'tut-2',
      name: 'Michael Sithole',
      roleBadge: 'Senior Science Educator & Coach',
      category: 'Teacher Coaching',
      hourlyRateZar: 220,
      isVolunteer: false,
      rating: 4.9,
      reviewsCount: 45,
      avatar: '👨🏾‍🏫',
      specialties: ['Classroom Management Techniques', 'Inquiry-Based Lab Setup', 'STEAM Lesson Delivery'],
      bio: '12-year physics teacher mentoring novice educators and student teachers to master engaging classroom experiments.',
      institution: 'Gauteng Department of Education Lead Mentor',
      verifiedPoliceClearance: true,
    },
    {
      id: 'tut-3',
      name: 'Coach Sipho Khumalo',
      roleBadge: 'Certified Athletics & PET Trainer',
      category: 'Sports & PET Coaches',
      hourlyRateZar: 160,
      isVolunteer: false,
      rating: 4.9,
      reviewsCount: 29,
      avatar: '🏃🏾‍♂️',
      specialties: ['Sprint Mechanics', 'Soccer Conditioning', 'Youth Agility & Fitness'],
      bio: 'Physical Education specialist helping students develop discipline, cardiovascular fitness, and track skills.',
      institution: 'SA Athletics Coach License Level 2',
      verifiedPoliceClearance: true,
    },
    {
      id: 'tut-4',
      name: 'Kagiso Dlamini (Honor Student)',
      roleBadge: 'Grade 12 Peer Tutor',
      category: 'Peer Student Tutors',
      hourlyRateZar: 90,
      isVolunteer: false,
      rating: 4.8,
      reviewsCount: 22,
      avatar: '👨🏾‍🎓',
      specialties: ['Python Basics', 'Grade 8 Natural Science', 'Coding Projects'],
      bio: 'Top coding and robotics student offering friendly peer tutoring and homework reviews after school hours.',
      institution: 'SteamHub North Campus (94% Academic Average)',
      verifiedPoliceClearance: true,
    },
    {
      id: 'tut-5',
      name: 'Sister Grace Nkosi',
      roleBadge: 'Big Sister Charity Volunteer',
      category: 'Big Brother / Big Sister (Charity)',
      hourlyRateZar: 0,
      isVolunteer: true,
      rating: 5.0,
      reviewsCount: 64,
      avatar: '💖',
      specialties: ['Foster Child Mentorship', 'Virtual Reading Buddy', 'Moral & Spiritual Encouragement'],
      bio: 'Dedicated volunteer dedicating free time to mentor foster care children, assist with reading, and provide loving support.',
      institution: 'Hope & Light Foster Children Charity Network',
      verifiedPoliceClearance: true,
    },
    {
      id: 'tut-6',
      name: 'Dr. Brandon Jacobs',
      roleBadge: 'Big Brother Charity Mentor',
      category: 'Big Brother / Big Sister (Charity)',
      hourlyRateZar: 0,
      isVolunteer: true,
      rating: 5.0,
      reviewsCount: 52,
      avatar: '🤝',
      specialties: ['Homework Assistance', 'Life Skills & Character', 'Foster Care Math Mentoring'],
      bio: 'Community volunteer offering weekly virtual mentoring calls to foster youth to inspire academic ambition and hope.',
      institution: 'Hands of Compassion Foster Care Foundation',
      verifiedPoliceClearance: true,
    },
  ]);

  const categories: TutorCategory[] = [
    'All',
    'Academic Tutoring',
    'Teacher Coaching',
    'Sports & PET Coaches',
    'Peer Student Tutors',
    'Big Brother / Big Sister (Charity)',
  ];

  const filteredTutors = tutors.filter((t) => {
    const matchesCat = selectedCategory === 'All' || t.category === selectedCategory;
    const matchesSearch =
      t.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.specialties.some((s) => s.toLowerCase().includes(searchQuery.toLowerCase())) ||
      t.bio.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCat && matchesSearch;
  });

  const handleBookingConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTutor) return;
    setBookingNotice(
      `Session booked successfully with ${selectedTutor.name} for ${bookingDate} at ${bookingTime} via ${bookingCallType === 'google_meet' ? 'Google Meet' : bookingCallType === 'zoom' ? 'Zoom' : 'On-Campus'} (${selectedTutor.isVolunteer ? 'Free Charity Session' : `R${selectedTutor.hourlyRateZar}/hr`})!`
    );
    setSelectedTutor(null);
  };

  const handleRegisterTutor = (e: React.FormEvent) => {
    e.preventDefault();
    if (!regName.trim()) return;
    const pii = detectChatContactInfo(`${regBio}\n${regSpecialties}`);
    if (pii.blocked) {
      setRegNotice(
        `Safeguarding policy: ${pii.reasons[0]} Remove personal contact details from your tutor bio.`
      );
      return;
    }
    const newTutor: TutorProfile = {
      id: `tut-${Date.now()}`,
      name: regName.trim(),
      roleBadge: regRole,
      category: regCategory,
      hourlyRateZar: regIsVolunteer ? 0 : Number(regRate) || 120,
      isVolunteer: regIsVolunteer,
      rating: 5.0,
      reviewsCount: 1,
      avatar: regIsVolunteer ? '💖' : '👨🏾‍🏫',
      specialties: regSpecialties.split(',').map((s) => s.trim()).filter(Boolean),
      bio: regBio.trim(),
      institution: `${activeSchool?.name || 'SteamHub Campus'} Verified`,
      verifiedPoliceClearance: true,
    };

    setTutors([newTutor, ...tutors]);
    setRegNotice(
      `Congratulations ${regName}! Your profile has been listed on the marketplace as a verified ${regCategory} ${regIsVolunteer ? 'Volunteer' : 'Tutor'}.`
    );
    setActiveTab('browse');
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <GraduationCap className="w-6 h-6 text-[#3B5BDB]" aria-hidden="true" />
            Tutors, Coaches &amp; Big Brother/Sister Charity Network
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Connect learners with fresh graduate teachers, student teachers, teacher coaches, PET trainers, and Big Brother/Sister volunteers for foster care children at {activeSchool?.name || 'SteamHub'}.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('register')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-3.5 py-2 text-xs font-semibold cursor-pointer shadow-xs"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            Sign Up as Tutor or Volunteer
          </button>
        </div>
      </div>

      <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/30 px-4 py-3 text-xs text-emerald-900 dark:text-emerald-200 flex items-start gap-2.5">
        <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
        <span>
          <strong>Tutor safeguarding active:</strong> Tutors and volunteers may only message learners or classes explicitly allocated to them via Messages, and phone number or email sharing is strictly prohibited.
        </span>
      </div>

      {bookingNotice && (
        <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 p-4 text-xs text-emerald-800 dark:text-emerald-300 flex items-center gap-2.5">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
          <span className="font-medium">{bookingNotice}</span>
        </div>
      )}

      {regNotice && (
        <div className="rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 p-4 text-xs text-blue-800 dark:text-blue-300 flex items-center gap-2.5">
          <Sparkles className="w-4 h-4 text-[#3B5BDB] shrink-0" aria-hidden="true" />
          <span className="font-medium">{regNotice}</span>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex border-b border-slate-200 dark:border-slate-800 gap-6">
        <button
          type="button"
          onClick={() => setActiveTab('browse')}
          className={`pb-3 text-xs font-semibold cursor-pointer border-b-2 transition-colors flex items-center gap-1.5 ${
            activeTab === 'browse'
              ? 'border-[#3B5BDB] text-[#3B5BDB] dark:text-[#7493FF]'
              : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <Search className="w-3.5 h-3.5" aria-hidden="true" />
          Browse Tutors &amp; Coaches ({tutors.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('charity')}
          className={`pb-3 text-xs font-semibold cursor-pointer border-b-2 transition-colors flex items-center gap-1.5 ${
            activeTab === 'charity'
              ? 'border-rose-500 text-rose-600 dark:text-rose-400'
              : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <Heart className="w-3.5 h-3.5 text-rose-500" aria-hidden="true" />
          Big Brother &amp; Big Sister Charity Hub (Foster Care)
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('register')}
          className={`pb-3 text-xs font-semibold cursor-pointer border-b-2 transition-colors flex items-center gap-1.5 ${
            activeTab === 'register'
              ? 'border-[#3B5BDB] text-[#3B5BDB] dark:text-[#7493FF]'
              : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <Award className="w-3.5 h-3.5" aria-hidden="true" />
          Become a Tutor or Charity Volunteer
        </button>
      </div>

      {/* Tab 1: Browse Tutors */}
      {activeTab === 'browse' && (
        <div className="space-y-6">
          {/* Filters & Search */}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-4 shadow-xs">
            <div className="relative flex-1 min-w-[240px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" aria-hidden="true" />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by subject, coach, or volunteer specialty…"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 pl-9 pr-3 py-1.5 text-xs text-slate-900 dark:text-slate-100"
              />
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                    selectedCategory === cat
                      ? cat.includes('Charity')
                        ? 'bg-rose-600 text-white shadow-xs'
                        : 'bg-[#3B5BDB] text-white shadow-xs'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {/* Cards Grid */}
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredTutors.map((tut) => (
              <div
                key={tut.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-3.5 shadow-xs flex flex-col justify-between"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-3xl p-1.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-800">
                      {tut.avatar}
                    </span>
                    <div className="text-right">
                      {tut.isVolunteer ? (
                        <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
                          Free Volunteer
                        </span>
                      ) : (
                        <span className="font-mono text-sm font-bold text-slate-900 dark:text-slate-100">
                          R {tut.hourlyRateZar} <span className="text-[11px] font-normal text-slate-500">/ hr</span>
                        </span>
                      )}
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center gap-1.5">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">{tut.name}</h3>
                      {tut.verifiedPoliceClearance && (
                        <span title="Verified Background Check">
                          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                        </span>
                      )}
                    </div>
                    <span className="inline-block text-[10px] font-semibold text-[#3B5BDB] dark:text-[#7493FF]">
                      {tut.roleBadge}
                    </span>
                    <div className="text-[11px] text-slate-400">{tut.institution}</div>
                  </div>

                  <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-3 leading-relaxed">
                    {tut.bio}
                  </p>

                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {tut.specialties.map((spec, sIdx) => (
                      <span
                        key={sIdx}
                        className="px-2 py-0.5 rounded text-[10px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                      >
                        {spec}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-1 text-[11px] font-semibold text-amber-500">
                    <Star className="w-3.5 h-3.5 fill-amber-500" aria-hidden="true" />
                    <span>{tut.rating}</span>
                    <span className="text-slate-400 font-normal">({tut.reviewsCount})</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedTutor(tut)}
                    className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer shadow-xs text-white ${
                      tut.isVolunteer
                        ? 'bg-rose-600 hover:bg-rose-700'
                        : 'bg-[#3B5BDB] hover:bg-[#324FC4]'
                    }`}
                  >
                    <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                    {tut.isVolunteer ? 'Book Free Call' : 'Book Session'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab 2: Big Brother & Big Sister Charity Hub */}
      {activeTab === 'charity' && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-rose-200 dark:border-rose-900 bg-rose-50/50 dark:bg-rose-950/20 p-6 space-y-3">
            <div className="flex items-center gap-2 text-rose-700 dark:text-rose-300 font-bold text-base">
              <Heart className="w-5 h-5 fill-rose-500 text-rose-500" aria-hidden="true" />
              Big Brother &amp; Big Sister Foster Care Charity Outreach
            </div>
            <p className="text-xs text-slate-700 dark:text-slate-300 max-w-3xl leading-relaxed">
              Every child deserves love, encouragement, and guidance. This initiative connects less fortunate children in foster homes and charity foster schools with dedicated Big Brothers and Big Sisters who volunteer their time for online reading sessions, homework assistance, sports training, and godly/goodly encouragement.
            </p>
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-4 space-y-1 shadow-xs">
              <div className="text-xs font-medium text-slate-500">Foster Children Supported</div>
              <div className="text-2xl font-mono font-bold text-rose-600 dark:text-rose-400">142 Kids</div>
              <div className="text-[11px] text-slate-500">Across 4 charity foster homes</div>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-4 space-y-1 shadow-xs">
              <div className="text-xs font-medium text-slate-500">Donated Volunteer Hours</div>
              <div className="text-2xl font-mono font-bold text-emerald-600 dark:text-emerald-400">860 Hours</div>
              <div className="text-[11px] text-slate-500">100% free community service</div>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-4 space-y-1 shadow-xs">
              <div className="text-xs font-medium text-slate-500">Active Big Brothers &amp; Sisters</div>
              <div className="text-2xl font-mono font-bold text-[#3B5BDB] dark:text-[#7493FF]">58 Volunteers</div>
              <div className="text-[11px] text-slate-500">Police clearance verified</div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-6 space-y-4 shadow-xs">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Partner Charity Foster Homes &amp; Schools
            </h3>
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="rounded-lg border border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900 p-4 space-y-2">
                <div className="font-bold text-xs text-slate-900 dark:text-slate-100">
                  Hope &amp; Light Children&rsquo;s Village (Pretoria East)
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Provides a loving family home for 64 foster orphans. Volunteers connect weekly via video call for bedtime stories, STEAM puzzles, and math tutoring.
                </p>
                <div className="text-[11px] text-rose-600 font-semibold">Needs: Grade 4–7 Reading Buddies</div>
              </div>

              <div className="rounded-lg border border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900 p-4 space-y-2">
                <div className="font-bold text-xs text-slate-900 dark:text-slate-100">
                  Soweto Grace Foster Community School
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Non-profit school serving vulnerable and foster children. Volunteers assist with life orientation, soccer coaching, and coding homework.
                </p>
                <div className="text-[11px] text-rose-600 font-semibold">Needs: Math tutors &amp; Big Brother mentors</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 3: Become a Tutor or Volunteer Form */}
      {activeTab === 'register' && (
        <form
          onSubmit={handleRegisterTutor}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-6 space-y-4 shadow-xs max-w-2xl"
        >
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Award className="w-5 h-5 text-[#3B5BDB]" aria-hidden="true" />
            Tutor &amp; Charity Volunteer Onboarding
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Join the community network to earn extra income sharing your teaching expertise, or volunteer to mentor foster care children.
          </p>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="reg-name" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Full Name
              </label>
              <input
                id="reg-name"
                required
                value={regName}
                onChange={(e) => setRegName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label htmlFor="reg-role" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Title / Credential Badge
              </label>
              <select
                id="reg-role"
                value={regRole}
                onChange={(e) => setRegRole(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              >
                <option value="Fresh B.Ed Graduate">Fresh B.Ed Graduate Teacher</option>
                <option value="College Education Student">College Teaching Student</option>
                <option value="Practicing Teacher looking for extra income">Practicing Teacher (Extra Income)</option>
                <option value="Senior Educator & Coach">Teacher-to-Teacher Coach</option>
                <option value="Certified Athletics / PET Trainer">Sports &amp; PET Coach</option>
                <option value="High School Honor Student">High-Performing Student Tutor</option>
                <option value="Big Brother Charity Volunteer">Big Brother Charity Volunteer</option>
                <option value="Big Sister Charity Volunteer">Big Sister Charity Volunteer</option>
              </select>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="reg-cat" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Primary Service Category
              </label>
              <select
                id="reg-cat"
                value={regCategory}
                onChange={(e) => {
                  const cat = e.target.value as TutorCategory;
                  setRegCategory(cat);
                  if (cat === 'Big Brother / Big Sister (Charity)') {
                    setRegIsVolunteer(true);
                  }
                }}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              >
                <option value="Academic Tutoring">Academic Tutoring (Paid)</option>
                <option value="Teacher Coaching">Teacher-to-Teacher Coaching (Paid)</option>
                <option value="Sports & PET Coaches">Sports &amp; PET Coaches (Paid)</option>
                <option value="Peer Student Tutors">Peer Student Tutors (Paid)</option>
                <option value="Big Brother / Big Sister (Charity)">Big Brother / Big Sister (Volunteer Free)</option>
              </select>
            </div>

            <div>
              <label htmlFor="reg-rate" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Hourly Rate (ZAR)
              </label>
              <input
                id="reg-rate"
                type="number"
                disabled={regIsVolunteer}
                value={regIsVolunteer ? '0' : regRate}
                onChange={(e) => setRegRate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 font-mono disabled:opacity-50"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={regIsVolunteer}
              onChange={(e) => {
                setRegIsVolunteer(e.target.checked);
                if (e.target.checked) setRegCategory('Big Brother / Big Sister (Charity)');
              }}
              className="w-4 h-4 rounded text-rose-600 accent-rose-600"
            />
            <span className="font-semibold text-rose-600 dark:text-rose-400">
              I am volunteering free of charge for the Big Brother / Big Sister Charity Outreach program.
            </span>
          </label>

          <div>
            <label htmlFor="reg-spec" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Subjects or Special Techniques (comma separated)
            </label>
            <input
              id="reg-spec"
              required
              value={regSpecialties}
              onChange={(e) => setRegSpecialties(e.target.value)}
              placeholder="e.g. Maths Grade 8, Python, Classroom Management, Reading Buddy"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
            />
          </div>

          <div>
            <label htmlFor="reg-bio" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Bio &amp; Mentoring Philosophy
            </label>
            <textarea
              id="reg-bio"
              rows={3}
              value={regBio}
              onChange={(e) => setRegBio(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
            />
          </div>

          <button
            type="submit"
            className="inline-flex items-center gap-2 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-5 py-2.5 text-xs font-semibold cursor-pointer shadow-xs"
          >
            <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
            Publish Profile to Marketplace
          </button>
        </form>
      )}

      {/* Booking Modal */}
      {selectedTutor && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleBookingConfirm}
            className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-start justify-between">
              <div>
                <span className="text-[11px] font-semibold text-[#3B5BDB] dark:text-[#7493FF]">
                  {selectedTutor.roleBadge}
                </span>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Book Session with {selectedTutor.name}
                </h3>
                <div className="text-xs text-slate-500 font-mono">
                  {selectedTutor.isVolunteer ? 'Free Charity Session' : `R${selectedTutor.hourlyRateZar} / hour`}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTutor(null)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer text-sm"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label htmlFor="bk-date" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Session Date
                </label>
                <input
                  id="bk-date"
                  type="date"
                  required
                  value={bookingDate}
                  onChange={(e) => setBookingDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-mono text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label htmlFor="bk-time" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Time Slot
                </label>
                <input
                  id="bk-time"
                  type="time"
                  required
                  value={bookingTime}
                  onChange={(e) => setBookingTime(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-mono text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label htmlFor="bk-call" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Session Channel
                </label>
                <select
                  id="bk-call"
                  value={bookingCallType}
                  onChange={(e) => setBookingCallType(e.target.value as any)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                >
                  <option value="google_meet">Google Meet (Encrypted Video Call)</option>
                  <option value="zoom">Zoom Live Classroom</option>
                  <option value="campus">On-Campus STEAM Lab (Pretoria Main)</option>
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setSelectedTutor(null)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-4 py-2 text-xs font-semibold cursor-pointer shadow-xs"
              >
                Confirm Appointment
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
