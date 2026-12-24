import React, { useState } from 'react';
import { Users, GraduationCap, Briefcase, Award, ExternalLink, Calendar, CheckCircle2, Star } from 'lucide-react';
import type { UserRecord, SchoolOrganization } from '../types/steamhub';

interface AlumniMentorshipViewProps {
  activeUser: UserRecord | null;
  activeSchool: SchoolOrganization | null;
}

export const AlumniMentorshipView: React.FC<AlumniMentorshipViewProps> = ({ activeUser, activeSchool }) => {
  const [selectedTab, setSelectedTab] = useState<'mentors' | 'bursaries' | 'internships'>('mentors');
  const [bookedNotice, setBookedNotice] = useState<string | null>(null);

  const mentors = [
    {
      id: 'men-1',
      name: 'Nandi Sithole',
      classYear: 'Class of 2022',
      currentRole: 'Computer Systems Engineering Student at UCT',
      specialty: 'Python, Robotics & University Admissions',
      rating: 5.0,
      sessions: 34,
      avatar: '👩🏾‍💻',
    },
    {
      id: 'men-2',
      name: 'Dr. Karabo Nkosi',
      classYear: 'Class of 2018',
      currentRole: 'Junior Researcher in Renewable Energy & Solar Tech',
      specialty: 'Photovoltaics, Lab Research & Bursaries',
      rating: 4.9,
      sessions: 48,
      avatar: '👨🏾‍🔬',
    },
    {
      id: 'men-3',
      name: 'Aisha Patel',
      classYear: 'Class of 2021',
      currentRole: 'Software Developer & Open Source Contributor',
      specialty: 'Web Development, Git & Career Portfolios',
      rating: 4.9,
      sessions: 29,
      avatar: '👩🏻‍💻',
    },
  ];

  const bursaries = [
    {
      id: 'bur-1',
      title: 'South African National Energy STEM Bursary 2027',
      funder: 'National Energy Development Fund',
      coverage: 'Full Tuition, Accommodation & Laptop Allowance',
      deadline: '15 March 2027',
      eligibility: 'Grade 12 with 75%+ in Mathematics & Physical Sciences',
    },
    {
      id: 'bur-2',
      title: 'Tech Women in Engineering Scholarship Fund',
      funder: 'Silicon Africa Foundation',
      coverage: 'ZAR 120,000 / annum + Mentorship Placement',
      deadline: '30 April 2027',
      eligibility: 'Female learners pursuing Electrical / Mechatronics degrees',
    },
  ];

  const internships = [
    {
      id: 'int-1',
      role: 'High School Junior Robotics Intern (Holiday Program)',
      company: 'Pretoria Robotics Labs',
      location: 'Gauteng (On-Site & Virtual)',
      stipend: 'R 6,500 / month',
      duration: '4 Weeks (July Winter Break)',
    },
    {
      id: 'int-2',
      role: 'Python Web & IoT Student Trainee',
      company: 'AfroCloud Software',
      location: 'Remote / Cape Town Campus',
      stipend: 'R 7,200 / month',
      duration: '6 Weeks (December Break)',
    },
  ];

  return (
    <div className="space-y-6 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <GraduationCap className="w-6 h-6 text-[#3B5BDB]" aria-hidden="true" />
            Alumni &amp; STEM Career Mentorship Network
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Connect students with verified university alumni mentors, bursary announcements, and tech industry internships for {activeSchool?.name || 'SteamHub'}.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
            Alumni Association Verified
          </span>
        </div>
      </div>

      {bookedNotice && (
        <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 p-3.5 text-xs text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
          <span>{bookedNotice}</span>
        </div>
      )}

      <div className="flex border-b border-slate-200 dark:border-slate-800 gap-4">
        <button
          type="button"
          onClick={() => setSelectedTab('mentors')}
          className={`pb-3 text-xs font-semibold cursor-pointer border-b-2 transition-colors ${
            selectedTab === 'mentors'
              ? 'border-[#3B5BDB] text-[#3B5BDB] dark:text-[#7493FF]'
              : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          Alumni Mentors ({mentors.length})
        </button>
        <button
          type="button"
          onClick={() => setSelectedTab('bursaries')}
          className={`pb-3 text-xs font-semibold cursor-pointer border-b-2 transition-colors ${
            selectedTab === 'bursaries'
              ? 'border-[#3B5BDB] text-[#3B5BDB] dark:text-[#7493FF]'
              : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          STEM Scholarships &amp; Bursaries ({bursaries.length})
        </button>
        <button
          type="button"
          onClick={() => setSelectedTab('internships')}
          className={`pb-3 text-xs font-semibold cursor-pointer border-b-2 transition-colors ${
            selectedTab === 'internships'
              ? 'border-[#3B5BDB] text-[#3B5BDB] dark:text-[#7493FF]'
              : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          Student Holiday Internships ({internships.length})
        </button>
      </div>

      {selectedTab === 'mentors' && (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {mentors.map((m) => (
            <div key={m.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-3 shadow-xs flex flex-col justify-between">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-3xl">{m.avatar}</span>
                  <span className="flex items-center gap-1 text-[11px] font-mono font-semibold text-amber-500">
                    <Star className="w-3.5 h-3.5 fill-amber-500" aria-hidden="true" />
                    {m.rating} ({m.sessions} chats)
                  </span>
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">{m.name}</h3>
                  <div className="text-[11px] font-mono text-[#3B5BDB] dark:text-[#7493FF]">{m.classYear}</div>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 font-medium">{m.currentRole}</p>
                <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-900 text-[11px] text-slate-500 dark:text-slate-400">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">Focus:</span> {m.specialty}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setBookedNotice(`Virtual mentoring session request sent to ${m.name}! Check your messages for confirmation.`)}
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-3.5 py-2 text-xs font-semibold cursor-pointer shadow-xs"
                >
                  <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                  Request Mentoring Call
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {selectedTab === 'bursaries' && (
        <div className="grid sm:grid-cols-2 gap-5">
          {bursaries.map((b) => (
            <div key={b.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-3 shadow-xs">
              <div className="flex items-start justify-between gap-2">
                <span className="px-2.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300">
                  Applications Open
                </span>
                <span className="text-[11px] font-mono text-slate-400">Deadline: {b.deadline}</span>
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">{b.title}</h3>
                <p className="text-xs text-slate-500">Sponsored by {b.funder}</p>
              </div>
              <div className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                <div><strong className="text-slate-900 dark:text-slate-100">Award:</strong> {b.coverage}</div>
                <div><strong className="text-slate-900 dark:text-slate-100">Criteria:</strong> {b.eligibility}</div>
              </div>
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => alert(`Opening bursary application portal for "${b.title}"`)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-4 py-2 text-xs font-semibold cursor-pointer shadow-xs"
                >
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  Apply for Bursary
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {selectedTab === 'internships' && (
        <div className="grid sm:grid-cols-2 gap-5">
          {internships.map((intn) => (
            <div key={intn.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-3 shadow-xs">
              <div className="flex items-start justify-between gap-2">
                <span className="px-2.5 py-0.5 rounded text-[10px] font-semibold bg-blue-100 dark:bg-blue-950/60 text-[#3B5BDB] dark:text-[#7493FF]">
                  {intn.duration}
                </span>
                <span className="text-[11px] font-mono font-bold text-emerald-600">{intn.stipend}</span>
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">{intn.role}</h3>
                <p className="text-xs text-slate-500">{intn.company} · {intn.location}</p>
              </div>
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => alert(`Submitting portfolio CV for "${intn.role}" at ${intn.company}`)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-4 py-2 text-xs font-semibold cursor-pointer shadow-xs"
                >
                  <Briefcase className="w-3.5 h-3.5" aria-hidden="true" />
                  Submit Student CV &amp; Portfolio
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
