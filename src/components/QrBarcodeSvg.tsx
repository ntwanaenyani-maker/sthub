import React, { useMemo } from 'react';

function fnv1aHash(str: string, seed = 0x811c9dc5): number {
  let h = seed >>> 0;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function buildQrGrid(payload: string, size = 21): boolean[][] {
  const grid: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));
  const reserved: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));

  const placeFinder = (row0: number, col0: number) => {
    for (let r = -1; r <= 7; r += 1) {
      for (let c = -1; c <= 7; c += 1) {
        const rr = row0 + r;
        const cc = col0 + c;
        if (rr < 0 || rr >= size || cc < 0 || cc >= size) continue;
        reserved[rr][cc] = true;
        if (r === -1 || r === 7 || c === -1 || c === 7) {
          grid[rr][cc] = false;
        } else if (r === 0 || r === 6 || c === 0 || c === 6) {
          grid[rr][cc] = true;
        } else if (r >= 2 && r <= 4 && c >= 2 && c <= 4) {
          grid[rr][cc] = true;
        } else {
          grid[rr][cc] = false;
        }
      }
    }
  };

  placeFinder(0, 0);
  placeFinder(0, size - 7);
  placeFinder(size - 7, 0);

  // Timing patterns
  for (let i = 8; i < size - 8; i += 1) {
    reserved[6][i] = true;
    reserved[i][6] = true;
    grid[6][i] = i % 2 === 0;
    grid[i][6] = i % 2 === 0;
  }

  // Deterministic bit stream from payload bytes + FNV1a mixing
  const text = payload || 'STEAMHUB';
  let state = fnv1aHash(text);
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      if (reserved[r][c]) continue;
      const charCode = text.charCodeAt((r * size + c) % text.length);
      state = fnv1aHash(`${r}:${c}:${charCode}`, state);
      grid[r][c] = (state & 1) === 1;
    }
  }
  return grid;
}

export const QrMatrixSvg: React.FC<{
  value: string;
  sizePx?: number;
  label?: string;
}> = ({ value, sizePx = 128, label }) => {
  const modules = 21;
  const quiet = 2;
  const total = modules + quiet * 2;
  const matrix = useMemo(() => buildQrGrid(value, modules), [value]);

  return (
    <svg
      width={sizePx}
      height={sizePx}
      viewBox={`0 0 ${total} ${total}`}
      role="img"
      aria-label={label || `QR code for ${value}`}
      className="bg-white rounded-md p-1 border border-slate-200 dark:border-slate-700 shrink-0"
    >
      <rect width={total} height={total} fill="#FFFFFF" />
      {matrix.map((row, r) =>
        row.map((on, c) =>
          on ? (
            <rect
              key={`${r}-${c}`}
              x={c + quiet}
              y={r + quiet}
              width={1}
              height={1}
              fill="#0F172A"
            />
          ) : null
        )
      )}
    </svg>
  );
};

export const Barcode128Svg: React.FC<{
  code: string;
  height?: number;
}> = ({ code, height = 38 }) => {
  const bars = useMemo(() => {
    const clean = code || 'SH-0000';
    const out: { x: number; w: number }[] = [];
    let x = 4;
    // Start guard
    out.push({ x, w: 2 }, { x: x + 4, w: 1 });
    x += 7;
    for (let i = 0; i < clean.length; i += 1) {
      const n = clean.charCodeAt(i);
      const b1 = ((n >> 4) & 3) + 1;
      const s1 = ((n >> 2) & 2) + 1;
      const b2 = (n & 3) + 1;
      const s2 = ((n >> 5) & 2) + 1;
      out.push({ x, w: b1 });
      x += b1 + s1;
      out.push({ x, w: b2 });
      x += b2 + s2;
    }
    // Stop guard
    out.push({ x, w: 2 }, { x: x + 3, w: 2 });
    x += 9;
    return { items: out, width: x };
  }, [code]);

  return (
    <div className="inline-flex flex-col items-center bg-white rounded-md px-2.5 py-1.5 border border-slate-200 dark:border-slate-700">
      <svg
        width="100%"
        height={height}
        viewBox={`0 0 ${bars.width} ${height}`}
        preserveAspectRatio="none"
        role="img"
        aria-label={`Barcode ${code}`}
        className="max-w-[190px]"
      >
        <rect width={bars.width} height={height} fill="#FFFFFF" />
        {bars.items.map((bar, idx) => (
          <rect
            key={idx}
            x={bar.x}
            y={2}
            width={bar.w}
            height={height - 4}
            fill="#0F172A"
          />
        ))}
      </svg>
      <span className="mt-1 font-mono text-[10px] tracking-widest tabular-nums text-slate-900 font-semibold">
        {code}
      </span>
    </div>
  );
};
