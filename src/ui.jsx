import { useEffect, useId, useRef, useState } from 'react'
import { useStore, now, STATUS } from './store'

const P = {
  upload: 'M12 16V4m0 0l-4 4m4-4l4 4M4 16v3a1 1 0 001 1h14a1 1 0 001-1v-3',
  scan: 'M4 8V5a1 1 0 011-1h3M16 4h3a1 1 0 011 1v3M20 16v3a1 1 0 01-1 1h-3M8 20H5a1 1 0 01-1-1v-3M7 12h10',
  cv: 'M9 12h6M9 16h6M7 3h7l5 5v12a1 1 0 01-1 1H7a1 1 0 01-1-1V4a1 1 0 011-1zM14 3v5h5',
  home: 'M3 11l9-7 9 7v9a1 1 0 01-1 1h-5v-6H9v6H4a1 1 0 01-1-1z',
  map: 'M9 4L3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14',
  folder: 'M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z',
  receipt: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6',
  back: 'M15 18l-6-6 6-6',
  check: 'M5 12l5 5L20 7',
  x: 'M6 6l12 12M18 6L6 18',
  warn: 'M12 9v4m0 4h.01M10.3 3.9L1.8 18a2 2 0 001.7 3h17a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z',
  info: 'M12 16v-4m0-4h.01M12 22a10 10 0 100-20 10 10 0 000 20z',
  spark: 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z',
  printer: 'M6 9V3h12v6M6 18H4a1 1 0 01-1-1v-6a2 2 0 012-2h14a2 2 0 012 2v6a1 1 0 01-1 1h-2M6 14h12v7H6z',
  queue: 'M4 6h16M4 12h16M4 18h10',
  ledger: 'M4 19V5M4 19h16M8 15v-4M12 15V8M16 15v-6',
  gear: 'M12 15a3 3 0 100-6 3 3 0 000 6zM19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z',
  pin: 'M12 21s-7-6.2-7-11a7 7 0 0114 0c0 4.8-7 11-7 11zM12 12a2 2 0 100-4 2 2 0 000 4z',
  lock: 'M6 11h12v10H6zM8 11V7a4 4 0 018 0v4',
  trash: 'M4 7h16M10 11v6M14 11v6M5 7l1 13h12l1-13M9 7V4h6v3',
  undo: 'M9 14L4 9l5-5M4 9h11a5 5 0 010 10h-3',
  send: 'M22 2L11 13M22 2l-7 20-4-9-9-4z',
  star: 'M12 3l2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3 6.4 20.2l1.1-6.2L3 9.6l6.2-.9z',
  msg: 'M21 12a8 8 0 01-11.6 7.1L4 21l1.9-5.4A8 8 0 1121 12z',
  cash: 'M3 7h18v10H3zM12 15a3 3 0 100-6 3 3 0 000 6z',
  clock: 'M12 7v5l3 2M12 22a10 10 0 100-20 10 10 0 000 20z',
  block: 'M5.6 5.6l12.8 12.8M12 22a10 10 0 100-20 10 10 0 000 20z',
  user: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21a8 8 0 0116 0',
  dir: 'M3 11l18-8-8 18-2-8z',
  fwd: 'M13 5l7 7-7 7M5 5l7 7-7 7',
  reset: 'M4 4v6h6M20 20v-6h-6M5 15a8 8 0 0013.5 3M19 9A8 8 0 005.5 6',
}
export function I({ n, s = 20, w = 2, fill }) {
  return (
    <svg width={s} height={s} viewBox="0 0 24 24" fill={fill || 'none'} stroke="currentColor" strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={P[n]} />
    </svg>
  )
}

