import { Box, ClipboardList, Layers, PackageCheck } from 'lucide-react'

export function MetricArt({ index }: { index: number }) {
  const Icon = [Box, Layers, PackageCheck, ClipboardList][index]
  return (
    <div className={'metric-art tone' + index}>
      <Icon size={25} strokeWidth={1.8} />
    </div>
  )
}

const drawings: Record<string, React.ReactNode> = {
  AUD: (
    <g stroke="#242730" fill="none">
      <path d="M11 32V23a13 13 0 0 1 26 0v9" strokeWidth="4" />
      <path d="M12 20Q24 -1 36 20" stroke="#646973" strokeWidth="2" />
      {[8, 30].map((x) => (
        <g key={x} transform={`rotate(${x === 8 ? -12 : 12} ${x + 5} 31)`}>
          <rect x={x} y="22" width="10" height="17" rx="4" fill="#343841" />
          <rect x={x + 2} y="23" width="3" height="14" rx="2" fill="#616772" stroke="none" />
        </g>
      ))}
    </g>
  ),
  'ACC-002': (
    <g transform="rotate(32 24 24)">
      <rect x="13" y="6" width="23" height="36" rx="12" fill="#b3b8c4" />
      <rect x="13" y="6" width="21" height="34" rx="11" fill="#fcfcfd" stroke="#ced2db" />
      <path d="M23 6v15" stroke="#c1c5d1" />
      <rect x="21.5" y="12" width="3" height="7" rx="1.5" fill="#737989" />
    </g>
  ),
  'ACC-003': (
    <g transform="rotate(-23 24 24) skewX(7) translate(-3 0)">
      <rect x="4" y="14" width="40" height="21" rx="3" fill="#1c1e2a" />
      <rect x="4" y="13" width="40" height="19" rx="3" fill="#414553" />
      {Array.from({ length: 36 }, (_, i) => (
        <rect
          key={i}
          x={6 + (i % 9) * 4}
          y={15 + Math.floor(i / 9) * 4}
          width="3"
          height="3"
          rx=".6"
          fill={i === 0 ? '#fc8960' : '#9196a4'}
        />
      ))}
      <rect x="16" y="27" width="15" height="3" fill="#dddddf" />
    </g>
  ),
  DSP: (
    <g>
      <path fill="#858892" d="M21 29h6v7l7 2v2H14v-2l7-2z" />
      <rect x="4" y="9" width="40" height="24" rx="2" fill="#202130" />
      <path fill="#6962ca" d="M6 11h36v19H6z" />
      <path fill="#aab3fe" d="M6 11h36L6 29z" />
      <path fill="#373765" d="M6 30q25-4 36-19v19z" />
    </g>
  ),
  'ACC-005': (
    <g transform="rotate(-32 24 24)">
      <path d="M8 25Q-2 15 17 10h10" stroke="#565962" fill="none" strokeWidth="2" />
      <rect x="24" y="8" width="8" height="4" rx="1" fill="#969da8" />
      <rect x="6" y="19" width="36" height="16" rx="4" fill="#545b66" />
      <rect x="6" y="19" width="36" height="12" rx="4" fill="#a3abb6" />
      <path stroke="#111520" strokeWidth="2" d="M11 32h5m3 0h5m3 0h8" />
    </g>
  ),
  'AUD-006': (
    <g transform="rotate(24 24 24)">
      <rect x="13" y="6" width="22" height="36" rx="8" fill="#31343d" />
      <ellipse cx="24" cy="11" rx="10" ry="5" fill="#555965" />
      <path
        d="M17 17v19m4-18v20m5-20v20m5-21v19"
        stroke="#444955"
        strokeDasharray="2 1"
        strokeWidth="3"
      />
      <rect x="21" y="24" width="6" height="6" fill="#ff6936" />
    </g>
  ),
  CAM: (
    <g fill="#353844">
      <path d="M17 25h14l5 12H12z" />
      <rect x="5" y="13" width="38" height="18" rx="8" />
      <circle cx="24" cy="22" r="8" fill="#151927" stroke="#838899" />
      <circle cx="24" cy="22" r="4" fill="#445582" />
    </g>
  ),
  'ACC-008': <path d="M5 16l28-8 10 10-26 9-4-3 4 11 24-7 2 4-29 9z" fill="#adb4c2" stroke="#838999" />,
  'AUD-009': (
    <g fill="#fff" stroke="#cdd2da" strokeWidth="1.5">
      {[14, 33].map((x) => (
        <g key={x} transform={`rotate(${x === 14 ? -12 : 12} ${x} 24)`}>
          <rect x={x - 3} y="17" width="7" height="22" rx="4" />
          <circle cx={x} cy="16" r="8" />
          <circle cx={x} cy="16" r="3" fill="#545865" />
        </g>
      ))}
    </g>
  ),
  STR: (
    <g transform="rotate(-25 24 24)">
      <rect x="10" y="7" width="28" height="35" rx="5" fill="#222631" />
      <rect x="10" y="6" width="26" height="33" rx="5" fill="#475065" />
      <circle cx="16" cy="12" r="3" fill="#f17c50" />
    </g>
  ),
}

export function ProductArt({ sku }: { sku: string }) {
  return (
    <svg aria-hidden="true" className="thumb" viewBox="0 0 48 48">
      {drawings[sku] ?? drawings[sku.split('-')[0]]}
    </svg>
  )
}
