import React, { useState } from 'react';
import { CreditCard, DollarSign, Download, Plus, FileText, CheckCircle2, Building2 } from 'lucide-react';
import type { UserRecord, SchoolOrganization } from '../types/steamhub';

interface FinanceAccountingViewProps {
  activeUser: UserRecord | null;
  activeSchool: SchoolOrganization | null;
}

export const FinanceAccountingView: React.FC<FinanceAccountingViewProps> = ({ activeUser, activeSchool }) => {
  const [invoices, setInvoices] = useState([
    { id: 'INV-2026-001', student: 'Ava Mokoena', grade: 'Grade 8', amount: 3499, dueDate: '2026-01-01', status: 'Paid' },
    { id: 'INV-2026-002', student: 'Khumalo Dlamini', grade: 'Grade 9', amount: 3499, dueDate: '2026-01-01', status: 'Pending' },
    { id: 'INV-2026-003', student: 'Zola Mthembu', grade: 'Grade 10', amount: 3899, dueDate: '2026-01-01', status: 'Paid' },
  ]);
  const [showNewModal, setShowNewModal] = useState(false);
  const [newStudent, setNewStudent] = useState('');
  const [newAmount, setNewAmount] = useState('3499');
  const [newGrade, setNewGrade] = useState('Grade 8');

  const handleCreateInvoice = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStudent.trim()) return;
    setInvoices((prev) => [
      {
        id: `INV-2026-0${prev.length + 1}`,
        student: newStudent.trim(),
        grade: newGrade,
        amount: Number(newAmount) || 3499,
        dueDate: '2026-02-01',
        status: 'Pending',
      },
      ...prev,
    ]);
    setNewStudent('');
    setShowNewModal(false);
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <DollarSign className="w-6 h-6 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            Advanced Tuition Accounting &amp; Invoicing
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Manage tuition fee ledgers, automated monthly statements, payment reconciliation, and SARS tax certificates for {activeSchool?.name || 'SteamHub'}.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowNewModal(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-3.5 py-2 text-xs font-semibold cursor-pointer shadow-xs"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            Create Tuition Invoice
          </button>
        </div>
      </div>

      <div className="grid sm:grid-cols-3 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-4 space-y-1 shadow-xs">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Term Revenue (ZAR)</div>
          <div className="text-xl font-mono font-bold text-slate-900 dark:text-slate-100">R 482,900</div>
          <div className="text-[11px] text-emerald-600 font-semibold">94.2% collection rate</div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-4 space-y-1 shadow-xs">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Pending Tuition Invoices</div>
          <div className="text-xl font-mono font-bold text-amber-600 dark:text-amber-400">R 28,150</div>
          <div className="text-[11px] text-slate-500">18 accounts pending</div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-4 space-y-1 shadow-xs">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Tax Certificates Generated</div>
          <div className="text-xl font-mono font-bold text-[#3B5BDB] dark:text-[#7493FF]">310</div>
          <div className="text-[11px] text-slate-500">SARS-compliant PDF ready</div>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-4 shadow-xs">
        <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">Student Tuition Ledger &amp; Invoices</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 font-semibold">
                <th className="py-2.5 px-3">Invoice ID</th>
                <th className="py-2.5 px-3">Student Name</th>
                <th className="py-2.5 px-3">Grade</th>
                <th className="py-2.5 px-3">Amount (ZAR)</th>
                <th className="py-2.5 px-3">Due Date</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
              {invoices.map((inv) => (
                <tr key={inv.id}>
                  <td className="py-3 px-3 font-mono font-semibold">{inv.id}</td>
                  <td className="py-3 px-3 font-bold text-slate-900 dark:text-slate-100">{inv.student}</td>
                  <td className="py-3 px-3">{inv.grade}</td>
                  <td className="py-3 px-3 font-mono">R {inv.amount.toLocaleString()}</td>
                  <td className="py-3 px-3 font-mono">{inv.dueDate}</td>
                  <td className="py-3 px-3">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold ${
                        inv.status === 'Paid'
                          ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                          : 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300'
                      }`}
                    >
                      {inv.status}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-right">
                    <button
                      type="button"
                      onClick={() => alert(`Downloading SARS-compliant tax invoice & receipt for ${inv.student} (${inv.id})`)}
                      className="inline-flex items-center gap-1 rounded border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Download className="w-3 h-3" aria-hidden="true" />
                      Receipt / Tax PDF
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {showNewModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateInvoice}
            className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-6 space-y-4 shadow-xl"
          >
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">Create Tuition Invoice</h3>
            <div>
              <label htmlFor="inv-stud" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Student Full Name
              </label>
              <input
                id="inv-stud"
                required
                value={newStudent}
                onChange={(e) => setNewStudent(e.target.value)}
                placeholder="e.g. Sipho Nkosi"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="inv-grd" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Grade / Class
                </label>
                <select
                  id="inv-grd"
                  value={newGrade}
                  onChange={(e) => setNewGrade(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                >
                  <option value="Grade 8">Grade 8</option>
                  <option value="Grade 9">Grade 9</option>
                  <option value="Grade 10">Grade 10</option>
                  <option value="Grade 11">Grade 11</option>
                </select>
              </div>
              <div>
                <label htmlFor="inv-amt" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Amount (ZAR)
                </label>
                <input
                  id="inv-amt"
                  type="number"
                  required
                  value={newAmount}
                  onChange={(e) => setNewAmount(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-mono text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowNewModal(false)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-4 py-2 text-xs font-semibold cursor-pointer shadow-xs"
              >
                Issue Invoice
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
