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
  search: 'M11 18a7 7 0 100-14 7 7 0 000 14zM21 21l-5-5',
  pin: 'M12 21s-7-6.2-7-11a7 7 0 0114 0c0 4.8-7 11-7 11zM12 12a2 2 0 100-4 2 2 0 000 4z',
  lock: 'M6 11h12v10H6zM8 11V7a4 4 0 018 0v4',
  edit: 'M4 20h4L19 9l-4-4L4 16zM14 6l4 4',
  globe: 'M12 21a9 9 0 100-18 9 9 0 000 18zM3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z',
  logout: 'M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10',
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

// Intro: tap the silver printer, it prints a ZeroQueue page, then the app slides up.
function Intro({ shop, stage, onTap }) {
  const id = useId().replace(/:/g, '')
  return (
    <div className={'intro ' + stage}>
      <p className="intro-cta">{stage === 'idle' ? (shop ? 'Tap the printer to open the shop' : 'Tap the printer to start') : 'Printing…'}</p>
      <button className="intro-printer" onClick={onTap} disabled={stage !== 'idle'} aria-label={shop ? 'Open the shop app' : 'Go to sign in'}>
        <svg viewBox="0 0 200 120" aria-hidden>
          <defs>
            <linearGradient id={'cb' + id} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#fdfdfd" /><stop offset=".3" stopColor="#d3d7db" /><stop offset=".5" stopColor="#8c939a" /><stop offset=".62" stopColor="#e9ecee" /><stop offset="1" stopColor="#9da3a9" />
            </linearGradient>
            <linearGradient id={'ct' + id} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#eef0f2" /><stop offset=".6" stopColor="#a9afb5" /><stop offset="1" stopColor="#6d747b" />
            </linearGradient>
          </defs>
          <rect x="52" y="6" width="96" height="34" rx="6" fill={`url(#ct${id})`} />
          <rect x="10" y="32" width="180" height="70" rx="16" fill={`url(#cb${id})`} />
          <rect x="10" y="32" width="180" height="70" rx="16" fill="none" stroke="rgba(255,255,255,.7)" strokeWidth="1.5" />
          <rect x="34" y="84" width="132" height="8" rx="4" fill="#15181b" />
          <circle cx="166" cy="50" r="4.5" fill="#7fe0a8" className="intro-led" />
        </svg>
      </button>
      <div className="intro-paper-clip">
        <div className="intro-paper"><span className="intro-word">ZeroQueue</span><span className="intro-sub">Send from home · Print next door</span></div>
      </div>
    </div>
  )
}

export function Phone({ children, shop, guest, banner, onBanner }) {
  const t = useClock()
  const [stage, setStage] = useState('idle') // idle → printing → falling → slide → gone
  const start = () => {
    setStage('printing')
    setTimeout(() => setStage('falling'), 2100)
    setTimeout(() => setStage('slide'), 2850)
    setTimeout(() => setStage('gone'), 3700)
  }
  return (
    <div className={'phone' + (shop ? ' shopapp' : '') + (guest ? ' guest' : '')}>
      <div className="screen">
        {stage !== 'gone' && <Intro shop={shop} stage={stage} onTap={start} />}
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
        <div className={'app-layer ' + (stage === 'gone' ? 'in' : stage === 'slide' ? 'sliding' : 'out')}>{children}</div>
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

/* ---- shop location: Google Maps embed (no API key needed) ---- */
const locQuery = (loc) => (loc?.lat != null ? `${loc.lat},${loc.lng}` : loc?.address || '')
export const mapsEmbed = (loc) => `https://www.google.com/maps?q=${encodeURIComponent(locQuery(loc))}&z=17&output=embed`
export const mapsLink = (loc) => `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(locQuery(loc))}`

export function MapPicker({ value, onChange, t = (k) => k }) {
  const [draft, setDraft] = useState(value.address || '')
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')
  const find = () => { if (draft.trim().length > 3) { onChange({ address: draft.trim(), lat: null, lng: null }); setNote('') } }
  const here = () => {
    if (!navigator.geolocation) { setNote(t('This browser cannot share your location. Type the address instead.')); return }
    setBusy(true); setNote('')
    navigator.geolocation.getCurrentPosition(
      (p) => { setBusy(false); onChange({ address: draft.trim() || value.address, lat: +p.coords.latitude.toFixed(6), lng: +p.coords.longitude.toFixed(6) }) },
      () => { setBusy(false); setNote(t('Location permission was not given. Type the address instead.')) },
      { enableHighAccuracy: true, timeout: 10000 },
    )
  }
  const q = locQuery(value)
  return (
    <div className="mappick">
      <label className="field"><span>{t('Shop address')}</span>
        <textarea className="input" rows={2} value={draft} placeholder={t('House, road, area, city')} onChange={(e) => setDraft(e.target.value)} onBlur={find} />
      </label>
      <div className="btns" style={{ marginBottom: 8 }}>
        <button className="btn ghost sm" onClick={find} disabled={draft.trim().length < 4}><I n="search" s={15} /> {t('Find on map')}</button>
        <button className="btn ghost sm" onClick={here} disabled={busy}><I n="pin" s={15} /> {t(busy ? 'Finding you…' : "I'm at my shop")}</button>
      </div>
      {note && <p className="tiny" style={{ color: 'var(--red)', marginBottom: 6 }}>{note}</p>}
      <div className="mapframe">{q ? <iframe title="Shop location" src={mapsEmbed(value)} loading="lazy" referrerPolicy="no-referrer-when-downgrade" /> : <div className="empty small">{t('Type your address to see it on the map.')}</div>}</div>
      {value.lat != null && <p className="tiny muted" style={{ marginTop: 4 }}>{t('Exact pin from your phone:')} {value.lat}, {value.lng}</p>}
    </div>
  )
}

/* Logo mark: obsidian badge with a silver-chrome printer, same finish as the wordmark */
export function LogoMark({ size = 34, icon = 19 }) {
  const id = useId().replace(/:/g, '')
  return (
    <div className="logo-mark" style={{ width: size, height: size }}>
      <svg width={icon} height={icon} viewBox="0 0 24 24" fill="none" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <defs>
          <linearGradient id={'chr' + id} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#ffffff" /><stop offset=".3" stopColor="#d3d7db" /><stop offset=".5" stopColor="#8d949b" />
            <stop offset=".58" stopColor="#5d646b" /><stop offset=".78" stopColor="#c9ced3" /><stop offset="1" stopColor="#f4f5f6" />
          </linearGradient>
        </defs>
        <path d={P.printer} stroke={`url(#chr${id})`} />
      </svg>
    </div>
  )
}
