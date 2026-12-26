interface CamelotKey {
  code: string;
  key: string;
}

// Standard Camelot wheel: A = minor keys, B = major keys.
const MINOR_KEYS: Record<number, string> = {
  1: 'Ab minor',
  2: 'Eb minor',
  3: 'Bb minor',
  4: 'F minor',
  5: 'C minor',
  6: 'G minor',
  7: 'D minor',
  8: 'A minor',
  9: 'E minor',
  10: 'B minor',
  11: 'F# minor',
  12: 'C# minor',
};

const MAJOR_KEYS: Record<number, string> = {
  1: 'B major',
  2: 'F# major',
  3: 'Db major',
  4: 'Ab major',
  5: 'Eb major',
  6: 'Bb major',
  7: 'F major',
  8: 'C major',
  9: 'G major',
  10: 'D major',
  11: 'A major',
  12: 'E major',
};

const NUMBERS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

const CX = 210;
const CY = 210;
const R_OUTER = 198;
const R_MID = 140;
const R_INNER = 86;
const SECTOR_GAP = 1.4;

function polar(radius: number, angleDeg: number): [number, number] {
  const a = (angleDeg * Math.PI) / 180;
  return [CX + radius * Math.cos(a), CY + radius * Math.sin(a)];
}

function sectorPath(rIn: number, rOut: number, a0: number, a1: number): string {
  const [x1, y1] = polar(rOut, a0);
  const [x2, y2] = polar(rOut, a1);
  const [x3, y3] = polar(rIn, a1);
  const [x4, y4] = polar(rIn, a0);
  const large = a1 - a0 > 180 ? 1 : 0;
  return `M ${x1} ${y1} A ${rOut} ${rOut} 0 ${large} 1 ${x2} ${y2} L ${x3} ${y3} A ${rIn} ${rIn} 0 ${large} 0 ${x4} ${y4} Z`;
}

interface Props {
  highlight?: string[];
}

export function CamelotChart({ highlight = [] }: Props) {
  const found = new Set(highlight);
  const cells: Array<{ info: CamelotKey; side: 'A' | 'B'; angle: number }> = [];

  for (const n of NUMBERS) {
    // 12 sits at the top, numbers run clockwise.
    const angle = (n % 12) * 30 - 90;
    cells.push({ info: { code: `${n}B`, key: MAJOR_KEYS[n] }, side: 'B', angle });
    cells.push({ info: { code: `${n}A`, key: MINOR_KEYS[n] }, side: 'A', angle });
  }

  return (
    <div className="rounded-2xl border border-[#7B2D3B] bg-[#5C1A2E]/50 p-4">
      <div className="mb-2 text-sm font-bold text-[#FDF2F8]">Camelot Chart (1A – 12B)</div>
      <div className="mx-auto w-full max-w-[420px]">
        <svg viewBox="0 0 420 420" className="h-auto w-full" role="img" aria-label="Camelot wheel key chart">
          <circle cx={CX} cy={CY} r={R_OUTER} fill="#3D1020" stroke="#7B2D3B" strokeWidth="1" />
          {cells.map(({ info, side, angle }) => {
            const isFound = found.has(info.code);
            const a0 = angle - 15 + SECTOR_GAP;
            const a1 = angle + 15 - SECTOR_GAP;
            const rIn = side === 'A' ? R_INNER : R_MID;
            const rOut = side === 'A' ? R_MID : R_OUTER;
            const midR = (rIn + rOut) / 2;
            const [tx, ty] = polar(midR, angle);
            const fill = isFound ? '#065f46' : side === 'A' ? '#7B2D3B' : '#92400E';
            const stroke = isFound ? '#34d399' : side === 'A' ? '#FB7185' : '#FBBF24';
            return (
              <g key={info.code}>
                <path d={sectorPath(rIn, rOut, a0, a1)} fill={fill} stroke={stroke} strokeWidth="1" fillOpacity="0.85" />
                <text
                  x={tx}
                  y={ty - 2}
                  textAnchor="middle"
                  fontSize="15"
                  fontWeight="800"
                  fill="#f8fafc"
                >
                  {info.code}
                </text>
                <text x={tx} y={ty + 12} textAnchor="middle" fontSize="9.5" fill="#E8C9D2">
                  {info.key}
                </text>
              </g>
            );
          })}
          <circle cx={CX} cy={CY} r={R_INNER} fill="#4A1525" stroke="#7B2D3B" strokeWidth="1" />
          <text x={CX} y={CY - 10} textAnchor="middle" fontSize="15" fontWeight="800" fill="#FDF2F8">
            Camelot
          </text>
          <text x={CX} y={CY + 8} textAnchor="middle" fontSize="15" fontWeight="800" fill="#FDF2F8">
            Wheel
          </text>
          <text x={CX} y={CY + 26} textAnchor="middle" fontSize="8.5" fill="#D4A5B0">
            A = Minor · B = Major
          </text>
        </svg>
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[11px] text-[#D4A5B0]">
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-sm border border-rose-400 bg-[#7B2D3B]" />
          A = Minor
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-sm border border-amber-400 bg-[#92400E]" />
          B = Major
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-sm border border-emerald-400 bg-emerald-800" />
          Found in your songs
        </span>
      </div>
      <div className="mt-1 text-center text-[11px] text-[#B88A96]">
        Mix tip: same number, or one step left/right on the wheel, blends smoothly.
      </div>
    </div>
  );
}

export default CamelotChart;
