import React, { useState } from 'react';
import { Award, Trophy, Star, CheckCircle2, BookOpen, Sparkles, ExternalLink, Flame } from 'lucide-react';
import type { UserRecord, SchoolOrganization } from '../types/steamhub';

interface StudentPortfolioViewProps {
  activeUser: UserRecord | null;
  activeSchool: SchoolOrganization | null;
}

export const StudentPortfolioView: React.FC<StudentPortfolioViewProps> = ({ activeUser, activeSchool }) => {
  const [projects, setProjects] = useState([
    { id: 'proj-1', title: 'Solar Powered Weather Station', category: 'IoT & Robotics', grade: 'A+', date: 'Dec 2026', likes: 24, emoji: '☀️' },
    { id: 'proj-2', title: 'Python Automated Quiz Bot', category: 'Coding', grade: 'A', date: 'Nov 2026', likes: 19, emoji: '🐍' },
    { id: 'proj-3', title: 'CAD 3D Printed Mars Rover', category: 'Engineering Design', grade: 'A+', date: 'Oct 2026', likes: 31, emoji: '🚀' },
  ]);

  const [badges] = useState([
    { id: 'b-1', name: 'Python Mastermind', desc: 'Completed 10 advanced coding modules', icon: '🐍', date: 'Dec 2026' },
    { id: 'b-2', name: '30-Day Attendance Streak', desc: 'Perfect QR attendance throughout November', icon: '🔥', date: 'Nov 2026' },
    { id: 'b-3', name: 'Robotics Innovator', desc: 'Won 1st place in regional STEAM fair', icon: '🤖', date: 'Oct 2026' },
    { id: 'b-4', name: 'CBSE Science Scholar', desc: 'Achieved A1 grade in term evaluations', icon: '🌟', date: 'Sep 2026' },
  ]);

  const [newProjTitle, setNewProjTitle] = useState('');
  const [newProjCategory, setNewProjCategory] = useState('Coding');
  const [showAddModal, setShowAddModal] = useState(false);

  const handleAddProject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProjTitle.trim()) return;
    setProjects((prev) => [
      {
        id: `proj-${Date.now()}`,
        title: newProjTitle.trim(),
        category: newProjCategory,
        grade: 'A',
        date: 'Today',
        likes: 1,
        emoji: '💡',
      },
      ...prev,
    ]);
    setNewProjTitle('');
    setShowAddModal(false);
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Trophy className="w-6 h-6 text-amber-500" aria-hidden="true" />
            Digital Student Portfolio &amp; Badge Showcase
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Student exhibition gallery for completed STEAM projects, coding assignments, attendance streaks, and earned digital achievement badges at {activeSchool?.name || 'SteamHub'}.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-3.5 py-2 text-xs font-semibold cursor-pointer shadow-xs"
          >
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            Add Project to Portfolio
          </button>
        </div>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-4 space-y-1 shadow-xs">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Points Earned</div>
          <div className="text-xl font-mono font-bold text-amber-500 flex items-center gap-1.5">
            <Flame className="w-5 h-5 text-amber-500" aria-hidden="true" />
            1,420 XP
          </div>
          <div className="text-[11px] text-slate-500">Top 5% in school</div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-4 space-y-1 shadow-xs">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Completed Projects</div>
          <div className="text-xl font-mono font-bold text-[#3B5BDB] dark:text-[#7493FF]">12 Projects</div>
          <div className="text-[11px] text-emerald-600 font-semibold">All graded A / A+</div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-4 space-y-1 shadow-xs">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Attendance Streak</div>
          <div className="text-xl font-mono font-bold text-emerald-600 dark:text-emerald-400">45 Days</div>
          <div className="text-[11px] text-slate-500">QR badge verified</div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-4 space-y-1 shadow-xs">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Badges Unlocked</div>
          <div className="text-xl font-mono font-bold text-purple-600 dark:text-purple-400">8 Badges</div>
          <div className="text-[11px] text-slate-500">Gold tier achiever</div>
        </div>
      </div>

      <div className="space-y-4">
        <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">Earned Digital Achievement Badges</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {badges.map((b) => (
            <div key={b.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-4 space-y-2.5 shadow-xs flex items-start gap-3">
              <div className="text-3xl p-2 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 shrink-0">
                {b.icon}
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">{b.name}</div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 mt-0.5">{b.desc}</p>
                <span className="inline-block mt-2 text-[10px] font-mono text-slate-400">{b.date}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="space-y-4">
        <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">STEAM Project Showcase Gallery</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {projects.map((p) => (
            <div key={p.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-3 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-2xl">{p.emoji}</span>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300">
                  Grade {p.grade}
                </span>
              </div>
              <div>
                <span className="text-[11px] font-semibold text-[#3B5BDB] dark:text-[#7493FF]">{p.category}</span>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 mt-0.5">{p.title}</h3>
              </div>
              <div className="flex items-center justify-between text-xs text-slate-500 pt-2 border-t border-slate-100 dark:border-slate-800">
                <span>{p.date}</span>
                <span className="flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-300">
                  ❤️ {p.likes} cheers
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleAddProject}
            className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-6 space-y-4 shadow-xl"
          >
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">Add Project to Portfolio</h3>
            <div>
              <label htmlFor="pr-title" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Project Title
              </label>
              <input
                id="pr-title"
                required
                value={newProjTitle}
                onChange={(e) => setNewProjTitle(e.target.value)}
                placeholder="e.g. Smart Irrigation Arduino System"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label htmlFor="pr-cat" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Category
              </label>
              <select
                id="pr-cat"
                value={newProjCategory}
                onChange={(e) => setNewProjCategory(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              >
                <option value="Coding">Coding</option>
                <option value="IoT & Robotics">IoT &amp; Robotics</option>
                <option value="Engineering Design">Engineering Design</option>
                <option value="Science Experiment">Science Experiment</option>
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-4 py-2 text-xs font-semibold cursor-pointer shadow-xs"
              >
                Publish Project
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
