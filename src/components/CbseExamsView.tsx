import React, { useMemo, useState } from 'react';
import { Award, Plus, Printer, Save, Settings2, Trash2 } from 'lucide-react';
import type {
  CbseExamRecord,
  CbseGrade,
  CbseSubjectScore,
  CurriculumFrameworkConfig,
  EducationFrameworkKey,
  RoleKey,
  UserRecord,
} from '../types/steamhub';
import { isAdminRole, isLearnerLinkedToActor } from '../utils/rbac';
import {
  DEFAULT_CURRICULUM_FRAMEWORKS,
  calculateFrameworkGrade,
  resolveFramework,
} from '../utils/schoolFeatures';

interface CbseExamsViewProps {
  exams: CbseExamRecord[];
  activeUser: UserRecord;
  effectiveRole: RoleKey;
  scopedBranchId: string;
  curriculumFrameworks?: CurriculumFrameworkConfig[];
  activeFrameworkKey?: EducationFrameworkKey;
  onSaveFrameworks?: (next: CurriculumFrameworkConfig[], activeKey: EducationFrameworkKey) => void;
  onUpdateExam: (record: CbseExamRecord) => void;
  onDeleteExam?: (examId: string) => void;
}

export function calculateCbseGrade(percentage: number): { grade: CbseGrade; gradePoint: string } {
  const cbse = resolveFramework(DEFAULT_CURRICULUM_FRAMEWORKS, 'cbse');
  const res = calculateFrameworkGrade(percentage, cbse);
  return { grade: res.grade as CbseGrade, gradePoint: res.gradePoint };
}

