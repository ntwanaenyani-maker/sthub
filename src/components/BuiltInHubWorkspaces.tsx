import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  RotateCcw,
  ChevronRight,
  Download,
  Undo2,
  Trash2,
  Pencil,
  Square,
  Circle,
  Minus,
  Type,
  Trophy,
} from 'lucide-react';

interface TypingLesson {
  id: string;
  track: 'Coding' | 'STEAM Facts' | 'Speed Drill';
  title: string;
  text: string;
}

const TYPING_LESSONS: TypingLesson[] = [
  {
    id: 'code-1',
    track: 'Coding',
    title: 'Python loops and sensors',
    text: 'for reading in sensors: if reading < 18: rover.turn(45) else: rover.forward()',
  },
  {
    id: 'code-2',
    track: 'Coding',
    title: 'JavaScript event handler',
    text: 'function launchLab(name) { const active = name.trim(); return active.length > 0; }',
  },
  {
    id: 'fact-1',
    track: 'STEAM Facts',
    title: 'Micro:bit robotics basics',
    text: 'Every autonomous rover repeats a simple loop: sense the environment, decide an action, and drive the motors.',
  },
  {
    id: 'fact-2',
    track: 'STEAM Facts',
    title: 'Balanced data in AI',
    text: 'Machine learning models perform fairly when their training samples represent diverse lighting, angles, and examples.',
  },
  {
    id: 'drill-1',
    track: 'Speed Drill',
    title: 'Home row precision',
    text: 'ask dad sad lad fall all flask glad half dash flash glass shall add',
  },
  {
    id: 'drill-2',
    track: 'Speed Drill',
    title: 'Symbols and numbers',
    text: 'pin = 14; voltage = 3.3; pwm = (speed * 255) / 100; delay(120);',
  },
];

const BEST_WPM_KEY = 'steamhub_typing_best_wpm';

