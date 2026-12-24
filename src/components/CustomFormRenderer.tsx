import React, { useState } from 'react';
import { CheckCircle2, ClipboardList, ExternalLink, Send, SlidersHorizontal, Star } from 'lucide-react';
import type {
  CustomFormConfig,
  FormSubmissionRecord,
  NavSection,
  RoleKey,
  UserRecord,
  WhatsAppConfig,
} from '../types/steamhub';
import { isAdminRole } from '../utils/rbac';
import { buildWhatsAppHref } from './WhatsAppWidget';

interface CustomFormRendererProps {
  form: CustomFormConfig;
  activeUser: UserRecord | null;
  effectiveRole: RoleKey;
  whatsappConfig?: WhatsAppConfig;
  onRecordSubmission: (record: FormSubmissionRecord) => void;
}

export const CustomFormRenderer: React.FC<CustomFormRendererProps> = ({
  form,
  activeUser,
  effectiveRole,
  whatsappConfig,
  onRecordSubmission,
}) => {
  const [values, setValues] = useState<Record<string, string | boolean>>(() => {
    const init: Record<string, string | boolean> = {};
    for (const f of form.fields) {
      if (f.type === 'checkbox') init[f.label] = false;
      else if (f.type === 'select' && f.options?.length) init[f.label] = f.options[0];
      else if (f.type === 'rating') init[f.label] = '5';
      else init[f.label] = '';
    }
    return init;
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedRecord, setSubmittedRecord] = useState<FormSubmissionRecord | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    for (const f of form.fields) {
      if (!f.required) continue;
      const v = values[f.label];
      if (f.type === 'checkbox' ? v !== true : !v || String(v).trim().length === 0) {
        setError(`Please complete required field: ${f.label}`);
        return;
      }
    }

    setBusy(true);
    try {
      const resp = await fetch('/api/forms/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          formId: form.id,
          formTitle: form.title,
          submittedBy: activeUser ? `${activeUser.displayName}` : 'Visitor',
          submittedByRole: effectiveRole,
          answers: values,
        }),
      });
      const data = await resp.json().catch(() => null);
      if (!resp.ok) {
        setError(data?.error || 'Could not submit form right now.');
        return;
      }
      const record: FormSubmissionRecord = data?.submission || {
        id: `fsub-${Date.now().toString(36)}`,
        formId: form.id,
        formTitle: form.title,
        submittedBy: activeUser?.displayName || 'Visitor',
        submittedByRole: effectiveRole,
        answers: { ...values },
        createdAt: new Date().toISOString(),
      };
      onRecordSubmission(record);
      setSubmittedRecord(record);
    } catch {
      const localRecord: FormSubmissionRecord = {
        id: `fsub-${Date.now().toString(36)}`,
        formId: form.id,
        formTitle: form.title,
        submittedBy: activeUser?.displayName || 'Visitor',
        submittedByRole: effectiveRole,
        answers: { ...values },
        createdAt: new Date().toISOString(),
      };
      onRecordSubmission(localRecord);
      setSubmittedRecord(localRecord);
    } finally {
      setBusy(false);
    }
  };

  if (submittedRecord) {
    const waSummary = `${form.title}\nSubmitted by: ${submittedRecord.submittedBy}\n${Object.entries(
      submittedRecord.answers
    )
      .map(([k, v]) => `- ${k}: ${String(v)}`)
      .join('\n')}`;

    return (
      <div
        role="status"
        className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30 p-5 space-y-3"
      >
        <div className="flex items-start gap-2.5 text-emerald-900 dark:text-emerald-200">
          <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <div className="text-sm font-bold">{form.title}</div>
            <p className="mt-1 text-xs leading-relaxed">
              {form.successMessage || 'Your submission has been recorded.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="button"
            onClick={() => setSubmittedRecord(null)}
            className="rounded-lg border border-emerald-300 dark:border-emerald-700 bg-white dark:bg-[#131C31] px-3 py-1.5 text-xs font-semibold text-emerald-900 dark:text-emerald-200 cursor-pointer"
          >
            Submit another response
          </button>

          {form.sendToWhatsApp && whatsappConfig?.enabled && whatsappConfig.phoneNumber && (
            <a
              href={buildWhatsAppHref(whatsappConfig.phoneNumber, waSummary)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 text-xs font-semibold"
            >
              Send copy via WhatsApp
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
          )}
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-3 py-2 text-xs text-red-800 dark:text-red-300"
        >
          {error}
        </div>
      )}

      {form.fields.map((fld) => {
        const val = values[fld.label];
        const inputId = `${form.id}-${fld.id}`;

        if (fld.type === 'checkbox') {
          return (
            <label
              key={fld.id}
              htmlFor={inputId}
              className="flex items-start gap-2.5 text-xs text-slate-800 dark:text-slate-200 cursor-pointer"
            >
              <input
                id={inputId}
                type="checkbox"
                checked={val === true}
                onChange={(e) => setValues((prev) => ({ ...prev, [fld.label]: e.target.checked }))}
                className="mt-0.5 w-4 h-4 accent-[#3B5BDB]"
              />
              <span>
                {fld.label}
                {fld.required && <span className="text-red-500 ml-0.5">*</span>}
              </span>
            </label>
          );
        }

        return (
          <div key={fld.id}>
            <label
              htmlFor={inputId}
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
            >
              {fld.label}
              {fld.required && <span className="text-red-500 ml-0.5">*</span>}
            </label>

            {fld.type === 'textarea' ? (
              <textarea
                id={inputId}
                rows={3}
                required={fld.required}
                value={String(val || '')}
                placeholder={fld.placeholder}
                onChange={(e) => setValues((prev) => ({ ...prev, [fld.label]: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F172A] px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              />
            ) : fld.type === 'select' ? (
              <select
                id={inputId}
                required={fld.required}
                value={String(val || '')}
                onChange={(e) => setValues((prev) => ({ ...prev, [fld.label]: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F172A] px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              >
                {(fld.options || ['Option A', 'Option B']).map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            ) : fld.type === 'rating' ? (
              <div className="flex items-center gap-1.5" role="radiogroup" aria-label={fld.label}>
                {[1, 2, 3, 4, 5].map((num) => {
                  const active = Number(val || 0) >= num;
                  return (
                    <button
                      key={num}
                      type="button"
                      onClick={() => setValues((prev) => ({ ...prev, [fld.label]: String(num) }))}
                      aria-label={`Rate ${num} of 5`}
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-mono cursor-pointer ${
                        active
                          ? 'border-amber-400 bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300'
                          : 'border-slate-200 dark:border-slate-700 text-slate-500'
                      }`}
                    >
                      <Star className={`w-3.5 h-3.5 ${active ? 'fill-current' : ''}`} />
                      {num}
                    </button>
                  );
                })}
              </div>
            ) : (
              <input
                id={inputId}
                type={fld.type === 'email' ? 'email' : fld.type === 'phone' ? 'tel' : 'text'}
                required={fld.required}
                value={String(val || '')}
                placeholder={fld.placeholder}
                onChange={(e) => setValues((prev) => ({ ...prev, [fld.label]: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F172A] px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              />
            )}
          </div>
        );
      })}

      <button
        type="submit"
        disabled={busy}
        className="inline-flex items-center gap-2 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] disabled:opacity-60 text-white px-4 py-2 text-xs font-semibold cursor-pointer"
      >
        <Send className="w-3.5 h-3.5" aria-hidden="true" />
        {busy ? 'Submitting…' : form.submitLabel || 'Submit'}
      </button>
    </form>
  );
};

interface FormsDirectoryViewProps {
  forms: CustomFormConfig[];
  submissions: FormSubmissionRecord[];
  activeUser: UserRecord;
  effectiveRole: RoleKey;
  whatsappConfig?: WhatsAppConfig;
  onRecordSubmission: (record: FormSubmissionRecord) => void;
  onNavigate: (section: NavSection) => void;
}

export const FormsDirectoryView: React.FC<FormsDirectoryViewProps> = ({
  forms,
  submissions,
  activeUser,
  effectiveRole,
  whatsappConfig,
  onRecordSubmission,
  onNavigate,
}) => {
  const isAdmin = isAdminRole(effectiveRole);
  const visibleForms = forms.filter((f) => f.published || isAdmin);
  const [selectedFormId, setSelectedFormId] = useState<string>(visibleForms[0]?.id || '');

  const currentForm = visibleForms.find((f) => f.id === selectedFormId) || visibleForms[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Campus Intake · Custom Registration, Consent & Support Forms
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Campus forms
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Complete event registrations, hardware requests, and feedback surveys directly inside SteamHub.
          </p>
        </div>

        {isAdmin && (
          <button
            type="button"
            onClick={() => onNavigate('settings')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131C31] hover:bg-slate-50 dark:hover:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
            Manage forms & responses
          </button>
        )}
      </div>

      {visibleForms.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-8 text-center">
          <ClipboardList className="w-8 h-8 text-slate-400 mx-auto mb-2" aria-hidden="true" />
          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            No published forms right now
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Administrators can create and publish new custom forms in Settings & Addons.
          </p>
        </div>
      ) : (
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 space-y-2">
            {visibleForms.map((f) => {
              const active = currentForm?.id === f.id;
              const count = submissions.filter((s) => s.formId === f.id).length;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setSelectedFormId(f.id)}
                  className={`w-full text-left rounded-xl border p-4 transition-colors cursor-pointer ${
                    active
                      ? 'border-[#3B5BDB] bg-blue-50/40 dark:bg-blue-950/20'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                    <span>{f.fields.length} fields</span>
                    {!f.published && <span className="font-semibold text-amber-600">Draft</span>}
                    {isAdmin && (
                      <span className="font-mono tabular-nums">{count} responses</span>
                    )}
                  </div>
                  <div className="mt-1 text-sm font-bold text-slate-900 dark:text-slate-100">
                    {f.title}
                  </div>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                    {f.description}
                  </p>
                </button>
              );
            })}
          </div>

          <div className="lg:col-span-8">
            {currentForm && (
              <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-6 space-y-5">
                <div>
                  <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                    {currentForm.title}
                  </h2>
                  {currentForm.description && (
                    <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                      {currentForm.description}
                    </p>
                  )}
                </div>
                <CustomFormRenderer
                  key={currentForm.id}
                  form={currentForm}
                  activeUser={activeUser}
                  effectiveRole={effectiveRole}
                  whatsappConfig={whatsappConfig}
                  onRecordSubmission={onRecordSubmission}
                />
              </section>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
