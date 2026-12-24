import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  FileSpreadsheet,
  Plus,
  Printer,
  Trash2,
} from 'lucide-react';
import type {
  CurriculumFrameworkConfig,
  EducationFrameworkKey,
  RoleKey,
  SchoolOrganization,
  UserRecord,
} from '../types/steamhub';
import { isAdminRole, isLearnerLinkedToActor } from '../utils/rbac';
import {
  DEFAULT_CURRICULUM_FRAMEWORKS,
  calculateFrameworkGrade,
  resolveFramework,
} from '../utils/schoolFeatures';

interface ReportCardRow {
  id: string;
  subject: string;
  score: number;
  comment: string;
}

interface ReportCardsViewProps {
  activeUser: UserRecord | null;
  activeSchool: SchoolOrganization | null;
  users?: UserRecord[];
  effectiveRole?: RoleKey;
  curriculumFrameworks?: CurriculumFrameworkConfig[];
  activeFrameworkKey?: EducationFrameworkKey;
  onSelectFramework?: (key: EducationFrameworkKey) => void;
}

export const ReportCardsView: React.FC<ReportCardsViewProps> = ({
  activeUser,
  activeSchool,
  users = [],
  effectiveRole,
  curriculumFrameworks,
  activeFrameworkKey,
  onSelectFramework,
}) => {
  const actorRole = effectiveRole || activeUser?.role || 'admin';
  const canEdit = isAdminRole(actorRole) || actorRole === 'teacher';

  const frameworks =
    curriculumFrameworks && curriculumFrameworks.length > 0
      ? curriculumFrameworks
      : DEFAULT_CURRICULUM_FRAMEWORKS;

  const [localFwKey, setLocalFwKey] = useState<EducationFrameworkKey>(
    activeFrameworkKey || 'caps_za'
  );
  const currentFwKey = activeFrameworkKey || localFwKey;
  const activeFramework = useMemo(
    () => resolveFramework(frameworks, currentFwKey),
    [frameworks, currentFwKey]
  );

  const students = useMemo(() => {
    const learnerUsers = users.filter((u) => u.role === 'learner');
    if (learnerUsers.length > 0) {
      const filtered =
        actorRole === 'teacher' || actorRole === 'parent'
          ? learnerUsers.filter((u) => isLearnerLinkedToActor(actorRole, activeUser, u.id))
          : actorRole === 'learner' && activeUser
          ? learnerUsers.filter((u) => u.id === activeUser.id)
          : learnerUsers;
      return filtered.map((u) => u.displayName);
    }
    return ['Ava Mokoena', 'Khumalo Dlamini', 'Zola Mthembu', 'Thabo Naidoo'];
  }, [users, actorRole, activeUser]);

  const [schoolName, setSchoolName] = useState(activeSchool?.name || 'SteamHub Academy');
  const [principalName, setPrincipalName] = useState('Dr. A. van der Merwe');
  const [selectedStudent, setSelectedStudent] = useState(students[0] || '');
  const [customStudentName, setCustomStudentName] = useState('');
  const [selectedTerm, setSelectedTerm] = useState(
    activeFramework.termOptions[0] || 'Term 1 (2027)'
  );
  const [attendanceRate, setAttendanceRate] = useState('98.4');
  const [conductMerits, setConductMerits] = useState('+42 Points');
  const [issueDate, setIssueDate] = useState(new Date().toISOString().slice(0, 10));
  const [notice, setNotice] = useState<string | null>(null);
  const [newSubject, setNewSubject] = useState('');

  const [rows, setRows] = useState<ReportCardRow[]>([
    { id: 'r1', subject: 'Mathematics (Pure)', score: 88, comment: 'Exceptional mathematical reasoning & algebraic problem solving.' },
    { id: 'r2', subject: 'Natural Sciences / STEAM Lab', score: 92, comment: 'Outstanding practical experiments and robotics assembly.' },
    { id: 'r3', subject: 'English Home Language', score: 84, comment: 'Eloquent written expression and verbal presentations.' },
    { id: 'r4', subject: 'Information Technology / Coding', score: 95, comment: 'Advanced algorithmic thinking and modular script creation.' },
    { id: 'r5', subject: 'Life Orientation / Social Sciences', score: 81, comment: 'Engaged participation in class and community projects.' },
  ]);

  const activeStudent = customStudentName.trim()
    ? customStudentName.trim()
    : students.includes(selectedStudent)
    ? selectedStudent
    : students[0] || 'Learner';

  const averagePct = useMemo(() => {
    if (rows.length === 0) return 0;
    const total = rows.reduce((sum, r) => sum + r.score, 0);
    return Math.round((total / rows.length) * 10) / 10;
  }, [rows]);

  const overallResult = useMemo(
    () => calculateFrameworkGrade(averagePct, activeFramework),
    [averagePct, activeFramework]
  );

  const handlePrintPdf = () => {
    setNotice(
      `Prepared official ${activeFramework.name} report card for ${activeStudent} (${selectedTerm}). Use "Save as PDF" in the print dialog.`
    );
    window.print();
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 no-print">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <FileSpreadsheet className="w-6 h-6 text-[#3B5BDB]" aria-hidden="true" />
            Editable Report Card Generator · {activeFramework.name}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Supports CBSE (India), South African CAPS (NSC Levels 1–7), IEB, and Custom Frameworks with full inline editing and PDF printing.
          </p>
        </div>
        <button
          type="button"
          onClick={handlePrintPdf}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-4 py-2 text-xs font-semibold cursor-pointer shadow-xs"
        >
          <Printer className="w-3.5 h-3.5" aria-hidden="true" />
          Print / Save PDF Report Card
        </button>
      </div>

      {/* Framework Switcher */}
      <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-3 no-print">
        {frameworks.map((fw) => (
          <button
            key={fw.key}
            type="button"
            onClick={() => {
              setLocalFwKey(fw.key);
              if (onSelectFramework) onSelectFramework(fw.key);
              if (fw.termOptions[0]) setSelectedTerm(fw.termOptions[0]);
            }}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
              fw.key === currentFwKey
                ? 'bg-[#3B5BDB] text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
            }`}
          >
            {fw.name}
          </button>
        ))}
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-3 shadow-xs no-print">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            Report Card Parameters
          </h2>

          <div>
            <label htmlFor="rc-school" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Institution / School Name
            </label>
            <input
              id="rc-school"
              disabled={!canEdit}
              value={schoolName}
              onChange={(e) => setSchoolName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
            />
          </div>

          <div>
            <label htmlFor="rc-stud" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Select Student
            </label>
            <select
              id="rc-stud"
              value={students.includes(selectedStudent) ? selectedStudent : students[0] || ''}
              onChange={(e) => {
                setSelectedStudent(e.target.value);
                setCustomStudentName('');
              }}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
            >
              {students.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
            {canEdit && (
              <input
                value={customStudentName}
                onChange={(e) => setCustomStudentName(e.target.value)}
                placeholder="Or type custom learner name…"
                className="mt-1.5 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-1.5 text-xs"
              />
            )}
          </div>

          <div>
            <label htmlFor="rc-term" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Evaluation Term
            </label>
            <select
              id="rc-term"
              value={selectedTerm}
              onChange={(e) => setSelectedTerm(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
            >
              {[...new Set([selectedTerm, ...activeFramework.termOptions])].map((term) => (
                <option key={term} value={term}>
                  {term}
                </option>
              ))}
            </select>
          </div>

          {canEdit && (
            <div className="grid grid-cols-2 gap-2">
              <label className="text-xs space-y-1">
                <span className="font-semibold text-slate-700 dark:text-slate-300">Attendance %</span>
                <input
                  value={attendanceRate}
                  onChange={(e) => setAttendanceRate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-mono text-xs"
                />
              </label>
              <label className="text-xs space-y-1">
                <span className="font-semibold text-slate-700 dark:text-slate-300">Merits / Conduct</span>
                <input
                  value={conductMerits}
                  onChange={(e) => setConductMerits(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs"
                />
              </label>
              <label className="text-xs space-y-1 col-span-2">
                <span className="font-semibold text-slate-700 dark:text-slate-300">Principal / Signatory</span>
                <input
                  value={principalName}
                  onChange={(e) => setPrincipalName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs"
                />
              </label>
              <label className="text-xs space-y-1 col-span-2">
                <span className="font-semibold text-slate-700 dark:text-slate-300">Issue Date</span>
                <input
                  type="date"
                  value={issueDate}
                  onChange={(e) => setIssueDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-mono"
                />
              </label>
            </div>
          )}

          <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-900 text-xs space-y-2 text-slate-600 dark:text-slate-300">
            <div className="font-semibold text-slate-900 dark:text-slate-100">Live Summary</div>
            <div className="flex justify-between">
              <span>Attendance Rate:</span>
              <span className="font-mono font-semibold text-emerald-600">{attendanceRate}%</span>
            </div>
            <div className="flex justify-between">
              <span>Overall Average:</span>
              <span className="font-mono font-semibold text-[#3B5BDB]">
                {averagePct}% ({overallResult.grade})
              </span>
            </div>
            <div className="flex justify-between">
              <span>Pass Requirement ({activeFramework.passPct}%):</span>
              <span
                className={`font-semibold ${
                  overallResult.passed ? 'text-emerald-600' : 'text-red-600'
                }`}
              >
                {overallResult.passed ? 'Achieved' : 'Not Achieved'}
              </span>
            </div>
          </div>
        </div>

        <div className="lg:col-span-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-6 space-y-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
            <div>
              <span className="text-[11px] font-mono text-slate-400">
                {activeFramework.name} · {selectedTerm} · Issued {issueDate}
              </span>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                {activeStudent} · Official Academic Transcript
              </h2>
            </div>
            <span className="px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
              {overallResult.grade} · {averagePct}%
            </span>
          </div>

          {notice && (
            <div className="rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 p-3 text-xs text-emerald-800 dark:text-emerald-300 flex items-center gap-2 no-print">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" aria-hidden="true" />
              <span>{notice}</span>
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 font-semibold">
                  <th className="py-2.5 px-2">Subject</th>
                  <th className="py-2.5 px-2 text-center">Score (%)</th>
                  <th className="py-2.5 px-2 text-center">Level / Grade</th>
                  <th className="py-2.5 px-2">Teacher Comment</th>
                  {canEdit && <th className="py-2.5 px-1 text-right no-print">Del</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
                {rows.map((row) => {
                  const res = calculateFrameworkGrade(row.score, activeFramework);
                  return (
                    <tr key={row.id}>
                      <td className="py-2.5 px-2 font-bold text-slate-900 dark:text-slate-100 min-w-[150px]">
                        {canEdit ? (
                          <input
                            value={row.subject}
                            onChange={(e) =>
                              setRows((prev) =>
                                prev.map((r) => (r.id === row.id ? { ...r, subject: e.target.value } : r))
                              )
                            }
                            aria-label="Edit subject"
                            className="w-full rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2 py-1 text-xs font-semibold"
                          />
                        ) : (
                          row.subject
                        )}
                      </td>
                      <td className="py-2.5 px-2 text-center font-mono font-semibold">
                        {canEdit ? (
                          <input
                            type="number"
                            min={0}
                            max={100}
                            value={row.score}
                            onChange={(e) =>
                              setRows((prev) =>
                                prev.map((r) =>
                                  r.id === row.id
                                    ? { ...r, score: Math.max(0, Math.min(100, Number(e.target.value) || 0)) }
                                    : r
                                )
                              )
                            }
                            aria-label={`${row.subject} score`}
                            className="w-16 text-center rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-1.5 py-1 font-mono text-xs"
                          />
                        ) : (
                          `${row.score}%`
                        )}
                      </td>
                      <td className="py-2.5 px-2 text-center font-mono font-bold text-[#3B5BDB] whitespace-nowrap">
                        {res.grade}
                      </td>
                      <td className="py-2.5 px-2 text-slate-500 text-[11px] min-w-[180px]">
                        {canEdit ? (
                          <input
                            value={row.comment}
                            onChange={(e) =>
                              setRows((prev) =>
                                prev.map((r) => (r.id === row.id ? { ...r, comment: e.target.value } : r))
                              )
                            }
                            aria-label={`${row.subject} comment`}
                            className="w-full rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2 py-1 text-[11px]"
                          />
                        ) : (
                          row.comment
                        )}
                      </td>
                      {canEdit && (
                        <td className="py-2.5 px-1 text-right no-print">
                          <button
                            type="button"
                            onClick={() => setRows((prev) => prev.filter((r) => r.id !== row.id))}
                            aria-label={`Remove ${row.subject}`}
                            className="p-1 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 rounded cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {canEdit && (
            <div className="flex flex-wrap items-center gap-2 no-print">
              <input
                value={newSubject}
                onChange={(e) => setNewSubject(e.target.value)}
                placeholder="Add subject (e.g. Afrikaans / isiZulu / Accounting)…"
                className="flex-1 min-w-[200px] rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs"
              />
              <button
                type="button"
                onClick={() => {
                  if (!newSubject.trim()) return;
                  setRows((prev) => [
                    ...prev,
                    {
                      id: `r-${Date.now().toString(36)}`,
                      subject: newSubject.trim(),
                      score: 75,
                      comment: 'Good consistent progress.',
                    },
                  ]);
                  setNewSubject('');
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add Subject Row
              </button>
            </div>
          )}

          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
            <span>Principal Signature: {principalName}</span>
            <span>
              {schoolName} · {conductMerits} · Attendance {attendanceRate}%
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
