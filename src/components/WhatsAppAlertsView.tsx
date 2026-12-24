import React, { useState } from 'react';
import { MessageSquare, Send, CheckCircle2, Phone, Bell, ShieldCheck } from 'lucide-react';
import type { UserRecord, SchoolOrganization } from '../types/steamhub';

interface WhatsAppAlertsViewProps {
  activeUser: UserRecord | null;
  activeSchool: SchoolOrganization | null;
}

export const WhatsAppAlertsView: React.FC<WhatsAppAlertsViewProps> = ({ activeUser, activeSchool }) => {
  const [recipientGroup, setRecipientGroup] = useState<'all_parents' | 'grade_8' | 'grade_9' | 'absent_today'>('all_parents');
  const [template, setTemplate] = useState<string>('attendance');
  const [customMessage, setCustomMessage] = useState(
    'Dear Parent, this is an automated update from SteamHub Smart School. Please check your parent portal for today\'s attendance and homework updates.'
  );
  const [sentLogs, setSentLogs] = useState<Array<{ id: string; time: string; recipient: string; channel: string; text: string; status: string }>>([
    { id: 'wa-1', time: '10:45 AM', recipient: 'All Grade 8 Parents (142 recipients)', channel: 'WhatsApp Cloud API', text: 'Daily attendance reports published.', status: 'Delivered (99.2%)' },
    { id: 'wa-2', time: '08:15 AM', recipient: 'Thandi Mokoena (Parent)', channel: 'SMS Gateway', text: 'Ava Mokoena clocked in at North Campus.', status: 'Delivered' },
  ]);
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const handleSendBroadcast = (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    setNotice(null);
    setTimeout(() => {
      setSending(false);
      setSentLogs((prev) => [
        {
          id: `wa-${Date.now()}`,
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          recipient: recipientGroup === 'all_parents' ? 'All School Parents (310 recipients)' : recipientGroup,
          channel: template === 'whatsapp' ? 'WhatsApp Cloud API' : 'SMS + WhatsApp',
          text: customMessage.slice(0, 80) + '…',
          status: 'Delivered (100%)',
        },
        ...prev,
      ]);
      setNotice('Broadcast alert sent successfully across WhatsApp Cloud API and SMS gateway!');
    }, 700);
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <MessageSquare className="w-6 h-6 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            Smart WhatsApp &amp; SMS Parent Notifications
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Automate instant parent broadcasts for attendance, conduct updates, and fee reminders across {activeSchool?.name || 'SteamHub Campus'}.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
            <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
            WhatsApp Business API Connected
          </span>
        </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <form
          onSubmit={handleSendBroadcast}
          className="lg:col-span-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-4 shadow-xs"
        >
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
            <Send className="w-4 h-4 text-[#3B5BDB]" aria-hidden="true" />
            Compose Parent Broadcast
          </h2>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="wa-group" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Recipient Group
              </label>
              <select
                id="wa-group"
                value={recipientGroup}
                onChange={(e) => setRecipientGroup(e.target.value as any)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              >
                <option value="all_parents">All Parents &amp; Guardians (310)</option>
                <option value="grade_8">Grade 8 Cohort Parents</option>
                <option value="grade_9">Grade 9 Cohort Parents</option>
                <option value="absent_today">Parents of Students Absent Today</option>
              </select>
            </div>
            <div>
              <label htmlFor="wa-tpl" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Message Template
              </label>
              <select
                id="wa-tpl"
                value={template}
                onChange={(e) => {
                  setTemplate(e.target.value);
                  if (e.target.value === 'attendance') {
                    setCustomMessage('Dear Parent, your child was marked present on campus today via QR attendance at 07:55 AM. Have a wonderful day!');
                  } else if (e.target.value === 'fee') {
                    setCustomMessage('Dear Parent, a polite reminder that your monthly school fee invoice is due by the 1st of next month. Thank you for your support!');
                  } else {
                    setCustomMessage('Dear Parent, new homework assignments and lesson materials have been posted in the portal. Please log in to review.');
                  }
                }}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              >
                <option value="attendance">QR Attendance Arrival Notice</option>
                <option value="fee">Fee Payment Reminder</option>
                <option value="homework">Homework &amp; Course Update</option>
                <option value="custom">Custom Broadcast Message</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="wa-msg" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Message Body (Unicode &amp; Emoji supported)
            </label>
            <textarea
              id="wa-msg"
              rows={4}
              value={customMessage}
              onChange={(e) => setCustomMessage(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 font-mono"
            />
          </div>

          {notice && (
            <div className="rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 p-3 text-xs text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" aria-hidden="true" />
              <span>{notice}</span>
            </div>
          )}

          <div className="flex items-center justify-between pt-2">
            <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
              <Phone className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
              <span>Dispatches instantly via WhatsApp Cloud API &amp; SMS fallback</span>
            </div>
            <button
              type="submit"
              disabled={sending}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 text-xs font-semibold disabled:opacity-50 cursor-pointer shadow-xs"
            >
              <Send className="w-3.5 h-3.5" aria-hidden="true" />
              {sending ? 'Broadcasting…' : 'Send WhatsApp Broadcast'}
            </button>
          </div>
        </form>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-4 shadow-xs">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
            <Bell className="w-4 h-4 text-[#3B5BDB]" aria-hidden="true" />
            Automatic Triggers
          </h2>
          <div className="space-y-3 text-xs text-slate-600 dark:text-slate-300">
            <div className="rounded-lg border border-slate-100 dark:border-slate-800 p-3 bg-slate-50/60 dark:bg-slate-900">
              <div className="font-semibold text-slate-900 dark:text-slate-100">QR Attendance Clock-In</div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Sends instant WhatsApp message when student ID card is scanned at campus gate.
              </p>
              <span className="inline-block mt-2 px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300">
                Active
              </span>
            </div>

            <div className="rounded-lg border border-slate-100 dark:border-slate-800 p-3 bg-slate-50/60 dark:bg-slate-900">
              <div className="font-semibold text-slate-900 dark:text-slate-100">Behavior Merits &amp; Demerits</div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Notifies parents immediately whenever a teacher logs a positive merit or conduct flag.
              </p>
              <span className="inline-block mt-2 px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300">
                Active
              </span>
            </div>

            <div className="rounded-lg border border-slate-100 dark:border-slate-800 p-3 bg-slate-50/60 dark:bg-slate-900">
              <div className="font-semibold text-slate-900 dark:text-slate-100">Fee Statement Reminders</div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Automated monthly payment reminders dispatched 3 days prior to due date.
              </p>
              <span className="inline-block mt-2 px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300">
                Active
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-4 shadow-xs">
        <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">Recent Broadcast Dispatch History</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 font-semibold">
                <th className="py-2 px-3">Time</th>
                <th className="py-2 px-3">Recipient Group</th>
                <th className="py-2 px-3">Channel</th>
                <th className="py-2 px-3">Message Snippet</th>
                <th className="py-2 px-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300 font-mono">
              {sentLogs.map((lg) => (
                <tr key={lg.id}>
                  <td className="py-2.5 px-3">{lg.time}</td>
                  <td className="py-2.5 px-3 font-sans font-medium text-slate-900 dark:text-slate-100">{lg.recipient}</td>
                  <td className="py-2.5 px-3 font-sans">{lg.channel}</td>
                  <td className="py-2.5 px-3 text-slate-500 truncate max-w-xs">{lg.text}</td>
                  <td className="py-2.5 px-3 font-sans font-semibold text-emerald-600 dark:text-emerald-400">{lg.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