// Welcome screen: silver wordmark and printer on an ink-wash background (drawn in SVG, no photos).
function Welcome({ shop }) {
  const [on, setOn] = useState(true)
  const id = useId().replace(/:/g, '')
  if (!on) return null
  return (
    <button className="welcome" onClick={() => setOn(false)} aria-label={shop ? 'Open the shop app' : 'Go to sign in'}>
      <svg className="wash" viewBox="0 0 400 800" preserveAspectRatio="xMidYMid slice" aria-hidden>
        <defs>
          <filter id={'ink' + id} x="-20%" y="-20%" width="140%" height="140%">
            <feTurbulence type="fractalNoise" baseFrequency="0.011" numOctaves="3" seed="4" />
            <feDisplacementMap in="SourceGraphic" scale="70" />
            <feGaussianBlur stdDeviation="13" />
          </filter>
          <filter id={'edge' + id}><feTurbulence type="fractalNoise" baseFrequency="0.05" numOctaves="4" seed="9" /><feDisplacementMap in="SourceGraphic" scale="12" /></filter>
          <filter id={'grain' + id}><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="2" /><feColorMatrix type="saturate" values="0" /><feComponentTransfer><feFuncA type="table" tableValues="0 0.16" /></feComponentTransfer></filter>
        </defs>
        <rect width="400" height="800" fill="#f3efe9" />
        <g filter={`url(#ink${id})`}>
          <ellipse cx="80" cy="560" rx="170" ry="210" fill="#f2c8b0" />
          <ellipse cx="330" cy="620" rx="170" ry="220" fill="#f0a38f" />
          <ellipse cx="120" cy="700" rx="140" ry="120" fill="#f3d36b" />
          <ellipse cx="230" cy="520" rx="120" ry="150" fill="#d9466f" />
          <ellipse cx="40" cy="470" rx="90" ry="110" fill="#e0526b" />
          <ellipse cx="360" cy="470" rx="80" ry="120" fill="#e86d7f" />
          <ellipse cx="150" cy="600" rx="60" ry="90" fill="#f5e08a" />
          <rect x="-40" y="300" width="480" height="110" rx="50" fill="#2a76bd" />
          <ellipse cx="260" cy="420" rx="90" ry="70" fill="#2f7cc4" />
          <ellipse cx="60" cy="380" rx="80" ry="60" fill="#3d8bd0" />
          <ellipse cx="200" cy="760" rx="220" ry="80" fill="#f7e9e2" />
        </g>
        <path filter={`url(#edge${id})`} d="M-20 -20H420V292C400 300 385 270 372 296C352 330 330 300 300 312C270 324 250 352 228 378C210 340 190 318 160 316C130 314 120 290 96 330C84 356 70 330 52 318C30 304 10 318 -20 322Z" fill="#163a6b" opacity=".85" transform="translate(0 6)" />
        <path filter={`url(#edge${id})`} d="M-20 -20H420V292C400 300 385 270 372 296C352 330 330 300 300 312C270 324 250 352 228 378C210 340 190 318 160 316C130 314 120 290 96 330C84 356 70 330 52 318C30 304 10 318 -20 322Z" fill="#faf8f6" />
        <rect width="400" height="800" filter={`url(#grain${id})`} />
      </svg>
      <div className="wm">ZeroQueue</div>
      <svg className="wm-printer" viewBox="0 0 64 64" aria-hidden>
        <defs>
          <linearGradient id={'chrome' + id} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#ffffff" /><stop offset=".35" stopColor="#c8ccd1" /><stop offset=".52" stopColor="#6f757c" /><stop offset=".66" stopColor="#eef0f2" /><stop offset="1" stopColor="#9aa0a7" />
          </linearGradient>
        </defs>
        <g fill="none" stroke={`url(#chrome${id})`} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M18 24V8h28v16M18 46h-6a4 4 0 01-4-4V30a6 6 0 016-6h36a6 6 0 016 6v12a4 4 0 01-4 4h-6M18 38h28v18H18z" />
        </g>
      </svg>
      <div className="wm-cta">{shop ? 'Tap to open the shop' : 'Tap to sign in or sign up'}</div>
    </button>
  )
}

export function Phone({ children, shop, banner, onBanner }) {
  const t = useClock()
  return (
    <div className={'phone' + (shop ? ' shopapp' : '')}>
      <div className="screen">
        <Welcome shop={shop} />
        <div className="statusbar">
          <span>{new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }).replace(/\s?[AP]M/i, '')}</span>
          <div className="notch" />
          <span className="sb-icons">
            <svg width="17" height="11" viewBox="0 0 17 11"><g fill="currentColor"><rect x="0" y="7" width="3" height="4" rx="1" /><rect x="4.5" y="5" width="3" height="6" rx="1" /><rect x="9" y="2.5" width="3" height="8.5" rx="1" /><rect x="13.5" y="0" width="3" height="11" rx="1" /></g></svg>
            <svg width="25" height="12" viewBox="0 0 25 12"><rect x=".5" y=".5" width="21" height="11" rx="3" fill="none" stroke="currentColor" opacity=".5" /><rect x="2" y="2" width="15" height="8" rx="2" fill="currentColor" /><rect x="22.5" y="4" width="2" height="4" rx="1" fill="currentColor" opacity=".5" /></svg>
          </span>
        </div>
        {banner && (
          <div className="banner" onClick={onBanner}>
            <div className="ic" style={{ background: banner.color || (shop ? 'var(--shop)' : 'var(--brand)') }}><I n={banner.icon || 'msg'} s={18} /></div>
            <div className="grow"><div className="t">{banner.title}</div><div className="m">{banner.text}</div></div>
          </div>
        )}
        {children}
      </div>
    </div>
  )
}

