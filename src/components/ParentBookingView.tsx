import React, { useState } from 'react';
import { CalendarDays, Clock, CheckCircle2, User, Sparkles, Building2 } from 'lucide-react';
import type { UserRecord, SchoolOrganization } from '../types/steamhub';

interface ParentBookingViewProps {
  activeUser: UserRecord | null;
  activeSchool: SchoolOrganization | null;
}

export const ParentBookingView: React.FC<ParentBookingViewProps> = ({ activeUser, activeSchool }) => {
  const [teacher, setTeacher] = useState('Mr. Sipho Dlamini (Mathematics)');
  const [date, setDate] = useState('2026-01-10');
  const [slot, setSlot] = useState('14:00 - 14:15');
  const [bookedSlots, setBookedSlots] = useState([
    { id: 'b-1', teacher: 'Mr. Sipho Dlamini', parent: 'Thandi Mokoena', date: '2026-01-05', slot: '10:00 - 10:15', status: 'Confirmed' },
    { id: 'b-2', teacher: 'Mrs. Linda Naidoo', parent: 'Khumalo Dlamini', date: '2026-01-06', slot: '15:30 - 15:45', status: 'Confirmed' },
  ]);
  const [notice, setNotice] = useState<string | null>(null);

  const handleBookSlot = (e: React.FormEvent) => {
    e.preventDefault();
    setBookedSlots((prev) => [
      {
        id: `b-${Date.now()}`,
        teacher,
        parent: activeUser?.displayName || 'Parent Guardian',
        date,
        slot,
        status: 'Confirmed',
      },
      ...prev,
    ]);
    setNotice(`Virtual parent-teacher conference booked successfully with ${teacher} on ${date} at ${slot}!`);
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <CalendarDays className="w-6 h-6 text-[#3B5BDB]" aria-hidden="true" />
            Parent-Teacher Online Booking Calendar
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Allow parents to view teacher office hours and reserve 15-minute virtual meeting slots directly inside the parent portal at {activeSchool?.name || 'SteamHub'}.
          </p>
        </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <form
          onSubmit={handleBookSlot}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-4 shadow-xs"
        >
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
            <Clock className="w-4 h-4 text-[#3B5BDB]" aria-hidden="true" />
            Schedule Conference Slot
          </h2>

          <div>
            <label htmlFor="bk-tch" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Select Teacher / Educator
            </label>
            <select
              id="bk-tch"
              value={teacher}
              onChange={(e) => setTeacher(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
            >
              <option value="Mr. Sipho Dlamini (Mathematics)">Mr. Sipho Dlamini (Mathematics)</option>
              <option value="Mrs. Linda Naidoo (STEAM Lab)">Mrs. Linda Naidoo (STEAM Lab)</option>
              <option value="Dr. John Mokoena (Principal)">Dr. John Mokoena (Principal)</option>
              <option value="Ms. Chloe van Wyk (Computer Coding)">Ms. Chloe van Wyk (Computer Coding)</option>
            </select>
          </div>

          <div>
            <label htmlFor="bk-date" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Preferred Date
            </label>
            <input
              id="bk-date"
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 font-mono"
            />
          </div>

          <div>
            <label htmlFor="bk-slot" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Available 15-Min Slot
            </label>
            <select
              id="bk-slot"
              value={slot}
              onChange={(e) => setSlot(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
            >
              <option value="14:00 - 14:15">14:00 - 14:15 (Afternoon)</option>
              <option value="14:20 - 14:35">14:20 - 14:35 (Afternoon)</option>
              <option value="15:00 - 15:15">15:00 - 15:15 (Late Afternoon)</option>
              <option value="15:30 - 15:45">15:30 - 15:45 (Late Afternoon)</option>
            </select>
          </div>

          {notice && (
            <div className="rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 p-3 text-xs text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" aria-hidden="true" />
              <span>{notice}</span>
            </div>
          )}

          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-4 py-2.5 text-xs font-semibold cursor-pointer shadow-xs"
          >
            <CalendarDays className="w-3.5 h-3.5" aria-hidden="true" />
            Book Virtual Meeting
          </button>
        </form>

        <div className="lg:col-span-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-4 shadow-xs">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">Scheduled Conference Appointments</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 font-semibold">
                  <th className="py-2.5 px-3">Teacher</th>
                  <th className="py-2.5 px-3">Parent / Guardian</th>
                  <th className="py-2.5 px-3">Date</th>
                  <th className="py-2.5 px-3">Time Slot</th>
                  <th className="py-2.5 px-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
                {bookedSlots.map((bs) => (
                  <tr key={bs.id}>
                    <td className="py-3 px-3 font-bold text-slate-900 dark:text-slate-100">{bs.teacher}</td>
                    <td className="py-3 px-3">{bs.parent}</td>
                    <td className="py-3 px-3 font-mono">{bs.date}</td>
                    <td className="py-3 px-3 font-mono">{bs.slot}</td>
                    <td className="py-3 px-3">
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300">
                        {bs.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