export const CbseExamsView: React.FC<CbseExamsViewProps> = ({
  exams,
  activeUser,
  effectiveRole,
  scopedBranchId,
  curriculumFrameworks,
  activeFrameworkKey,
  onSaveFrameworks,
  onUpdateExam,
  onDeleteExam,
}) => {
  const canEdit = isAdminRole(effectiveRole) || effectiveRole === 'teacher';
  const [localFrameworks, setLocalFrameworks] = useState<CurriculumFrameworkConfig[]>(
    curriculumFrameworks && curriculumFrameworks.length > 0
      ? curriculumFrameworks
      : DEFAULT_CURRICULUM_FRAMEWORKS
  );
  const [localFrameworkKey, setLocalFrameworkKey] = useState<EducationFrameworkKey>(
    activeFrameworkKey || 'cbse'
  );

  const frameworks =
    curriculumFrameworks && curriculumFrameworks.length > 0
      ? curriculumFrameworks
      : localFrameworks;
  const currentFwKey = activeFrameworkKey || localFrameworkKey;
  const activeFramework = useMemo(
    () => resolveFramework(frameworks, currentFwKey),
    [frameworks, currentFwKey]
  );

  const [showFrameworkEditor, setShowFrameworkEditor] = useState(false);
  const [fwDraft, setFwDraft] = useState<CurriculumFrameworkConfig | null>(null);
  const [newBandLabel, setNewBandLabel] = useState('');
  const [newBandMin, setNewBandMin] = useState('75');
  const [newBandPoint, setNewBandPoint] = useState('6');
  const [newBandDesc, setNewBandDesc] = useState('');
  const [fwNotice, setFwNotice] = useState<string | null>(null);

  const visibleExams = useMemo(() => {
    return exams.filter((ex) => {
      if (effectiveRole === 'learner') return ex.learnerId === activeUser.id;
      if (effectiveRole === 'teacher' || effectiveRole === 'parent') {
        return isLearnerLinkedToActor(effectiveRole, activeUser, ex.learnerId);
      }
      if (scopedBranchId !== 'all' && ex.branchId !== scopedBranchId) return false;
      return true;
    });
  }, [exams, effectiveRole, activeUser, scopedBranchId]);

  const [selectedId, setSelectedId] = useState(visibleExams[0]?.id || '');
  const selected = visibleExams.find((e) => e.id === selectedId) || visibleExams[0] || null;
  const [editing, setEditing] = useState<CbseExamRecord | null>(null);
  const [newSubjectName, setNewSubjectName] = useState('');

  const activeCard = editing && editing.id === selected?.id ? editing : selected;
  const cardFramework = useMemo(
    () => resolveFramework(frameworks, activeCard?.frameworkKey || currentFwKey),
    [frameworks, activeCard?.frameworkKey, currentFwKey]
  );

  const maxPerSubject = Math.max(
    1,
    cardFramework.weightMax1 +
      cardFramework.weightMax2 +
      cardFramework.weightMax3 +
      cardFramework.weightMax4
  );

  const summary = useMemo(() => {
    if (!activeCard || activeCard.subjects.length === 0) {
      return {
        totalMarks: 0,
        maxMarks: 0,
        pct: 0,
        grade: 'N/A',
        gradePoint: '0',
        description: '',
        passed: false,
      };
    }
    const totalMarks = activeCard.subjects.reduce(
      (s, sub) => s + sub.periodicTest10 + sub.notebook5 + sub.enrichment5 + sub.termExam80,
      0
    );
    const maxMarks = activeCard.subjects.length * maxPerSubject;
    const pct = Math.round((totalMarks / maxMarks) * 1000) / 10;
    const res = calculateFrameworkGrade(pct, cardFramework);
    return {
      totalMarks,
      maxMarks,
      pct,
      grade: res.grade,
      gradePoint: res.gradePoint,
      description: res.description,
      passed: res.passed,
    };
  }, [activeCard, cardFramework, maxPerSubject]);

  const handleSwitchFramework = (key: EducationFrameworkKey) => {
    setLocalFrameworkKey(key);
    if (onSaveFrameworks) {
      onSaveFrameworks(frameworks, key);
    }
    const nextFw = resolveFramework(frameworks, key);
    setFwDraft(JSON.parse(JSON.stringify(nextFw)));
    setFwNotice(null);
  };

  const handleSaveFrameworkChanges = () => {
    if (!fwDraft) return;
    const nextList = frameworks.map((f) => (f.key === fwDraft.key ? fwDraft : f));
    setLocalFrameworks(nextList);
    if (onSaveFrameworks) {
      onSaveFrameworks(nextList, fwDraft.key);
    }
    setFwNotice(`Saved "${fwDraft.name}" grading framework & scale.`);
    setShowFrameworkEditor(false);
  };

  const updateCardField = <K extends keyof CbseExamRecord>(field: K, value: CbseExamRecord[K]) => {
    if (!activeCard) return;
    const base = editing || activeCard;
    setEditing({ ...base, [field]: value });
  };

  const updateSubjectScore = (
    subId: string,
    field: 'periodicTest10' | 'notebook5' | 'enrichment5' | 'termExam80',
    maxVal: number,
    raw: string
  ) => {
    if (!activeCard) return;
    const base = editing || activeCard;
    const val = Math.max(0, Math.min(maxVal, Number(raw) || 0));
    setEditing({
      ...base,
      subjects: base.subjects.map((s) => (s.id === subId ? { ...s, [field]: val } : s)),
    });
  };

  const updateSubjectMeta = (subId: string, field: 'subject' | 'comment', value: string) => {
    if (!activeCard) return;
    const base = editing || activeCard;
    setEditing({
      ...base,
      subjects: base.subjects.map((s) => (s.id === subId ? { ...s, [field]: value } : s)),
    });
  };

  const handleCreateNewCard = () => {
    const newId = `exam-${Date.now().toString(36)}`;
    const isSa = currentFwKey === 'caps_za' || currentFwKey === 'ieb_za';
    const record: CbseExamRecord = {
      id: newId,
      learnerId: `l-${Date.now().toString(36)}`,
      learnerName: 'New Learner',
      rollNumber: `ID-${Math.floor(100 + Math.random() * 900)}`,
      gradeSection: isSa ? 'Grade 8A (NSC)' : 'Grade 8 · Section A',
      branchId: scopedBranchId !== 'all' ? scopedBranchId : activeUser.branchId || 'br-1',
      frameworkKey: currentFwKey,
      term: activeFramework.termOptions[0] || 'Term 1',
      termWeightPct: 100,
      attendancePct: 95,
      teacherRemarks: 'Steady progress across all core modules.',
      coScholasticGrade: 'A',
      schoolNameOverride: '',
      principalName: 'Dr. A. van der Merwe',
      dateIssued: new Date().toISOString().slice(0, 10),
      subjects: isSa
        ? [
            {
              id: `sub-${Date.now().toString(36)}-1`,
              subject: 'Mathematics (Pure)',
              periodicTest10: Math.round(activeFramework.weightMax1 * 0.8),
              notebook5: Math.round(activeFramework.weightMax2 * 0.8),
              enrichment5: Math.round(activeFramework.weightMax3 * 0.8),
              termExam80: Math.round(activeFramework.weightMax4 * 0.8),
              comment: 'Strong analytical reasoning.',
            },
            {
              id: `sub-${Date.now().toString(36)}-2`,
              subject: 'English Home Language',
              periodicTest10: Math.round(activeFramework.weightMax1 * 0.75),
              notebook5: Math.round(activeFramework.weightMax2 * 0.8),
              enrichment5: Math.round(activeFramework.weightMax3 * 0.8),
              termExam80: Math.round(activeFramework.weightMax4 * 0.76),
              comment: 'Clear comprehension and writing.',
            },
            {
              id: `sub-${Date.now().toString(36)}-3`,
              subject: 'Natural Sciences / Physics',
              periodicTest10: Math.round(activeFramework.weightMax1 * 0.85),
              notebook5: Math.round(activeFramework.weightMax2 * 0.8),
              enrichment5: Math.round(activeFramework.weightMax3 * 0.9),
              termExam80: Math.round(activeFramework.weightMax4 * 0.82),
              comment: 'Excellent laboratory practicals.',
            },
          ]
        : [
            {
              id: `sub-${Date.now().toString(36)}-1`,
              subject: 'Mathematics',
              periodicTest10: 8,
              notebook5: 5,
              enrichment5: 4,
              termExam80: 68,
              comment: 'Good conceptual grasp.',
            },
            {
              id: `sub-${Date.now().toString(36)}-2`,
              subject: 'Science & STEAM Lab',
              periodicTest10: 9,
              notebook5: 5,
              enrichment5: 5,
              termExam80: 71,
              comment: 'Active participation in lab tasks.',
            },
          ],
      updatedAt: new Date().toISOString(),
    };
    onUpdateExam(record);
    setSelectedId(newId);
    setEditing(record);
  };

  const openEditorForActive = () => {
    setFwDraft(JSON.parse(JSON.stringify(activeFramework)));
    setShowFrameworkEditor((v) => !v);
    setFwNotice(null);
  };

  const editableFw = fwDraft && fwDraft.key === activeFramework.key ? fwDraft : activeFramework;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 no-print">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {activeFramework.name} · {activeFramework.subtitle}
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            CBSE &amp; South African Exams &amp; Report Cards
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Switch between India CBSE, South African CAPS (NSC Levels 1–7), IEB, or your own Custom Framework — edit weights, grading scales, learners, and subjects.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          {canEdit && (
            <>
              <button
                type="button"
                onClick={openEditorForActive}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131C31] px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer"
              >
                <Settings2 className="w-3.5 h-3.5" aria-hidden="true" />
                Edit Framework
              </button>
              <button
                type="button"
                onClick={handleCreateNewCard}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-3.5 py-2 text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                New Report Card
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131C31] px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" aria-hidden="true" />
            Print Report Card
          </button>
        </div>
      </div>

      {/* Framework Switcher Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-3 no-print">
        <div className="flex flex-wrap items-center gap-1.5">
          {frameworks.map((fw) => {
            const active = fw.key === currentFwKey;
            return (
              <button
                key={fw.key}
                type="button"
                onClick={() => handleSwitchFramework(fw.key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#3B5BDB] text-white shadow-xs'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {fw.name}
              </button>
            );
          })}
        </div>
        {fwNotice && (
          <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
            {fwNotice}
          </span>
        )}
      </div>

      {/* Collapsible Edit Framework & Grading Scale Panel */}
      {canEdit && showFrameworkEditor && (
        <section className="rounded-xl border border-[#3B5BDB]/30 bg-white dark:bg-[#131C31] p-5 space-y-4 no-print">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Edit Framework Configuration · {editableFw.name}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Customize assessment labels, max weightings, pass mark, term names, and grading scale bands.
              </p>
            </div>
            <button
              type="button"
              onClick={handleSaveFrameworkChanges}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-3.5 py-1.5 text-xs font-semibold cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" /> Save Framework
            </button>
          </div>

          <div className="grid sm:grid-cols-3 gap-3 text-xs">
            <label className="space-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-300">Framework Name</span>
              <input
                value={editableFw.name}
                onChange={(e) => setFwDraft({ ...editableFw, name: e.target.value })}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-300">Subtitle / Description</span>
              <input
                value={editableFw.subtitle}
                onChange={(e) => setFwDraft({ ...editableFw, subtitle: e.target.value })}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-300">Pass Mark (%)</span>
              <input
                type="number"
                min={0}
                max={100}
                value={editableFw.passPct}
                onChange={(e) =>
                  setFwDraft({ ...editableFw, passPct: Math.max(0, Math.min(100, Number(e.target.value) || 0)) })
                }
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-mono"
              />
            </label>
          </div>

          <div className="grid sm:grid-cols-4 gap-3 text-xs">
            {([1, 2, 3, 4] as const).map((idx) => {
              const labelKey = `weightLabel${idx}` as const;
              const maxKey = `weightMax${idx}` as const;
              return (
                <div key={idx} className="rounded-lg border border-slate-200 dark:border-slate-800 p-2.5 space-y-2">
                  <div className="text-[11px] font-semibold text-slate-500">Component {idx}</div>
                  <input
                    value={editableFw[labelKey]}
                    onChange={(e) => setFwDraft({ ...editableFw, [labelKey]: e.target.value })}
                    aria-label={`Component ${idx} label`}
                    className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-xs"
                  />
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] text-slate-500">Max:</span>
                    <input
                      type="number"
                      min={0}
                      max={200}
                      value={editableFw[maxKey]}
                      onChange={(e) =>
                        setFwDraft({
                          ...editableFw,
                          [maxKey]: Math.max(0, Math.min(200, Number(e.target.value) || 0)),
                        })
                      }
                      aria-label={`Component ${idx} max score`}
                      className="w-16 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-xs font-mono text-right"
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <label className="block space-y-1 text-xs">
            <span className="font-semibold text-slate-700 dark:text-slate-300">
              Term Options (comma-separated)
            </span>
            <input
              value={editableFw.termOptions.join(', ')}
              onChange={(e) =>
                setFwDraft({
                  ...editableFw,
                  termOptions: e.target.value.split(',').map((t) => t.trim()).filter(Boolean),
                })
              }
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5"
            />
          </label>

          {/* Editable Grade Bands */}
          <div className="space-y-2">
            <div className="text-xs font-bold text-slate-800 dark:text-slate-200">
              Grading Scale Bands ({editableFw.gradeBands.length})
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {editableFw.gradeBands.map((band, bIdx) => (
                <div
                  key={`${band.label}-${bIdx}`}
                  className="rounded-lg border border-slate-200 dark:border-slate-800 p-2 flex items-center gap-1.5 text-xs"
                >
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={band.minPct}
                    onChange={(e) => {
                      const nextBands = editableFw.gradeBands.map((b, i) =>
                        i === bIdx ? { ...b, minPct: Number(e.target.value) || 0 } : b
                      );
                      setFwDraft({ ...editableFw, gradeBands: nextBands });
                    }}
                    className="w-12 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-1.5 py-1 font-mono"
                    aria-label={`Band ${bIdx + 1} min percent`}
                  />
                  <input
                    value={band.label}
                    onChange={(e) => {
                      const nextBands = editableFw.gradeBands.map((b, i) =>
                        i === bIdx ? { ...b, label: e.target.value } : b
                      );
                      setFwDraft({ ...editableFw, gradeBands: nextBands });
                    }}
                    className="flex-1 min-w-0 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-1.5 py-1"
                    aria-label={`Band ${bIdx + 1} label`}
                  />
                  <input
                    value={band.point}
                    onChange={(e) => {
                      const nextBands = editableFw.gradeBands.map((b, i) =>
                        i === bIdx ? { ...b, point: e.target.value } : b
                      );
                      setFwDraft({ ...editableFw, gradeBands: nextBands });
                    }}
                    className="w-12 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-1.5 py-1 font-mono text-center"
                    aria-label={`Band ${bIdx + 1} point`}
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setFwDraft({
                        ...editableFw,
                        gradeBands: editableFw.gradeBands.filter((_, i) => i !== bIdx),
                      })
                    }
                    aria-label={`Delete grade band ${band.label}`}
                    className="p-1 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 rounded cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <input
                type="number"
                min={0}
                max={100}
                value={newBandMin}
                onChange={(e) => setNewBandMin(e.target.value)}
                placeholder="Min %"
                className="w-16 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-xs font-mono"
              />
              <input
                value={newBandLabel}
                onChange={(e) => setNewBandLabel(e.target.value)}
                placeholder="Grade / Level label (e.g. Level 7+)"
                className="rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-xs"
              />
              <input
                value={newBandPoint}
                onChange={(e) => setNewBandPoint(e.target.value)}
                placeholder="Pts"
                className="w-16 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-xs font-mono"
              />
              <input
                value={newBandDesc}
                onChange={(e) => setNewBandDesc(e.target.value)}
                placeholder="Description"
                className="rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-xs"
              />
              <button
                type="button"
                onClick={() => {
                  if (!newBandLabel.trim()) return;
                  setFwDraft({
                    ...editableFw,
                    gradeBands: [
                      ...editableFw.gradeBands,
                      {
                        minPct: Number(newBandMin) || 0,
                        label: newBandLabel.trim(),
                        point: newBandPoint.trim() || '0',
                        description: newBandDesc.trim(),
                      },
                    ],
                  });
                  setNewBandLabel('');
                  setNewBandDesc('');
                }}
                className="inline-flex items-center gap-1 rounded border border-slate-300 dark:border-slate-700 px-2.5 py-1 text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-3 h-3" /> Add Band
              </button>
            </div>
          </div>
        </section>
      )}

      <div className="grid lg:grid-cols-12 gap-5">
        {/* Student / Term Selector */}
        <div className="lg:col-span-4 space-y-3 no-print">
          {visibleExams.map((ex) => {
            const exFw = resolveFramework(frameworks, ex.frameworkKey || currentFwKey);
            const exMax =
              Math.max(1, exFw.weightMax1 + exFw.weightMax2 + exFw.weightMax3 + exFw.weightMax4) *
              Math.max(1, ex.subjects.length);
            const total = ex.subjects.reduce(
              (s, sub) => s + sub.periodicTest10 + sub.notebook5 + sub.enrichment5 + sub.termExam80,
              0
            );
            const pct = ex.subjects.length ? Math.round((total / exMax) * 100) : 0;
            const { grade } = calculateFrameworkGrade(pct, exFw);
            const active = activeCard?.id === ex.id;
            return (
              <button
                key={ex.id}
                type="button"
                onClick={() => {
                  setSelectedId(ex.id);
                  setEditing(null);
                }}
                className={`w-full text-left rounded-xl border p-4 transition-colors cursor-pointer ${
                  active
                    ? 'border-[#3B5BDB] bg-white dark:bg-[#131C31]'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between text-xs gap-2">
                  <span className="font-mono text-slate-500 dark:text-slate-400 truncate">
                    #{ex.rollNumber} · {exFw.name.split(' ')[0]} · {ex.term}
                  </span>
                  <span className="font-mono font-bold text-[#3B5BDB] dark:text-[#7493FF] shrink-0">
                    {grade}
                  </span>
                </div>
                <div className="mt-1 text-sm font-bold text-slate-900 dark:text-slate-100">
                  {ex.learnerName}
                </div>
                <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  {ex.gradeSection} · Attendance {ex.attendancePct}% · {pct}%
                </div>
              </button>
            );
          })}
        </div>

        {/* Editable Progress Card */}
        <div className="lg:col-span-8">
          {!activeCard ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-10 text-center text-sm text-slate-500">
              No exam records found. Click &ldquo;New Report Card&rdquo; to create one.
            </div>
          ) : (
            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-6 space-y-5">
              {/* Report Card Header */}
              <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
                <div className="space-y-2 flex-1 min-w-[240px]">
                  <div className="text-xs font-semibold uppercase tracking-wider text-[#3B5BDB] dark:text-[#7493FF]">
                    Academic Progress Card · {cardFramework.name}
                  </div>
                  {canEdit ? (
                    <div className="grid sm:grid-cols-2 gap-2 text-xs">
                      <input
                        value={activeCard.learnerName}
                        aria-label="Learner name"
                        onChange={(e) => updateCardField('learnerName', e.target.value)}
                        placeholder="Learner full name"
                        className="rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-bold text-slate-900 dark:text-slate-100"
                      />
                      <input
                        value={activeCard.rollNumber}
                        aria-label="Roll or learner ID number"
                        onChange={(e) => updateCardField('rollNumber', e.target.value)}
                        placeholder="Roll / Learner ID"
                        className="rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-mono"
                      />
                      <input
                        value={activeCard.gradeSection}
                        aria-label="Grade and section"
                        onChange={(e) => updateCardField('gradeSection', e.target.value)}
                        placeholder="Grade / Class"
                        className="rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5"
                      />
                      <select
                        aria-label="Card education framework"
                        value={activeCard.frameworkKey || currentFwKey}
                        onChange={(e) =>
                          updateCardField('frameworkKey', e.target.value as EducationFrameworkKey)
                        }
                        className="rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5"
                      >
                        {frameworks.map((fw) => (
                          <option key={fw.key} value={fw.key}>
                            {fw.name}
                          </option>
                        ))}
                      </select>
                      <select
                        aria-label="Term"
                        value={activeCard.term}
                        onChange={(e) => updateCardField('term', e.target.value)}
                        className="rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5"
                      >
                        {[...new Set([activeCard.term, ...cardFramework.termOptions])].map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        aria-label="Attendance percentage"
                        value={activeCard.attendancePct}
                        onChange={(e) =>
                          updateCardField(
                            'attendancePct',
                            Math.max(0, Math.min(100, Number(e.target.value) || 0))
                          )
                        }
                        placeholder="Attendance %"
                        className="rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-mono"
                      />
                      <input
                        value={activeCard.schoolNameOverride || ''}
                        aria-label="School name on report card"
                        onChange={(e) => updateCardField('schoolNameOverride', e.target.value)}
                        placeholder="School name (optional override)"
                        className="rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5"
                      />
                      <input
                        value={activeCard.principalName || ''}
                        aria-label="Principal name"
                        onChange={(e) => updateCardField('principalName', e.target.value)}
                        placeholder="Principal signature name"
                        className="rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5"
                      />
                    </div>
                  ) : (
                    <>
                      <h2 className="mt-1 text-xl font-bold text-slate-900 dark:text-slate-100">
                        {activeCard.learnerName}
                      </h2>
                      <p className="text-xs font-mono text-slate-500 dark:text-slate-400">
                        ID: {activeCard.rollNumber} · Class: {activeCard.gradeSection} · {activeCard.term}
                      </p>
                    </>
                  )}
                </div>

                <div className="text-right shrink-0">
                  <div className="text-xs text-slate-500 dark:text-slate-400">Overall Achievement</div>
                  <div
                    className={`font-mono text-2xl font-bold tabular-nums flex items-center justify-end gap-1.5 ${
                      summary.passed
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-red-600 dark:text-red-400'
                    }`}
                  >
                    <Award className="w-5 h-5" aria-hidden="true" />
                    {summary.grade} · {summary.pct}%
                  </div>
                  <div className="text-xs font-mono text-slate-500 dark:text-slate-400">
                    {summary.description || `Pt ${summary.gradePoint}`} · Pass {cardFramework.passPct}%
                  </div>
                </div>
              </div>

              {/* Editable Scholastic Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-left font-semibold text-slate-500 dark:text-slate-400">
                      <th className="py-2.5 pr-2">Subject</th>
                      <th className="py-2.5 px-1.5 text-right">{cardFramework.weightLabel1}</th>
                      <th className="py-2.5 px-1.5 text-right">{cardFramework.weightLabel2}</th>
                      <th className="py-2.5 px-1.5 text-right">{cardFramework.weightLabel3}</th>
                      <th className="py-2.5 px-1.5 text-right">{cardFramework.weightLabel4}</th>
                      <th className="py-2.5 px-2 text-right">Total</th>
                      <th className="py-2.5 px-2 text-right">Level</th>
                      {canEdit && <th className="py-2.5 pl-1 text-right no-print">Del</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {activeCard.subjects.map((sub) => {
                      const total =
                        sub.periodicTest10 + sub.notebook5 + sub.enrichment5 + sub.termExam80;
                      const pctSub = Math.round((total / maxPerSubject) * 100);
                      const { grade } = calculateFrameworkGrade(pctSub, cardFramework);
                      return (
                        <tr key={sub.id}>
                          <td className="py-2 pr-2 font-semibold text-slate-900 dark:text-slate-100 min-w-[140px]">
                            {canEdit ? (
                              <input
                                value={sub.subject}
                                aria-label={`Edit subject name ${sub.subject}`}
                                onChange={(e) => updateSubjectMeta(sub.id, 'subject', e.target.value)}
                                className="w-full rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2 py-1 text-xs font-semibold"
                              />
                            ) : (
                              sub.subject
                            )}
                          </td>
                          <td className="py-2 px-1.5 text-right font-mono tabular-nums">
                            {canEdit ? (
                              <input
                                type="number"
                                min={0}
                                max={cardFramework.weightMax1}
                                value={sub.periodicTest10}
                                onChange={(e) =>
                                  updateSubjectScore(
                                    sub.id,
                                    'periodicTest10',
                                    cardFramework.weightMax1,
                                    e.target.value
                                  )
                                }
                                className="w-12 text-right rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-1 py-1 text-xs"
                              />
                            ) : (
                              sub.periodicTest10
                            )}
                          </td>
                          <td className="py-2 px-1.5 text-right font-mono tabular-nums">
                            {canEdit ? (
                              <input
                                type="number"
                                min={0}
                                max={cardFramework.weightMax2}
                                value={sub.notebook5}
                                onChange={(e) =>
                                  updateSubjectScore(
                                    sub.id,
                                    'notebook5',
                                    cardFramework.weightMax2,
                                    e.target.value
                                  )
                                }
                                className="w-12 text-right rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-1 py-1 text-xs"
                              />
                            ) : (
                              sub.notebook5
                            )}
                          </td>
                          <td className="py-2 px-1.5 text-right font-mono tabular-nums">
                            {canEdit ? (
                              <input
                                type="number"
                                min={0}
                                max={cardFramework.weightMax3}
                                value={sub.enrichment5}
                                onChange={(e) =>
                                  updateSubjectScore(
                                    sub.id,
                                    'enrichment5',
                                    cardFramework.weightMax3,
                                    e.target.value
                                  )
                                }
                                className="w-12 text-right rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-1 py-1 text-xs"
                              />
                            ) : (
                              sub.enrichment5
                            )}
                          </td>
                          <td className="py-2 px-1.5 text-right font-mono tabular-nums">
                            {canEdit ? (
                              <input
                                type="number"
                                min={0}
                                max={cardFramework.weightMax4}
                                value={sub.termExam80}
                                onChange={(e) =>
                                  updateSubjectScore(
                                    sub.id,
                                    'termExam80',
                                    cardFramework.weightMax4,
                                    e.target.value
                                  )
                                }
                                className="w-14 text-right rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-1 py-1 text-xs"
                              />
                            ) : (
                              sub.termExam80
                            )}
                          </td>
                          <td className="py-2 px-2 text-right font-mono tabular-nums font-bold text-slate-900 dark:text-slate-100">
                            {total}
                          </td>
                          <td className="py-2 px-2 text-right font-mono font-bold text-[#3B5BDB] dark:text-[#7493FF] whitespace-nowrap">
                            {grade}
                          </td>
                          {canEdit && (
                            <td className="py-2 pl-1 text-right no-print">
                              <button
                                type="button"
                                onClick={() => {
                                  const base = editing || activeCard;
                                  setEditing({
                                    ...base,
                                    subjects: base.subjects.filter((s) => s.id !== sub.id),
                                  });
                                }}
                                aria-label={`Delete subject ${sub.subject}`}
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
                    value={newSubjectName}
                    onChange={(e) => setNewSubjectName(e.target.value)}
                    placeholder="Add subject (e.g. isiZulu / Life Orientation / Robotics)…"
                    className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 flex-1 min-w-[200px]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newSubjectName.trim()) return;
                      const base = editing || activeCard;
                      setEditing({
                        ...base,
                        subjects: [
                          ...base.subjects,
                          {
                            id: `sub-${Date.now().toString(36)}`,
                            subject: newSubjectName.trim(),
                            periodicTest10: Math.round(cardFramework.weightMax1 * 0.8),
                            notebook5: Math.round(cardFramework.weightMax2 * 0.8),
                            enrichment5: Math.round(cardFramework.weightMax3 * 0.8),
                            termExam80: Math.round(cardFramework.weightMax4 * 0.8),
                          },
                        ],
                      });
                      setNewSubjectName('');
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    Add subject
                  </button>
                </div>
              )}

              {/* Teacher Remarks & Co-Scholastic */}
              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
                <div className="grid sm:grid-cols-3 gap-4">
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="cbse-remarks"
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                    >
                      Class Teacher Notes &amp; Observation
                    </label>
                    {canEdit ? (
                      <textarea
                        id="cbse-remarks"
                        rows={2}
                        value={activeCard.teacherRemarks}
                        onChange={(e) => updateCardField('teacherRemarks', e.target.value)}
                        className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                      />
                    ) : (
                      <p className="text-sm text-slate-700 dark:text-slate-300">
                        {activeCard.teacherRemarks}
                      </p>
                    )}
                  </div>
                  <div>
                    <label
                      htmlFor="cbse-coschol"
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                    >
                      Co-Scholastic &amp; Weightage
                    </label>
                    {canEdit ? (
                      <div className="grid grid-cols-2 gap-2">
                        <select
                          id="cbse-coschol"
                          value={activeCard.coScholasticGrade}
                          onChange={(e) =>
                            updateCardField(
                              'coScholasticGrade',
                              e.target.value as CbseExamRecord['coScholasticGrade']
                            )
                          }
                          className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-2 text-xs"
                        >
                          <option value="A">Grade A</option>
                          <option value="B">Grade B</option>
                          <option value="C">Grade C</option>
                        </select>
                        <input
                          type="number"
                          min={10}
                          max={100}
                          aria-label="Term weightage percentage"
                          value={activeCard.termWeightPct}
                          onChange={(e) =>
                            updateCardField(
                              'termWeightPct',
                              Math.max(10, Math.min(100, Number(e.target.value) || 50))
                            )
                          }
                          className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-2 text-xs font-mono"
                        />
                      </div>
                    ) : (
                      <div className="text-xs font-mono text-slate-700 dark:text-slate-300">
                        Co-Scholastic {activeCard.coScholasticGrade} · {activeCard.termWeightPct}% weightage
                      </div>
                    )}
                  </div>
                </div>

                {canEdit && (
                  <div className="flex items-center justify-between gap-2 no-print">
                    {onDeleteExam ? (
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteExam(activeCard.id);
                          setEditing(null);
                          setSelectedId('');
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 dark:border-red-900 px-3 py-2 text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Delete Card
                      </button>
                    ) : (
                      <span />
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateExam({
                          ...(editing || activeCard),
                          updatedAt: new Date().toISOString(),
                        });
                        setEditing(null);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-4 py-2 text-xs font-semibold cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" aria-hidden="true" />
                      Save Evaluation
                    </button>
                  </div>
                )}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
};
