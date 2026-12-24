import React, { useState } from 'react';
import { Users, DollarSign, Clock, CheckCircle2, ShieldCheck, Download } from 'lucide-react';
import type { UserRecord, SchoolOrganization } from '../types/steamhub';

interface StaffPayrollViewProps {
  activeUser: UserRecord | null;
  activeSchool: SchoolOrganization | null;
}

export const StaffPayrollView: React.FC<StaffPayrollViewProps> = ({ activeUser, activeSchool }) => {
  const [staffList, setStaffList] = useState([
    { id: 'st-1', name: 'Mr. Sipho Dlamini', role: 'Senior Mathematics Teacher', status: 'Clocked In', hours: '162 hrs', stipend: 'R 34,500' },
    { id: 'st-2', name: 'Mrs. Linda Naidoo', role: 'STEAM & Robotics Lead', status: 'Clocked In', hours: '158 hrs', stipend: 'R 38,200' },
    { id: 'st-3', name: 'Dr. John Mokoena', role: 'Principal & Head Administrator', status: 'On Leave', hours: '140 hrs', stipend: 'R 55,000' },
    { id: 'st-4', name: 'Ms. Chloe van Wyk', role: 'Computer Science Instructor', status: 'Clocked In', hours: '160 hrs', stipend: 'R 32,000' },
  ]);

  return (
    <div className="space-y-6 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Users className="w-6 h-6 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            Staff Attendance &amp; Payroll Integration
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Track teacher clock-ins, substitute assignments, and monthly payroll stipend summaries across {activeSchool?.name || 'SteamHub'}.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => alert('Exporting monthly payroll summary sheet (CSV & SARS tax format)…')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Export Payroll Sheet
          </button>
        </div>
      </div>

      <div className="grid sm:grid-cols-3 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-4 space-y-1 shadow-xs">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Active Staff</div>
          <div className="text-xl font-mono font-bold text-slate-900 dark:text-slate-100">32 Educators</div>
          <div className="text-[11px] text-emerald-600 font-semibold">96.8% attendance rate</div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-4 space-y-1 shadow-xs">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Monthly Payroll Outlay</div>
          <div className="text-xl font-mono font-bold text-[#3B5BDB] dark:text-[#7493FF]">R 1,182,400</div>
          <div className="text-[11px] text-slate-500">Scheduled for 28th</div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-4 space-y-1 shadow-xs">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Substitute Coverage</div>
          <div className="text-xl font-mono font-bold text-amber-600 dark:text-amber-400">2 Active</div>
          <div className="text-[11px] text-slate-500">Assigned automatically</div>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-4 shadow-xs">
        <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">Staff Attendance &amp; Stipend Ledger</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 font-semibold">
                <th className="py-2.5 px-3">Educator Name</th>
                <th className="py-2.5 px-3">Role / Department</th>
                <th className="py-2.5 px-3">Attendance Status</th>
                <th className="py-2.5 px-3">Month Hours</th>
                <th className="py-2.5 px-3">Monthly Stipend</th>
                <th className="py-2.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
              {staffList.map((st) => (
                <tr key={st.id}>
                  <td className="py-3 px-3 font-bold text-slate-900 dark:text-slate-100">{st.name}</td>
                  <td className="py-3 px-3">{st.role}</td>
                  <td className="py-3 px-3">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold ${
                        st.status === 'Clocked In'
                          ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                          : 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300'
                      }`}
                    >
                      {st.status}
                    </span>
                  </td>
                  <td className="py-3 px-3 font-mono">{st.hours}</td>
                  <td className="py-3 px-3 font-mono font-bold text-slate-900 dark:text-slate-100">{st.stipend}</td>
                  <td className="py-3 px-3 text-right">
                    <button
                      type="button"
                      onClick={() => alert(`Opening payslip & attendance record for ${st.name}`)}
                      className="rounded border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      View Payslip
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