export const TypingTrainerWorkspace: React.FC = () => {
  const [lessonIndex, setLessonIndex] = useState(0);
  const [typed, setTyped] = useState('');
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [finishedAt, setFinishedAt] = useState<number | null>(null);
  const [now, setNow] = useState(Date.now());
  const [bestWpm, setBestWpm] = useState<number>(() => {
    try {
      return Number(localStorage.getItem(BEST_WPM_KEY) || 0);
    } catch {
      return 0;
    }
  });
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const lesson = TYPING_LESSONS[lessonIndex];

  useEffect(() => {
    inputRef.current?.focus();
  }, [lessonIndex]);

  useEffect(() => {
    if (!startedAt || finishedAt) return;
    const id = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [startedAt, finishedAt]);

  const metrics = useMemo(() => {
    const target = lesson.text;
    let correct = 0;
    let errors = 0;
    for (let i = 0; i < typed.length; i++) {
      if (typed[i] === target[i]) correct += 1;
      else errors += 1;
    }
    const elapsedMs = startedAt ? (finishedAt ?? now) - startedAt : 0;
    const minutes = Math.max(elapsedMs / 60000, 1 / 60);
    const wpm = startedAt ? Math.round((correct / 5) / minutes) : 0;
    const accuracy = typed.length > 0 ? Math.round((correct / typed.length) * 100) : 100;
    const progress = Math.min(100, Math.round((typed.length / target.length) * 100));
    return { correct, errors, elapsedSec: Math.floor(elapsedMs / 1000), wpm, accuracy, progress };
  }, [typed, lesson.text, startedAt, finishedAt, now]);

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    if (finishedAt) return;
    const value = e.target.value.slice(0, lesson.text.length);
    if (!startedAt && value.length > 0) {
      const ts = Date.now();
      setStartedAt(ts);
      setNow(ts);
    }
    setTyped(value);
    if (value.length === lesson.text.length) {
      const doneTs = Date.now();
      setFinishedAt(doneTs);
      const mins = Math.max((doneTs - (startedAt ?? doneTs)) / 60000, 1 / 60);
      let correct = 0;
      for (let i = 0; i < value.length; i++) {
        if (value[i] === lesson.text[i]) correct += 1;
      }
      const finalWpm = Math.round((correct / 5) / mins);
      if (finalWpm > bestWpm) {
        setBestWpm(finalWpm);
        try {
          localStorage.setItem(BEST_WPM_KEY, String(finalWpm));
        } catch {
          // ignore storage quota errors
        }
      }
    }
  };

  const resetLesson = (nextIndex = lessonIndex) => {
    setLessonIndex(nextIndex);
    setTyped('');
    setStartedAt(null);
    setFinishedAt(null);
    setTimeout(() => inputRef.current?.focus(), 0);
  };

  return (
    <div className="h-full overflow-y-auto bg-[#F6F7FA] dark:bg-[#0B1120] p-4 sm:p-8">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Track switcher */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {TYPING_LESSONS.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                onClick={() => resetLesson(idx)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  idx === lessonIndex
                    ? 'bg-[#3B5BDB] text-white'
                    : 'bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                {item.track}: {item.title}
              </button>
            ))}
          </div>
          <div className="inline-flex items-center gap-1.5 text-xs font-mono font-semibold text-amber-700 dark:text-amber-400">
            <Trophy className="w-4 h-4" aria-hidden="true" />
            Best: {bestWpm} WPM
          </div>
        </div>

        {/* Metrics row */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-4">
            <div className="text-xs text-slate-500 dark:text-slate-400">Speed</div>
            <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
              {metrics.wpm} <span className="text-xs font-medium text-slate-500">WPM</span>
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-4">
            <div className="text-xs text-slate-500 dark:text-slate-400">Accuracy</div>
            <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
              {metrics.accuracy}%
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-4">
            <div className="text-xs text-slate-500 dark:text-slate-400">Errors</div>
            <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-red-600 dark:text-red-400">
              {metrics.errors}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-4">
            <div className="text-xs text-slate-500 dark:text-slate-400">Time</div>
            <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
              {metrics.elapsedSec}s
            </div>
          </div>
        </div>

        {/* Typing stage */}
        <div
          onClick={() => inputRef.current?.focus()}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-6 cursor-text"
        >
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-3">
            <span>{lesson.title}</span>
            <span className="font-mono tabular-nums">{metrics.progress}% complete</span>
          </div>
          <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden mb-5">
            <div
              className="h-full bg-[#3B5BDB] transition-all duration-150"
              style={{ width: `${metrics.progress}%` }}
            />
          </div>

          <div
            aria-live="off"
            className="font-mono text-lg sm:text-xl leading-relaxed tracking-wide break-words whitespace-pre-wrap select-none"
          >
            {lesson.text.split('').map((ch, idx) => {
              let cls = 'text-slate-400 dark:text-slate-500';
              if (idx < typed.length) {
                cls =
                  typed[idx] === ch
                    ? 'text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 rounded-xs'
                    : 'text-red-700 dark:text-red-400 bg-red-100 dark:bg-red-950/60 underline rounded-xs';
              } else if (idx === typed.length && !finishedAt) {
                cls = 'text-slate-900 dark:text-white border-b-2 border-[#3B5BDB] bg-indigo-50/70 dark:bg-indigo-950/50';
              }
              return (
                <span key={idx} className={cls}>
                  {ch}
                </span>
              );
            })}
          </div>

          <textarea
            ref={inputRef}
            value={typed}
            onChange={handleChange}
            spellCheck={false}
            autoCapitalize="off"
            autoComplete="off"
            autoCorrect="off"
            aria-label="Start typing the highlighted prompt"
            placeholder="Start typing here to begin the timer…"
            className="mt-5 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3.5 py-2.5 font-mono text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#3B5BDB]/40 resize-none"
            rows={2}
          />
        </div>

        {/* Actions / Completion */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-sm text-slate-600 dark:text-slate-400">
            {finishedAt
              ? `Lesson complete: ${metrics.wpm} WPM at ${metrics.accuracy}% accuracy.`
              : 'Works offline. Type the exact prompt above to complete this drill.'}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => resetLesson(lessonIndex)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131C31] px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              Retry
            </button>
            <button
              type="button"
              onClick={() => resetLesson((lessonIndex + 1) % TYPING_LESSONS.length)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] px-3.5 py-2 text-xs font-semibold text-white cursor-pointer"
            >
              Next lesson
              <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

type DrawTool = 'pen' | 'rect' | 'circle' | 'line' | 'text';
type CanvasBg = 'light' | 'grid' | 'dark' | 'cream';

const PALETTE = ['#0F172A', '#3B5BDB', '#0D9488', '#D97706', '#DC2626', '#7C3AED', '#FFFFFF', '#059669'];

export const DesignStudioWorkspace: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [tool, setTool] = useState<DrawTool>('pen');
  const [color, setColor] = useState('#3B5BDB');
  const [brushSize, setBrushSize] = useState(4);
  const [bgStyle, setBgStyle] = useState<CanvasBg>('grid');
  const [stampText, setStampText] = useState('STEAM4Kids Project');
  const [history, setHistory] = useState<string[]>([]);
  const drawingRef = useRef<{ active: boolean; startX: number; startY: number; snapshot: ImageData | null }>({
    active: false,
    startX: 0,
    startY: 0,
    snapshot: null,
  });

  const paintBackground = (ctx: CanvasRenderingContext2D, width: number, height: number, style: CanvasBg) => {
    if (style === 'dark') {
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(0, 0, width, height);
    } else if (style === 'cream') {
      ctx.fillStyle = '#FEF9EE';
      ctx.fillRect(0, 0, width, height);
    } else {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, width, height);
    }
    if (style === 'grid') {
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 1;
      for (let x = 32; x < width; x += 32) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
      }
      for (let y = 32; y < height; y += 32) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }
    }
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    paintBackground(ctx, canvas.width, canvas.height, bgStyle);
    ctx.fillStyle = bgStyle === 'dark' ? '#E2E8F0' : '#0F172A';
    ctx.font = 'bold 28px "Bricolage Grotesque", sans-serif';
    ctx.fillText('My Innovation Poster', 48, 72);
    ctx.fillStyle = bgStyle === 'dark' ? '#94A3B8' : '#64748B';
    ctx.font = '15px "DM Sans", sans-serif';
    ctx.fillText('Sketch circuits, draw pitch diagrams, add labels, and export PNG.', 48, 102);
    setHistory([canvas.toDataURL('image/png')]);
  }, [bgStyle]);

  const getCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) * canvas.width) / rect.width,
      y: ((e.clientY - rect.top) * canvas.height) / rect.height,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const { x, y } = getCoords(e);

    if (tool === 'text') {
      ctx.fillStyle = color;
      ctx.font = `bold ${Math.max(16, brushSize * 5)}px "DM Sans", sans-serif`;
      ctx.fillText(stampText.trim() || 'Label', x, y);
      setHistory((prev) => [...prev.slice(-19), canvas.toDataURL('image/png')]);
      return;
    }

    canvas.setPointerCapture(e.pointerId);
    drawingRef.current = {
      active: true,
      startX: x,
      startY: y,
      snapshot: ctx.getImageData(0, 0, canvas.width, canvas.height),
    };
    ctx.strokeStyle = color;
    ctx.lineWidth = brushSize;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (tool === 'pen') {
      ctx.beginPath();
      ctx.moveTo(x, y);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current.active) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const { x, y } = getCoords(e);
    const { startX, startY, snapshot } = drawingRef.current;

    if (tool === 'pen') {
      ctx.lineTo(x, y);
      ctx.stroke();
      return;
    }

    if (snapshot) ctx.putImageData(snapshot, 0, 0);
    ctx.strokeStyle = color;
    ctx.lineWidth = brushSize;
    ctx.beginPath();
    if (tool === 'rect') {
      ctx.strokeRect(startX, startY, x - startX, y - startY);
    } else if (tool === 'circle') {
      const r = Math.hypot(x - startX, y - startY);
      ctx.arc(startX, startY, r, 0, Math.PI * 2);
      ctx.stroke();
    } else if (tool === 'line') {
      ctx.moveTo(startX, startY);
      ctx.lineTo(x, y);
      ctx.stroke();
    }
  };

  const handlePointerUp = () => {
    if (!drawingRef.current.active) return;
    drawingRef.current.active = false;
    drawingRef.current.snapshot = null;
    const canvas = canvasRef.current;
    if (canvas) {
      setHistory((prev) => [...prev.slice(-19), canvas.toDataURL('image/png')]);
    }
  };

  const handleUndo = () => {
    if (history.length <= 1) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const nextHistory = history.slice(0, -1);
    const img = new Image();
    img.onload = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0);
    };
    img.src = nextHistory[nextHistory.length - 1];
    setHistory(nextHistory);
  };

  const handleClear = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    paintBackground(ctx, canvas.width, canvas.height, bgStyle);
    setHistory([canvas.toDataURL('image/png')]);
  };

  const handleDownload = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = 'steamhub-design-poster.png';
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  const tools: { id: DrawTool; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'pen', label: 'Draw', icon: Pencil },
    { id: 'rect', label: 'Box', icon: Square },
    { id: 'circle', label: 'Circle', icon: Circle },
    { id: 'line', label: 'Line', icon: Minus },
    { id: 'text', label: 'Text', icon: Type },
  ];

  return (
    <div className="h-full flex flex-col bg-[#F6F7FA] dark:bg-[#0B1120]">
      {/* Studio toolbar */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31]">
        <div className="flex flex-wrap items-center gap-1.5">
          {tools.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTool(item.id)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  tool === item.id
                    ? 'bg-[#3B5BDB] text-white'
                    : 'border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                {item.label}
              </button>
            );
          })}

          {tool === 'text' && (
            <input
              type="text"
              value={stampText}
              onChange={(e) => setStampText(e.target.value)}
              aria-label="Text label to place"
              placeholder="Label text…"
              className="w-40 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-xs text-slate-900 dark:text-slate-100"
            />
          )}

          <div className="flex items-center gap-1 pl-2">
            {PALETTE.map((swatch) => (
              <button
                key={swatch}
                type="button"
                onClick={() => setColor(swatch)}
                aria-label={`Select color ${swatch}`}
                className={`w-5 h-5 rounded-full border cursor-pointer ${
                  color === swatch
                    ? 'ring-2 ring-[#3B5BDB] ring-offset-1 border-slate-400'
                    : 'border-slate-300 dark:border-slate-600'
                }`}
                style={{ backgroundColor: swatch }}
              />
            ))}
          </div>

          <input
            type="range"
            min={2}
            max={16}
            value={brushSize}
            onChange={(e) => setBrushSize(Number(e.target.value))}
            aria-label="Stroke width"
            className="w-20 accent-[#3B5BDB] ml-1"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <select
            aria-label="Canvas background style"
            value={bgStyle}
            onChange={(e) => setBgStyle(e.target.value as CanvasBg)}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5 text-xs text-slate-800 dark:text-slate-200"
          >
            <option value="grid">Blueprint grid</option>
            <option value="light">Plain white</option>
            <option value="cream">Warm poster</option>
            <option value="dark">Chalkboard dark</option>
          </select>
          <button
            type="button"
            onClick={handleUndo}
            disabled={history.length <= 1}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 disabled:opacity-40 cursor-pointer"
          >
            <Undo2 className="w-3.5 h-3.5" aria-hidden="true" />
            Undo
          </button>
          <button
            type="button"
            onClick={handleClear}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            Clear
          </button>
          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-xs font-semibold text-white cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Export PNG
          </button>
        </div>
      </div>

      {/* Canvas area */}
      <div className="flex-1 overflow-auto p-4 sm:p-6 flex items-center justify-center">
        <canvas
          ref={canvasRef}
          width={1200}
          height={720}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerUp}
          className="w-full max-w-[1120px] aspect-[5/3] rounded-xl border border-slate-300 dark:border-slate-700 shadow-sm touch-none cursor-crosshair bg-white"
        />
      </div>
    </div>
  );
};
