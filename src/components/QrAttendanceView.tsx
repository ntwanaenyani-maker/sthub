import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Camera, CheckCircle2, Clock, Printer, QrCode, ScanLine, StopCircle } from 'lucide-react';
import type { BranchRecord, QrAttendanceRecord, RoleKey, UserRecord } from '../types/steamhub';
import { isAdminRole, isLearnerLinkedToActor, resolveUserBranchId } from '../utils/rbac';
import { Barcode128Svg, QrMatrixSvg } from './QrBarcodeSvg';

interface QrAttendanceViewProps {
  logs: QrAttendanceRecord[];
  users: UserRecord[];
  branches: BranchRecord[];
  activeUser: UserRecord;
  effectiveRole: RoleKey;
  scopedBranchId: string;
  onScanAttendance: (payload: {
    userId: string;
    cardCode: string;
    scanMethod: QrAttendanceRecord['scanMethod'];
  }) => void;
  onClockOut: (recordId: string) => void;
}

interface BarcodeDetectorLike {
  detect: (source: HTMLVideoElement) => Promise<Array<{ rawValue?: string }>>;
}

export const QrAttendanceView: React.FC<QrAttendanceViewProps> = ({
  logs,
  users,
  branches,
  activeUser,
  effectiveRole,
  scopedBranchId,
  onScanAttendance,
  onClockOut,
}) => {
  const canScanForCampus = isAdminRole(effectiveRole) || effectiveRole === 'teacher' || effectiveRole === 'regional_manager';
  const [scannerInput, setScannerInput] = useState('');
  const [scanStatus, setScanStatus] = useState<string | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const pollTimerRef = useRef<number | null>(null);

  const visibleUsers = useMemo(() => {
    return users.filter((u) => {
      if (effectiveRole === 'learner') return u.id === activeUser.id;
      if (effectiveRole === 'teacher' || effectiveRole === 'parent') {
        return (
          u.id === activeUser.id ||
          (u.role === 'learner' && isLearnerLinkedToActor(effectiveRole, activeUser, u.id))
        );
      }
      if (scopedBranchId !== 'all' && resolveUserBranchId(u) !== scopedBranchId) return false;
      return true;
    });
  }, [users, effectiveRole, activeUser, scopedBranchId]);

  const visibleLogs = useMemo(() => {
    return logs.filter((l) => {
      if (effectiveRole === 'learner') return l.userId === activeUser.id;
      if (effectiveRole === 'teacher' || effectiveRole === 'parent') {
        return (
          l.userId === activeUser.id ||
          isLearnerLinkedToActor(effectiveRole, activeUser, l.userId)
        );
      }
      if (scopedBranchId !== 'all' && l.branchId !== scopedBranchId) return false;
      return true;
    });
  }, [logs, effectiveRole, activeUser, scopedBranchId]);

  const stopCamera = () => {
    if (pollTimerRef.current) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) track.stop();
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => stopCamera, []);

  const processScannedCode = (rawCode: string, method: QrAttendanceRecord['scanMethod']) => {
    const clean = rawCode.trim().toUpperCase();
    if (!clean) return;
    const matched = users.find((u) => `SH-${u.id.toUpperCase()}` === clean || u.username.toUpperCase() === clean);
    if (!matched) {
      setScanStatus(`No student or staff card found for "${clean}".`);
      return;
    }
    if (
      effectiveRole === 'teacher' &&
      matched.id !== activeUser.id &&
      (matched.role !== 'learner' || !isLearnerLinkedToActor(effectiveRole, activeUser, matched.id))
    ) {
      setScanStatus(`Access restricted: ${matched.displayName} is not linked to your teacher profile.`);
      return;
    }
    onScanAttendance({
      userId: matched.id,
      cardCode: `SH-${matched.id.toUpperCase()}`,
      scanMethod: method,
    });
    setScanStatus(`Recorded QR/Barcode check-in for ${matched.displayName}.`);
  };

  const startCameraScanner = async () => {
    setCameraError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Camera access is not available in this browser context. Use external scanner input or ID card scan below.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      streamRef.current = stream;
      setCameraActive(true);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => undefined);
      }
      const DetectorCtor = (window as unknown as { BarcodeDetector?: new (opts: { formats: string[] }) => BarcodeDetectorLike }).BarcodeDetector;
      if (DetectorCtor && videoRef.current) {
        const detector = new DetectorCtor({ formats: ['qr_code', 'code_128'] });
        pollTimerRef.current = window.setInterval(async () => {
          if (!videoRef.current || videoRef.current.readyState < 2) return;
          try {
            const codes = await detector.detect(videoRef.current);
            const hit = codes[0]?.rawValue;
            if (hit) {
              processScannedCode(hit, 'webcam_qr');
              stopCamera();
            }
          } catch {
            // Continue polling cleanly
          }
        }, 650);
      }
    } catch {
      setCameraError('Unable to access webcam. Check browser permissions or use the barcode scanner input.');
      stopCamera();
    }
  };

  const avgHours = useMemo(() => {
    const completed = visibleLogs.filter((l) => typeof l.hoursWorked === 'number');
    if (completed.length === 0) return '0.0';
    const total = completed.reduce((s, l) => s + (l.hoursWorked || 0), 0);
    return (total / completed.length).toFixed(2);
  }, [visibleLogs]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Smart School QR Code Attendance · ID Badges & Clock-In/Out
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            QR & barcode attendance
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Auto-generated QR and Code-128 ID cards, webcam or external barcode scanner check-in, late arrival flags, and campus hours calculation.
          </p>
        </div>

        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131C31] px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer self-start sm:self-auto"
        >
          <Printer className="w-3.5 h-3.5" aria-hidden="true" />
          Print ID cards
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-3 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Scans recorded</div>
          <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {visibleLogs.length}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Late arrivals</div>
          <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-amber-600 dark:text-amber-400">
            {visibleLogs.filter((l) => l.status === 'late').length}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Avg campus hours</div>
          <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#3B5BDB] dark:text-[#7493FF]">
            {avgHours}h
          </div>
        </div>
      </div>

      {/* Camera & External Scanner Panel */}
      {canScanForCampus && (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-4 no-print">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <ScanLine className="w-4 h-4 text-[#3B5BDB]" aria-hidden="true" />
                Camera & external barcode scanner
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Scan with a USB/Bluetooth barcode scanner (e.g. SH-U-LEARNER-1) or activate live webcam QR detection. Arrivals after 08:00 are flagged Late automatically.
              </p>
            </div>
            {!cameraActive ? (
              <button
                type="button"
                onClick={() => void startCameraScanner()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                Start webcam scanner
              </button>
            ) : (
              <button
                type="button"
                onClick={stopCamera}
                className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 text-white px-3 py-2 text-xs font-semibold cursor-pointer"
              >
                <StopCircle className="w-3.5 h-3.5" aria-hidden="true" />
                Stop webcam
              </button>
            )}
          </div>

          {cameraError && (
            <div className="rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 px-3.5 py-2 text-xs text-amber-800 dark:text-amber-300">
              {cameraError}
            </div>
          )}

          {cameraActive && (
            <div className="max-w-sm overflow-hidden rounded-lg border border-slate-200 dark:border-slate-700 bg-black">
              <video ref={videoRef} muted playsInline className="w-full aspect-video object-cover" />
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              processScannedCode(scannerInput, 'external_scanner');
              setScannerInput('');
            }}
            className="flex flex-wrap gap-2"
          >
            <input
              value={scannerInput}
              onChange={(e) => setScannerInput(e.target.value)}
              placeholder="Scan or enter ID card code (e.g. SH-U-LEARNER-1)…"
              aria-label="External barcode or ID card scanner input"
              className="flex-1 min-w-[220px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100"
            />
            <button
              type="submit"
              className="rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-4 py-2 text-xs font-semibold cursor-pointer"
            >
              Log scan
            </button>
          </form>

          {scanStatus && (
            <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              {scanStatus}
            </p>
          )}
        </section>
      )}

      {/* ID Card QR & Barcode Badges */}
      <section className="space-y-3">
        <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
          <QrCode className="w-4 h-4 text-[#3B5BDB]" aria-hidden="true" />
          Student & staff QR/barcode ID cards
        </h2>
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {visibleUsers.slice(0, 6).map((u) => {
            const cardCode = `SH-${u.id.toUpperCase()}`;
            const branch = branches.find((b) => b.id === resolveUserBranchId(u));
            return (
              <article
                key={u.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-4 flex flex-col justify-between gap-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {branch?.name || u.region}
                    </div>
                    <h3 className="mt-0.5 text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                      {u.displayName}
                    </h3>
                    <div className="text-xs font-mono text-slate-500 dark:text-slate-400">
                      {u.role} · {cardCode}
                    </div>
                  </div>
                  <QrMatrixSvg value={cardCode} sizePx={78} label={`QR ID badge for ${u.displayName}`} />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <Barcode128Svg code={cardCode} height={28} />
                  {canScanForCampus && (
                    <button
                      type="button"
                      onClick={() => processScannedCode(cardCode, 'webcam_qr')}
                      className="rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-semibold text-[#3B5BDB] dark:text-[#7493FF] hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer no-print"
                    >
                      Scan check-in
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* In/Out Time & Hours Log Table */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] overflow-x-auto">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2">
          <Clock className="w-4 h-4 text-[#3B5BDB]" aria-hidden="true" />
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
            In/Out timestamps & total campus hours
          </h2>
        </div>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-xs font-semibold text-slate-500 dark:text-slate-400">
              <th className="py-3 px-4">Person</th>
              <th className="py-3 px-4">Card Code</th>
              <th className="py-3 px-4">Date</th>
              <th className="py-3 px-4">Clock In</th>
              <th className="py-3 px-4">Clock Out</th>
              <th className="py-3 px-4 text-right">Hours</th>
              <th className="py-3 px-4">Punctuality</th>
              {canScanForCampus && <th className="py-3 px-4 text-right no-print">Action</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {visibleLogs.map((rec) => (
              <tr key={rec.id}>
                <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                  {rec.userName}
                  <div className="text-xs text-slate-500 dark:text-slate-400">{rec.role}</div>
                </td>
                <td className="py-3 px-4 font-mono text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                  {rec.cardCode}
                </td>
                <td className="py-3 px-4 font-mono text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                  {rec.date}
                </td>
                <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-900 dark:text-slate-100">
                  {rec.clockInAt}
                </td>
                <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-600 dark:text-slate-300">
                  {rec.clockOutAt || 'Active on campus'}
                </td>
                <td className="py-3 px-4 text-right font-mono tabular-nums text-xs font-semibold text-slate-900 dark:text-slate-100">
                  {typeof rec.hoursWorked === 'number' ? `${rec.hoursWorked.toFixed(2)}h` : '—'}
                </td>
                <td className="py-3 px-4 text-xs font-semibold whitespace-nowrap">
                  <span className={rec.status === 'on_time' ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}>
                    {rec.status === 'on_time' ? 'On time' : 'Late arrival'}
                  </span>
                </td>
                {canScanForCampus && (
                  <td className="py-3 px-4 text-right whitespace-nowrap no-print">
                    {!rec.clockOutAt ? (
                      <button
                        type="button"
                        onClick={() => onClockOut(rec.id)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#3B5BDB] dark:text-[#7493FF] hover:underline cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        Clock out
                      </button>
                    ) : (
                      <span className="text-xs text-slate-400">Logged</span>
                    )}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
};