export function useClock() {
  useStore((s) => s.clockOffset)
  const [, setTick] = useState(0)
  useEffect(() => { const id = setInterval(() => setTick((x) => x + 1), 1000); return () => clearInterval(id) }, [])
  return now()
}

export function AppBar({ title, onBack, right, children }) {
  return (
    <div className="appbar">
      {onBack && <button className="back" onClick={onBack} aria-label="Back"><I n="back" s={18} /></button>}
      {title && <h2>{title}</h2>}
      {children}
      {right}
    </div>
  )
}

export function Pill({ status, tone, children }) {
  const st = STATUS[status]
  return <span className={'pill ' + (tone || st?.tone || 'gray')}>{children || st?.label}</span>
}

export function Alert({ tone = 'amber', children, icon }) {
  return <div className={'alert ' + tone}><I n={icon || (tone === 'green' ? 'check' : tone === 'blue' ? 'info' : 'warn')} s={16} /> <div>{children}</div></div>
}

export function Chips({ value, options, onChange }) {
  return (
    <div className="chips">
      {options.map(([v, l]) => <button key={v} className={'chip' + (value === v ? ' on' : '')} onClick={() => onChange(v)}>{l}</button>)}
    </div>
  )
}

export function Stepper({ value, onChange, min = 1, max = 99 }) {
  return (
    <div className="stepper">
      <button onClick={() => onChange(Math.max(min, value - 1))}>−</button>
      <span>{value}</span>
      <button onClick={() => onChange(Math.min(max, value + 1))}>+</button>
    </div>
  )
}

export function Thumb({ src, gone, lg }) {
  if (gone) return <div className={'thumb gone' + (lg ? ' lg' : '')}>File deleted</div>
  return <div className={'thumb' + (lg ? ' lg' : '')}>{src ? <img src={src} alt="" /> : <I n="cv" />}</div>
}

export function Switch({ on, onClick }) { return <button className={'switch' + (on ? ' on' : '')} onClick={onClick} aria-pressed={on} /> }

// Watches the store and raises a phone notification when something changes.
export function useBanner(pick) {
  const val = useStore(pick)
  const prev = useRef(val)
  const [banner, setBanner] = useState(null)
  useEffect(() => {
    if (prev.current !== val && val) { setBanner(val); const id = setTimeout(() => setBanner(null), 4200); prev.current = val; return () => clearTimeout(id) }
    prev.current = val
  }, [val])
  return [banner, setBanner]
}

export function Countdown({ to }) {
  const t = useClock()
  const ms = Math.max(0, to - t)
  const h = Math.floor(ms / 3600000), m = Math.floor((ms % 3600000) / 60000)
  return <>{h}h {String(m).padStart(2, '0')}m</>
}

// Fires a phone notification when a watched job changes status.
export function useJobWatcher(jobs, describe) {
  const prev = useRef(null)
  const [banner, setBanner] = useState(null)
  useEffect(() => {
    const map = Object.fromEntries(jobs.map((j) => [j.id, j.status + (j.paymentChoice || '')]))
    if (prev.current) {
      for (const j of jobs) {
        if (prev.current[j.id] !== map[j.id]) {
          const b = describe(j, prev.current[j.id])
          if (b) { setBanner({ ...b, jobId: j.id }); break }
        }
      }
    }
    prev.current = map
  }, [jobs, describe])
  useEffect(() => { if (!banner) return; const id = setTimeout(() => setBanner(null), 4500); return () => clearTimeout(id) }, [banner])
  return [banner, setBanner]
}
