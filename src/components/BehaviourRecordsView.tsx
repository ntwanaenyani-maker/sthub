import React, { useMemo, useState } from 'react';
import { Award, Plus, ShieldAlert, TrendingUp } from 'lucide-react';
import type {
  BehaviourCategory,
  BehaviourRecord,
  RoleKey,
  UserRecord,
} from '../types/steamhub';
import { isAdminRole, isLearnerLinkedToActor, resolveUserBranchId } from '../utils/rbac';
import { formatRelativeTime } from '../utils/storage';

interface BehaviourRecordsViewProps {
  records: BehaviourRecord[];
  categories: BehaviourCategory[];
  users: UserRecord[];
  activeUser: UserRecord;
  effectiveRole: RoleKey;
  scopedBranchId: string;
  onAddRecord: (payload: Omit<BehaviourRecord, 'id' | 'createdAt'>) => void;
  onAddCategory: (payload: Omit<BehaviourCategory, 'id'>) => void;
}

export const BehaviourRecordsView: React.FC<BehaviourRecordsViewProps> = ({
  records,
  categories,
  users,
  activeUser,
  effectiveRole,
  scopedBranchId,
  onAddRecord,
  onAddCategory,
}) => {
  const canRecord = isAdminRole(effectiveRole) || effectiveRole === 'teacher' || effectiveRole === 'regional_manager';
  const learners = useMemo(
    () =>
      users.filter((u) => {
        if (u.role !== 'learner') return false;
        if (effectiveRole === 'teacher' || effectiveRole === 'parent') {
          return isLearnerLinkedToActor(effectiveRole, activeUser, u.id);
        }
        if (scopedBranchId !== 'all' && resolveUserBranchId(u) !== scopedBranchId) return false;
        return true;
      }),
    [users, effectiveRole, activeUser, scopedBranchId]
  );

  const [learnerId, setLearnerId] = useState(learners[0]?.id || '');
  const [categoryId, setCategoryId] = useState(categories[0]?.id || '');
  const [customPoints, setCustomPoints] = useState(String(categories[0]?.points ?? 10));
  const [notes, setNotes] = useState('');
  const [filterKind, setFilterKind] = useState<'all' | 'merit' | 'issue'>('all');

  const [newCatLabel, setNewCatLabel] = useState('');
  const [newCatKind, setNewCatKind] = useState<'merit' | 'issue'>('merit');
  const [newCatPoints, setNewCatPoints] = useState('15');

  const visibleRecords = useMemo(() => {
    return records.filter((r) => {
      if (effectiveRole === 'learner' && r.learnerId !== activeUser.id) return false;
      if (effectiveRole === 'teacher' || effectiveRole === 'parent') {
        if (!isLearnerLinkedToActor(effectiveRole, activeUser, r.learnerId)) return false;
      }
      if (scopedBranchId !== 'all' && r.branchId !== scopedBranchId) return false;
      if (filterKind !== 'all' && r.kind !== filterKind) return false;
      return true;
    });
  }, [records, effectiveRole, activeUser, scopedBranchId, filterKind]);

  const studentScores = useMemo(() => {
    const map = new Map<string, { name: string; merits: number; issues: number; net: number }>();
    for (const r of visibleRecords) {
      const curr = map.get(r.learnerId) || { name: r.learnerName, merits: 0, issues: 0, net: 0 };
      if (r.kind === 'merit') curr.merits += 1;
      else curr.issues += 1;
      curr.net += r.points;
      map.set(r.learnerId, curr);
    }
    return [...map.entries()]
      .map(([id, s]) => ({ id, ...s }))
      .sort((a, b) => b.net - a.net);
  }, [visibleRecords]);

  const handleCategoryChange = (id: string) => {
    setCategoryId(id);
    const cat = categories.find((c) => c.id === id);
    if (cat) setCustomPoints(String(cat.points));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const target = learners.find((l) => l.id === learnerId) || learners[0];
    const cat = categories.find((c) => c.id === categoryId) || categories[0];
    if (!target || !cat) return;
    if (effectiveRole === 'teacher' && !isLearnerLinkedToActor(effectiveRole, activeUser, target.id)) {
      return;
    }
    const rawPts = Number(customPoints) || cat.points;
    const signedPts = cat.kind === 'issue' ? -Math.abs(rawPts) : Math.abs(rawPts);
    onAddRecord({
      learnerId: target.id,
      learnerName: target.displayName,
      branchId: resolveUserBranchId(target),
      categoryLabel: cat.label,
      kind: cat.kind,
      points: signedPts,
      notes: notes.trim() || `${cat.label} logged.`,
      recordedBy: activeUser.displayName,
    });
    setNotes('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Conduct Tracking · Merits & Disciplinary Log
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Behaviour records
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Track positive merits and disciplinary incidents using custom point scores with live student conduct trends.
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131C31] p-1 self-start sm:self-auto">
          {(['all', 'merit', 'issue'] as const).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setFilterKind(k)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                filterKind === k ? 'bg-[#3B5BDB] text-white' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {k === 'all' ? 'All Entries' : k === 'merit' ? 'Merits' : 'Issues'}
            </button>
          ))}
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-5">
        {/* Left: Log Incident + Categories */}
        <div className="lg:col-span-5 space-y-5">
          {canRecord && (
            <form
              onSubmit={handleSubmit}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-3.5"
            >
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Record student conduct entry
              </h2>
              <div>
                <label htmlFor="bh-student" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Learner
                </label>
                <select
                  id="bh-student"
                  value={learnerId}
                  onChange={(e) => setLearnerId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                >
                  {learners.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.displayName} ({l.region})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div className="col-span-2">
                  <label htmlFor="bh-cat" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Conduct category
                  </label>
                  <select
                    id="bh-cat"
                    value={categoryId}
                    onChange={(e) => handleCategoryChange(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label} ({c.points > 0 ? `+${c.points}` : c.points})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="bh-pts" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Points
                  </label>
                  <input
                    id="bh-pts"
                    type="number"
                    value={customPoints}
                    onChange={(e) => setCustomPoints(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="bh-notes" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Teacher note
                </label>
                <textarea
                  id="bh-notes"
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Describe observation or coaching follow-up…"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>
              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white py-2 text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                Save conduct entry
              </button>
            </form>
          )}

          {/* Conduct Standings */}
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 mb-3 flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-[#3B5BDB]" aria-hidden="true" />
              Conduct score summary
            </h2>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {studentScores.map((s) => (
                <div key={s.id} className="py-2.5 flex items-center justify-between text-xs">
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-slate-100">{s.name}</div>
                    <div className="text-slate-500 dark:text-slate-400">
                      {s.merits} merits · {s.issues} issues
                    </div>
                  </div>
                  <span
                    className={`font-mono text-sm font-bold tabular-nums ${
                      s.net >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'
                    }`}
                  >
                    {s.net >= 0 ? `+${s.net}` : s.net} pts
                  </span>
                </div>
              ))}
            </div>
          </section>

          {canRecord && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newCatLabel.trim()) return;
                const val = Math.abs(Number(newCatPoints) || 10);
                onAddCategory({
                  label: newCatLabel.trim(),
                  kind: newCatKind,
                  points: newCatKind === 'issue' ? -val : val,
                });
                setNewCatLabel('');
              }}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-3"
            >
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Add custom conduct category
              </h3>
              <div className="grid grid-cols-4 gap-2">
                <input
                  value={newCatLabel}
                  onChange={(e) => setNewCatLabel(e.target.value)}
                  placeholder="Category label"
                  className="col-span-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs"
                />
                <select
                  aria-label="Category type"
                  value={newCatKind}
                  onChange={(e) => setNewCatKind(e.target.value as 'merit' | 'issue')}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5 text-xs"
                >
                  <option value="merit">Merit (+)</option>
                  <option value="issue">Issue (-)</option>
                </select>
                <input
                  type="number"
                  min={1}
                  aria-label="Category points"
                  value={newCatPoints}
                  onChange={(e) => setNewCatPoints(e.target.value)}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5 text-xs font-mono"
                />
              </div>
              <button
                type="submit"
                className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer"
              >
                Add category
              </button>
            </form>
          )}
        </div>

        {/* Right: Behaviour Log Feed */}
        <section className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 self-start">
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 mb-3">
            Student & class conduct timeline
          </h2>
          {visibleRecords.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              No conduct records match your current filter.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {visibleRecords.map((rec) => (
                <div key={rec.id} className="py-3.5 flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3">
                    {rec.kind === 'merit' ? (
                      <Award className="w-4 h-4 text-emerald-500 mt-0.5 shrink-0" aria-hidden="true" />
                    ) : (
                      <ShieldAlert className="w-4 h-4 text-amber-500 mt-0.5 shrink-0" aria-hidden="true" />
                    )}
                    <div>
                      <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {rec.learnerName} · {rec.categoryLabel}
                      </div>
                      <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">{rec.notes}</p>
                      <div className="mt-1 text-[11px] text-slate-400 dark:text-slate-500">
                        Recorded by {rec.recordedBy} · {formatRelativeTime(rec.createdAt)}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`font-mono text-sm font-bold tabular-nums shrink-0 ${
                      rec.points >= 0
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-red-600 dark:text-red-400'
                    }`}
                  >
                    {rec.points >= 0 ? `+${rec.points}` : rec.points} pts
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
