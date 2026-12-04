import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useStore, setState, getState, updateJob, now, uid, taka, fmtTime, fmtDate, maskPhone, fileGone, DAY, STATUS, SHOP_ID, endConnections } from './store'
import { APP_NAME, TAGLINE } from './config'
import { Phone, AppBar, I, Pill, Alert, Chips, Stepper, Thumb, useJobWatcher, Countdown, MapPicker, mapsEmbed, mapsLink, LogoMark } from './ui'
import { analyseFile, analyseImageSrc, warningsFor, suggestSettings, quote, settingsText, pagesToPrint, renderPdfPage } from './analyse'
import { putBlob, getBlob } from './filestore'
import { NoDataHelp } from './guestwifi'
import { cleanScan, makePdf, SAMPLE_SCANS, SAMPLE_BOARDS, KINDS } from './scan'
import { enhancePhoto, printLook, dpiOnA4 } from './enhance'
import { Booth } from './booth'
import { CV_QUESTIONS, CV_SAMPLE, writeCV } from './cv'
import { useT, useLang, setLang, bnNum } from './i18n'
import { PhotoCapture, Avatar, demoAvatar, fmtDist, walkMins, mapDist } from './photo'

const base = import.meta.env.BASE_URL

export default function Customer() {
  const user = useStore((s) => s.user)
  const sms = useStore((s) => s.sms)
  const jobs = useStore((s) => s.jobs)
  const mine = useMemo(() => jobs.filter((j) => j.mine), [jobs])
  const [stack, setStack] = useState([{ s: 'home' }])
  const [tab, setTab] = useState('home')
  const cur = stack[stack.length - 1]
  const go = (s, p = {}) => setStack((st) => [...st, { s, ...p }])
  const back = () => setStack((st) => (st.length > 1 ? st.slice(0, -1) : st))
  const reset = (s, p = {}) => setStack([{ s, ...p }])
  const switchTab = (t) => { setTab(t); reset(t) }

  const describe = useCallback((j, prev) => {
    if (!prev) return null
    const shop = getState().shops.find((s) => s.id === j.shopId)?.name
    if (j.status === 'summary') return { title: shop, text: 'Your job summary is ready. Tap to check and approve it.', icon: 'receipt' }
    if (j.status === 'undone') return { title: shop, text: `The shop sent your job back: ${j.undoReason}`, icon: 'undo', color: 'var(--red)' }
    if (j.status === 'approved' && j.paidAt) return { title: shop, text: `Payment of ${taka(j.price)} received. Printing now.`, icon: 'printer' }
    if (j.status === 'printed') return { title: shop, text: 'Printed and ready at the counter.', icon: 'printer' }
    if (j.status === 'paid') return { title: shop, text: 'Printed. Collect it at the counter. Receipt saved.', icon: 'check' }
    return null
  }, [])
  const [banner, setBanner] = useJobWatcher(mine, describe)
  const t = useT('customer')
  const conns = useStore((s) => s.connections || [])
  const seen = useRef({})
  useEffect(() => {
    for (const c of conns) {
      if (c.customer.phone !== user?.phone) continue
      const was = seen.current[c.id]; seen.current[c.id] = c.status
      if (!was || was === c.status) continue
      const shop = getState().shops.find((x) => x.id === c.shopId)
      if (c.status === 'accepted') setBanner({ title: shop?.name, text: `${shop?.owner || 'The shop'} accepted your visit. Directions are open. Tap to see them.`, icon: 'check', color: 'var(--green)', visitId: c.id })
      if (c.status === 'busy') setBanner({ title: shop?.name, text: 'The shop is busy right now. Try another shop nearby.', icon: 'clock', color: 'var(--red)', visitId: c.id })
    }
  }, [conns, user, setBanner])
  // demo: sample shops answer on their own, and the customer "walks" closer every few seconds
  useEffect(() => {
    const id = setInterval(() => {
      const s = getState(); if (!s.user) return
      let changed = false
      const next = (s.connections || []).map((c) => {
        if (c.customer.phone !== s.user.phone) return c
        if (c.status === 'pending' && c.shopId !== SHOP_ID && now() - c.createdAt > 2500) { changed = true; return { ...c, status: 'accepted', acceptedAt: now(), auto: true } }
        if (c.status === 'accepted' && c.dist > 10) { changed = true; return { ...c, dist: Math.max(10, c.dist - 30) } }
        return c
      })
      if (changed) setState({ connections: next })
    }, 2500)
    return () => clearInterval(id)
  }, [])

  if (!user) return <Phone banner={sms && { title: 'Messages · now', text: `Demo SMS: your ${APP_NAME} code is ${sms}. Don't share it with anyone.`, icon: 'msg', color: '#34c759' }}><Login /></Phone>

  const openBanner = () => { if (banner?.jobId) { setTab('home'); setStack([{ s: 'home' }, { s: 'job', id: banner.jobId }]) } else if (banner?.visitId) { setTab('home'); setStack([{ s: 'home' }, { s: 'visit', id: banner.visitId }]) } setBanner(null) }
  const nav = [['home', 'home', 'Home'], ['map', 'map', 'Shops'], ['files', 'folder', 'Files'], ['history', 'receipt', 'History'], ['profile', 'user', 'Profile']]
  const props = { go, back, reset, cur, user }
  const Screen = { home: Home, map: MapScreen, files: Files, history: History, profile: Profile, visit: Visit, booth: BoothScreen, job: JobView, upload: Upload, configure: Configure, scan: Scan, cv: CVMaker }[cur.s]
  const active = mine.filter((j) => !['paid', 'cancelled'].includes(j.status)).length
  return (
    <Phone banner={banner} onBanner={openBanner}>
      <Screen {...props} />
      <div className="nav">
        {nav.map(([k, ic, l]) => (
          <button key={k} className={tab === k ? 'on' : ''} onClick={() => switchTab(k)}>
            <I n={ic} s={22} />{t(l)}
            {k === 'home' && active > 0 && <span className="badge-dot">{active}</span>}
          </button>
        ))}
      </div>
    </Phone>
  )
}

/* ---------------- login ---------------- */
const digits = (p) => p.replace(/\D/g, '')
// Demo only: a real build hashes PINs on the server. This keeps plain PINs out of localStorage.
const pinHash = (pin, phone) => { let h = 2166136261; for (const ch of pin + ':' + digits(phone)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) } return (h >>> 0).toString(36) }

function CodeBoxes({ value, onChange, secret, onDone, autoFocus }) {
  const refs = [useRef(), useRef(), useRef(), useRef()]
  useEffect(() => { if (autoFocus) setTimeout(() => refs[0].current?.focus(), 80) }, [autoFocus]) // eslint-disable-line
  const type = (i, v) => {
    const d = v.replace(/\D/g, '').slice(-1)
    const c = [...value]; c[i] = d; onChange(c)
    if (d && i < 3) refs[i + 1].current?.focus()
    if (c.every(Boolean)) onDone?.(c.join(''))
  }
  return (
    <div className="otp">
      {value.map((c, i) => <input key={i} ref={refs[i]} value={c} type={secret ? 'password' : 'text'} inputMode="numeric" autoComplete="off" onChange={(e) => type(i, e.target.value)} onKeyDown={(e) => e.key === 'Backspace' && !c && i && refs[i - 1].current?.focus()} />)}
    </div>
  )
}

const EMPTY = ['', '', '', '']

export function Login({ side = 'customer' }) {
  const shopSide = side === 'shop'
  const t = useT(side)
  const lang = useLang(side)
  const AK = shopSide ? 'shopAccounts' : 'accounts'
  const SK = shopSide ? 'shopSms' : 'sms'
  const accounts = useStore((s) => s[AK] || {})
  const [mode, setMode] = useState(Object.keys(accounts).length ? 'login' : 'signup') // login | signup | forgot
  const [step, setStep] = useState('form') // form | otp | pin
  const [name, setName] = useState(shopSide ? 'Abdur Rahman' : 'Nafisa Rahman')
  const [phone, setPhone] = useState(shopSide ? '01700-000101' : '01700-000217')
  const [code, setCode] = useState(EMPTY)
  const [pin1, setPin1] = useState(EMPTY)
  const [pin2, setPin2] = useState(EMPTY)
  const [otp, setOtp] = useState('')
  const [err, setErr] = useState('')
  const [shopName, setShopName] = useState('Rahman Photocopy & Computer')
  const [loc, setLoc] = useState({ address: '', lat: null, lng: null })
  const [pending, setPending] = useState(null)
  const [selfie, setSelfie] = useState(null)
  const acct = accounts[digits(phone)]
  const phoneOk = digits(phone).length === 11
  const switchMode = (m) => { setMode(m); setStep('form'); setErr(''); setCode(EMPTY); setPin1(EMPTY); setPin2(EMPTY) }

  const signIn = (acc, ph, isNew) => {
    if (shopSide) {
      setState((s) => ({ shopUser: { name: acc.name, phone: ph }, shopSms: null, shops: s.shops.map((x) => (x.id === SHOP_ID ? { ...x, owner: acc.name } : x)) }))
      return
    }
    const first = acc.name.split(' ')[0]
    const t = now()
    const past = isNew ? [
      { id: 'h-' + uid(), code: 'P7Q2', shopId: 's2', mine: true, customer: { name: first, phone: ph }, file: { name: 'Lab report cover page', type: 'PDF', pages: 1, colorPages: 1 }, settings: { color: 'color', sides: 'single', copies: 1, paper: 'A4', quality: 'normal' }, price: 12, status: 'paid', createdAt: t - 6 * DAY, printedAt: t - 6 * DAY + 6e5, paidAt: t - 6 * DAY + 9e5, payment: 'cash', fileExpiresAt: t - 5 * DAY, log: [], rated: 5 },
      { id: 'h-' + uid(), code: 'K2M9', shopId: 's1', mine: true, customer: { name: first, phone: ph }, file: { name: 'Admission form', type: 'PDF', pages: 4, colorPages: 0 }, settings: { color: 'bw', sides: 'single', copies: 2, paper: 'A4', quality: 'normal' }, price: 24, status: 'paid', createdAt: t - 3 * DAY, printedAt: t - 3 * DAY + 6e5, paidAt: t - 3 * DAY + 9e5, payment: 'bkash', txn: '8AK31PQ0ZX', fileExpiresAt: t - 2 * DAY, log: [], ledgerOnly: true, archived: true },
    ] : []
    setState((s) => ({ user: { name: first, fullName: acc.name, phone: ph, photo: acc.photo || null }, sms: null, jobs: [...s.jobs, ...past] }))
  }

  const sendCode = () => {
    if (mode === 'signup' && acct) { setErr(t('This number already has an account. Log in with your PIN instead.')); return }
    if (mode === 'forgot' && !acct) { setErr(t('No account found for this number. Sign up first.')); return }
    const c = String(1000 + Math.floor(Math.random() * 9000))
    setOtp(c); setCode(EMPTY); setErr(''); setState({ [SK]: null }); setTimeout(() => setState({ [SK]: c }), 30)
    setStep('otp')
  }
  const checkCode = (c) => {
    if (c !== otp) { setErr(t('That code is not right. Check the SMS and try again.')); return }
    setErr(''); setState({ [SK]: null }); setStep('pin')
  }
  const savePin = () => {
    const a = pin1.join(''), b = pin2.join('')
    if (a.length < 4) { setErr(t('Choose 4 digits.')); return }
    if (a !== b) { setErr(t("The two PINs don't match. Try again.")); setPin2(EMPTY); return }
    if (/^(\d)\1{3}$/.test(a) || a === '1234') { setErr(t('That PIN is too easy to guess. Pick another one.')); return }
    const key = digits(phone)
    const acc = mode === 'signup' ? { name: name.trim(), pin: pinHash(a, phone), created: now() } : { ...accounts[key], pin: pinHash(a, phone) }
    setState((s) => ({ [AK]: { ...(s[AK] || {}), [key]: acc } }))
    if (shopSide && mode === 'signup') { setPending(acc); setErr(''); setStep('selfie'); return }
    signIn(acc, phone, mode === 'signup')
  }
  const saveLocation = () => {
    setState((s) => ({ shops: s.shops.map((x) => (x.id === SHOP_ID ? { ...x, photo: selfie, photoAt: now(), name: shopName.trim() || x.name, address: loc.address, geo: loc.lat != null ? { lat: loc.lat, lng: loc.lng } : null, located: true, phone, bkash: phone } : x)) }))
    signIn(pending, phone, true)
  }
  const logIn = (p = pin1.join('')) => {
    if (!acct) { setErr(t('No account found for this number. Sign up first.')); return }
    if (pinHash(p, phone) !== acct.pin) { setErr(t('Wrong PIN. Try again, or tap "Forgot PIN".')); setPin1(EMPTY); return }
    signIn(acct, phone, false)
  }

  const title = t({ login: 'Welcome back', signup: shopSide ? 'Register your shop' : 'Create your account', forgot: 'Reset your PIN' }[mode])
  return (
    <div className="body" style={{ paddingTop: 26 }}>
      <div className="lang-switch"><I n="globe" s={14} /><button className={lang === 'en' ? 'on' : ''} onClick={() => setLang(side, 'en')}>English</button><button className={lang === 'bn' ? 'on' : ''} onClick={() => setLang(side, 'bn')}>বাংলা</button></div>
      <div className="logo" style={{ fontSize: 26, marginBottom: 8 }}><LogoMark size={46} icon={25} />{APP_NAME}</div>
      <p className="muted" style={{ marginBottom: 18 }}>{t(shopSide ? 'Shop owner app: take jobs, print, get paid.' : TAGLINE)}</p>
      {mode !== 'forgot' && <div className="tabs2"><Chips value={mode} onChange={switchMode} options={[['login', t('Log in')], ['signup', t('Sign up')]]} /></div>}
      <h3 style={{ marginBottom: 4 }}>{title}</h3>

      {step === 'form' && mode === 'login' && (
        <>
          <p className="small muted" style={{ marginBottom: 14 }}>{t('Enter your phone number and 4-digit PIN.')}</p>
          <label className="field"><span>{t(shopSide ? 'Shop phone number' : 'Phone number')}</span><input className="input" inputMode="tel" value={phone} onChange={(e) => { setPhone(e.target.value); setErr('') }} /></label>
          <div className="field"><span>{t('PIN')}</span><CodeBoxes value={pin1} onChange={(v) => { setPin1(v); setErr('') }} secret onDone={logIn} /></div>
          {err && <Alert tone="red">{err}</Alert>}
          <button className="btn" disabled={!phoneOk || pin1.join('').length < 4} onClick={() => logIn()}>{t('Log in')}</button>
          <button className="btn ghost sm" style={{ margin: '12px auto 0' }} onClick={() => switchMode('forgot')}>{t('Forgot PIN?')}</button>
        </>
      )}

      {step === 'form' && mode !== 'login' && (
        <>
          <p className="small muted" style={{ marginBottom: 14 }}>{t(mode === 'signup' ? (shopSide ? "We'll text you a code, you choose a 4-digit PIN, take a selfie, then set your shop's address on the map." : "We'll text you a code to check it's your number. Then you choose a 4-digit PIN.") : "We'll text a one-time code to your number. Then you choose a new PIN.")}</p>
          {mode === 'signup' && <label className="field"><span>{t(shopSide ? 'Owner name' : 'Your name')}</span><input className="input" value={name} onChange={(e) => setName(e.target.value)} /></label>}
          {mode === 'signup' && shopSide && <label className="field"><span>{t('Shop name')}</span><input className="input" value={shopName} onChange={(e) => setShopName(e.target.value)} /></label>}
          <label className="field"><span>{t(shopSide ? 'Shop phone number' : 'Phone number')}</span><input className="input" inputMode="tel" value={phone} onChange={(e) => { setPhone(e.target.value); setErr('') }} /></label>
          {err && <Alert tone="red">{err}</Alert>}
          <button className="btn" disabled={!phoneOk || (mode === 'signup' && name.trim().length < 2)} onClick={sendCode}>{t('Send SMS code')}</button>
          {mode === 'forgot' && <button className="btn ghost sm" style={{ margin: '12px auto 0' }} onClick={() => switchMode('login')}>{t('Back to log in')}</button>}
        </>
      )}

      {step === 'otp' && (
        <>
          <p className="small muted">{t('Enter the one-time code sent to')} {phone}</p>
          <CodeBoxes value={code} onChange={(v) => { setCode(v); setErr('') }} onDone={checkCode} autoFocus />
          {err && <Alert tone="red">{err}</Alert>}
          <Alert tone="blue" icon="msg">{t('Demo: no real SMS is sent. Your code this time is')} <b>{otp}</b>.</Alert>
          <button className="btn" onClick={() => { setCode(otp.split('')); checkCode(otp) }}>{t('Use code from SMS')}</button>
          <button className="btn ghost" style={{ marginTop: 8 }} onClick={sendCode}>{t('Send a new code')}</button>
        </>
      )}

      {step === 'pin' && (
        <>
          <p className="small muted" style={{ marginBottom: 6 }}>{t(mode === 'signup' ? 'Number verified. Choose a 4-digit PIN. You will use it to log in.' : 'Number verified. Choose a new 4-digit PIN.')}</p>
          <div className="field"><span>{t('New PIN')}</span><CodeBoxes value={pin1} onChange={(v) => { setPin1(v); setErr('') }} secret autoFocus /></div>
          <div className="field"><span>{t('Type it again')}</span><CodeBoxes value={pin2} onChange={(v) => { setPin2(v); setErr('') }} secret /></div>
          {err && <Alert tone="red">{err}</Alert>}
          <button className="btn" disabled={pin1.join('').length < 4 || pin2.join('').length < 4} onClick={savePin}>{t(mode === 'signup' ? (shopSide ? 'Next: your selfie' : 'Create account') : 'Save PIN and log in')}</button>
        </>
      )}

      {step === 'selfie' && (
        <>
          <p className="small muted" style={{ marginBottom: 10 }}>{t('Take a clear selfie of your face. Customers see it so they can recognise you and know they are at the right shop. It also keeps everyone safe: it can be shared with the police if something goes wrong.')}</p>
          <PhotoCapture value={selfie} onChange={setSelfie} seed={phone} required t={t} />
          <button className="btn" style={{ marginTop: 12 }} disabled={!selfie} onClick={() => setStep('map')}>{t('Next: shop address')}</button>
        </>
      )}

      {step === 'map' && (
        <>
          <p className="small muted" style={{ marginBottom: 10 }}>{t("Last step: where is your shop? Type the address, or tap \"I'm at my shop\" to use your phone's exact location. Customers get directions to this pin. It stays saved until you change it in Profile.")}</p>
          <MapPicker value={loc} onChange={setLoc} t={t} />
          <button className="btn" style={{ marginTop: 10 }} disabled={!loc.address && loc.lat == null} onClick={saveLocation}><I n="check" s={16} /> {t('Yes, this is my shop')}</button>
        </>
      )}
    </div>
  )
}

/* ---------------- home ---------------- */
function Home({ go, user }) {
  const t = useT('customer')
  const jobs = useStore((s) => s.jobs)
  const shops = useStore((s) => s.shops)
  const visits = useStore((s) => (s.connections || []).filter((c) => c.customer.phone === user.phone && ['pending', 'accepted'].includes(c.status)))
  const active = jobs.filter((j) => j.mine && !['paid', 'cancelled'].includes(j.status)).sort((a, b) => b.createdAt - a.createdAt)
  const recent = [...new Set(jobs.filter((j) => j.mine).sort((a, b) => b.createdAt - a.createdAt).map((j) => j.shopId))].map((id) => shops.find((s) => s.id === id)).filter(Boolean).slice(0, 4)
  return (
    <>
      <AppBar title={`${t('Hi')}, ${user.name}`} right={<button className="me-btn" title={t('Profile')} onClick={() => go('profile')}>{user.photo ? <img src={user.photo} alt="" /> : <I n="user" s={18} />}</button>} />
      <div className="body home2">
        <button className="print-cta" onClick={() => go('upload')}>
          <span className="pc-ic"><I n="upload" s={26} /></span>
          <span className="grow"><b>{t('Print a file')}</b><span>{t('PDF, Word or photo. See the exact price first.')}</span></span>
          <I n="next" s={20} />
        </button>
        <div className="mini3">
          <button onClick={() => go('scan')}><I n="scan" s={22} />{t('Scan a page')}</button>
          <button onClick={() => go('booth')}><I n="camera" s={22} />{t('Photobooth')}</button>
          <button onClick={() => go('cv')}><I n="cv" s={22} />{t('Make a CV')}</button>
        </div>
        {(visits.length > 0 || active.length > 0) && <div className="section-t">{t('In progress')}</div>}
        {visits.map((c) => { const sh = shops.find((x) => x.id === c.shopId); return (
          <button key={c.id} className="visit-card" onClick={() => go('visit', { id: c.id })}>
            <Avatar src={sh.photo || demoAvatar(sh.id)} name={sh.name} size={46} />
            <div className="grow"><div className="tiny" style={{ opacity: 0.75 }}>{c.status === 'pending' ? t('Waiting for the shop to accept') : t('Visit accepted · directions open')}</div><div className="bold ell">{sh.name}</div>
              {c.status === 'accepted' && <div className="small">{fmtDist(c.dist)} · ~{walkMins(c.dist)} min {t('walk')}</div>}</div>
            <I n="dir" s={20} />
          </button>) })}
        {active.map((j) => <JobRow key={j.id} j={j} shop={shops.find((s) => s.id === j.shopId)} onClick={() => go('job', { id: j.id })} />)}
        {!visits.length && !active.length && <p className="home-empty">{t('Nothing printing right now.')}</p>}
        {recent.length > 0 && <>
          <div className="section-t">{t('Your shops')}</div>
          <div className="shop-chips">
            {recent.map((s) => (
              <button key={s.id} onClick={() => go('upload', { shopId: s.id })}>
                <span className="sc-av"><Avatar src={s.photo || demoAvatar(s.id)} name={s.name} size={48} /><i className={s.open ? 'on' : ''} /></span>
                <span className="ell">{s.name.split(' ')[0]}</span>
              </button>
            ))}
            <button onClick={() => go('map')}><span className="sc-av more"><I n="map" s={20} /></span><span>{t('More')}</span></button>
          </div>
        </>}
      </div>
    </>
  )
}

function JobRow({ j, shop, onClick }) {
  return (
    <button className="list-item" onClick={onClick}>
      <Thumb src={j.file.thumb} />
      <div className="grow">
        <div className="bold ell">{j.file.name}</div>
        <div className="small muted ell">{shop?.name}</div>
        <div style={{ marginTop: 5 }}><Pill status={j.status} /></div>
      </div>
      <div className="bold">{taka(j.price)}</div>
    </button>
  )
}

/* ---------------- shops / map ---------------- */
function MapView({ shops, sel, onPick }) {
  return (
    <div className="map">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" width="100%" height="100%" style={{ position: 'absolute', inset: 0 }}>
        <rect width="100" height="100" fill="#eaf0ea" />
        <path d="M-5 18 C 20 25, 30 10, 50 16 S 85 30, 105 20 L105 0 L-5 0Z" fill="#cfe3f0" />
        <rect x="62" y="74" width="20" height="14" rx="2" fill="#d4e8d0" />
        <rect x="8" y="40" width="12" height="10" rx="2" fill="#d4e8d0" />
        <g stroke="#fff" strokeLinecap="round">
          <path d="M0 52 L100 48" strokeWidth="4" /><path d="M46 0 L52 100" strokeWidth="4" />
          <path d="M0 78 L100 70" strokeWidth="2.4" /><path d="M20 100 L28 22" strokeWidth="2.4" /><path d="M75 100 L70 24" strokeWidth="2.4" /><path d="M28 34 L95 36" strokeWidth="1.6" />
        </g>
        <g fill="#8aa39a" fontSize="2.6" fontWeight="700" fontFamily="Inter,sans-serif">
          <text x="60" y="9">Hatirjheel</text><text x="34" y="62">MERUL BADDA</text><text x="80" y="58">AFTABNAGAR</text><text x="4" y="92">RAMPURA</text><text x="10" y="27">MIDDLE BADDA</text>
        </g>
      </svg>
      <div className="me" style={{ left: '50%', top: '56%' }} />
      {shops.map((s) => (
        <button key={s.id} className={'pin' + (!s.open ? ' closed' : s.rating < 3.5 ? ' low' : '') + (sel === s.id ? ' sel' : '')} style={{ left: s.x + '%', top: s.y + '%' }} onClick={() => onPick(s.id)}>
          <span className="pb">{s.name.split(' ')[0]} · ★{s.rating}</span><span className="pt" />
        </button>
      ))}
    </div>
  )
}

function MapScreen({ go }) {
  const shops = useStore((s) => s.shops)
  const blocked = useStore((s) => s.blocked)
  const [sel, setSel] = useState(null)
  const visible = shops.filter((s) => !blocked.includes(s.id))
  const sorted = [...visible].sort((a, b) => (b.open - a.open) || ((a.rating < 3.5) - (b.rating < 3.5)) || b.rating - a.rating)
  const shop = shops.find((s) => s.id === sel)
  return (
    <>
      <AppBar title="Nearby shops" />
      <div className="body">
        <MapView shops={visible} sel={sel} onPick={setSel} />
        <p className="tiny muted" style={{ margin: '-4px 2px 10px' }}>These shops, addresses and the map are made up for the demo. They are not real businesses. Shops appear as open while their on-duty switch is on.</p>
        {sorted.map((s) => (
          <button key={s.id} className="list-item" onClick={() => setSel(s.id)}>
            <Avatar src={s.photo || demoAvatar(s.id)} name={s.name} size={44} className={s.open ? '' : 'dim'} />
            <div className="grow">
              <div className="bold ell">{s.name}</div>
              <div className="small muted ell">{s.area} · <span className="stars">★ {s.rating}</span> ({s.ratings})</div>
              {s.rating < 3.5 && <div style={{ marginTop: 4 }}><Pill tone="amber">Low rating: customers reported problems</Pill></div>}
            </div>
            {s.open ? <Pill tone="green">Open</Pill> : <Pill tone="gray">Closed</Pill>}
          </button>
        ))}
        {blocked.length > 0 && <button className="btn ghost sm" style={{ margin: '8px auto' }} onClick={() => setState({ blocked: [] })}>Unblock {blocked.length} shop{blocked.length > 1 ? 's' : ''}</button>}
      </div>
      {shop && <ShopSheet shop={shop} onClose={() => setSel(null)} onSend={() => { setSel(null); go('upload', { shopId: shop.id }) }} onVisit={(id) => { setSel(null); go('visit', { id }) }} />}
    </>
  )
}

export function requestVisit(shop) {
  const s = getState()
  const open = (s.connections || []).find((c) => c.shopId === shop.id && c.customer.phone === s.user.phone && ['pending', 'accepted'].includes(c.status))
  if (open) return open.id
  const d = mapDist(shop)
  const c = { id: 'v-' + uid(), shopId: shop.id, customer: { name: s.user.name, phone: s.user.phone }, photo: s.user.photo || null, status: 'pending', dist: d, startDist: d, createdAt: now() }
  setState((st) => ({ connections: [...(st.connections || []), c] }))
  return c.id
}

function ShopSheet({ shop, onClose, onSend, onVisit }) {
  const t = useT('customer')
  const user = useStore((s) => s.user)
  const visit = useStore((s) => (s.connections || []).find((c) => c.shopId === shop.id && c.customer.phone === s.user?.phone && ['pending', 'accepted'].includes(c.status)))
  const r = shop.rates
  const [dir, setDir] = useState(false)
  return (
    <div className="sheet-bg" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <div className="grab" />
        <div className="between"><h3>{shop.name}</h3>{shop.open ? <Pill tone="green">Open now</Pill> : <Pill tone="gray">Closed</Pill>}</div>
        <p className="small muted" style={{ margin: '4px 0 10px' }}><I n="pin" s={13} /> {shop.address}</p>
        {shop.located ? <div className="mapframe sm" style={{ marginBottom: 10 }}><iframe title="Shop on map" src={mapsEmbed({ address: shop.address, ...(shop.geo || {}) })} loading="lazy" /></div> : <div style={{ marginBottom: 8 }}><Pill tone="blue">Sample shop for the demo</Pill></div>}
        <div className="stars" style={{ marginBottom: 12 }}>★ {shop.rating} <span className="muted">· {shop.ratings} ratings from completed jobs</span></div>
        <div className="keeper">
          <Avatar src={shop.photo || demoAvatar(shop.id)} name={shop.owner || shop.name} size={64} />
          <div className="grow">
            <div className="tiny muted">{t('Shopkeeper')}</div>
            <div className="bold">{shop.owner || t('Sample shopkeeper')}</div>
            <div className="tiny" style={{ color: 'var(--green)' }}><I n="check" s={12} /> {shop.photo ? t('Selfie taken at sign-up') : t('Sample photo (made-up shop)')}</div>
            <div className="tiny muted">{t('Check this face when you arrive.')}</div>
          </div>
        </div>
        {shop.open && <button className="btn" style={{ marginBottom: 10 }} onClick={() => onVisit(visit ? visit.id : requestVisit(shop))}><I n="dir" s={16} /> {visit ? t('See my visit') : t('Ask to visit and get directions')}</button>}
        {!user?.photo && shop.open && !visit && <p className="tiny muted" style={{ margin: '-4px 2px 10px' }}>{t('Tip: add your photo in Profile so the shopkeeper can recognise you. It is optional.')}</p>}
        <NoDataHelp shop={shop} t={t} />
        <BkashCard shop={shop} />
        <div className="card flat">
          <h4>Price list</h4>
          <dl className="kv">
            <dt>B/W page</dt><dd>{taka(r.bw)}</dd><dt>Colour page</dt><dd>{taka(r.color)}</dd>
            <dt>Double-sided B/W, per side</dt><dd>{taka(r.bwDouble)}</dd><dt>Certificate paper</dt><dd>{taka(r.certificate)}</dd>
            <dt>Photo paper</dt><dd>{taka(r.photo)}</dd><dt>Passport photo set</dt><dd>{taka(r.passport)}</dd>
          </dl>
        </div>
        {dir && <Alert tone="blue" icon="dir">In the real app, Directions opens your phone's map app at the pin the shop set during setup. This demo shop is made up, so there is no real location to open.</Alert>}
        <div className="btns" style={{ marginBottom: 8 }}>
          {shop.located
            ? <a className="btn ghost" href={mapsLink({ address: shop.address, ...(shop.geo || {}) })} target="_blank" rel="noreferrer"><I n="dir" s={16} /> Directions</a>
            : <button className="btn ghost" onClick={() => setDir(true)}><I n="dir" s={16} /> Directions</button>}
          <button className="btn" disabled={!shop.open} onClick={onSend}><I n="send" s={16} /> Send a file</button>
        </div>
        <button className="btn ghost sm" style={{ margin: '0 auto', color: 'var(--red)' }} onClick={() => { setState((s) => ({ blocked: [...s.blocked, shop.id] })); onClose() }}><I n="block" s={15} /> Block this shop</button>
      </div>
    </div>
  )
}

/* ---------------- upload + analysis ---------------- */
function Analysing({ steps }) {
  return (
    <div className="card" style={{ textAlign: 'center', paddingTop: 22 }}>
      <div className="spin" />
      <div className="bold" style={{ marginBottom: 10 }}><span className="ai-tag"><I n="spark" s={12} /> SMART CHECK · RULE-BASED</span></div>
      <div className="checks" style={{ textAlign: 'left' }}>
        {steps.map((s, i) => <div key={i}><span style={{ color: i < steps.length - 1 ? 'var(--green)' : 'var(--muted)' }}><I n={i < steps.length - 1 ? 'check' : 'clock'} s={15} /></span>{s}</div>)}
      </div>
    </div>
  )
}

async function saveAnalysed(a, original, kind, extra = {}) {
  const f = { id: 'f-' + uid(), name: original, kind, createdAt: now(), ...a, text: undefined, ...extra }
  setState((s) => ({ files: [f, ...s.files] }))
  return f
}

function Upload({ go, back, cur }) {
  const [steps, setSteps] = useState(null)
  const [err, setErr] = useState('')
  const run = async (file) => {
    setErr(''); setSteps(['Reading file'])
    try {
      const a = await analyseFile(file, (s) => setSteps((x) => (x[x.length - 1] === s ? x : [...x.slice(-5), s])))
      setSteps((x) => [...x, 'Naming and sorting'])
      await new Promise((r) => setTimeout(r, 350))
      const f = await saveAnalysed(a, file.name, 'upload')
      if (a.type === 'PDF') await putBlob(f.id, file)
      go('configure', { fileId: f.id, shopId: cur.shopId })
    } catch (e) { console.error(e); setSteps(null); setErr('Could not read that file. Try a PDF or an image.') }
  }
  const sample = async (name) => {
    const res = await fetch(base + 'samples/' + name)
    const blob = await res.blob()
    run(new File([blob], name, { type: 'application/pdf' }))
  }
  return (
    <>
      <AppBar title="Upload a file" onBack={back} />
      <div className="body">
        {steps ? <Analysing steps={steps} /> : (
          <>
            <label className="drop">
              <input type="file" hidden accept=".pdf,.doc,.docx,.ppt,.pptx,image/*" onChange={(e) => e.target.files[0] && run(e.target.files[0])} />
              <div style={{ color: 'var(--brand)', marginBottom: 6 }}><I n="upload" s={30} /></div>
              <div className="bold">Choose a file</div>
              <div className="small muted">PDF, Word, PowerPoint or a photo</div>
            </label>
            {err && <div style={{ marginTop: 10 }}><Alert tone="red">{err}</Alert></div>}
            <div className="section-t">Or try a sample</div>
            <button className="list-item" onClick={() => sample('biology-chapter-1-notes.pdf')}>
              <div className="thumb"><I n="cv" /></div>
              <div className="grow"><div className="bold">Biology notes.pdf</div><div className="small muted">12 pages, 2 with colour, 1 blank</div></div>
            </button>
            <button className="list-item" onClick={() => sample('hsc-certificate.pdf')}>
              <div className="thumb"><I n="cv" /></div>
              <div className="grow"><div className="bold">scan_0042.pdf</div><div className="small muted">A certificate with a meaningless name</div></div>
            </button>
            <p className="tiny muted" style={{ marginTop: 10 }}>Your file is checked on this phone: exact page count, colour pages, blank pages and edges.</p>
          </>
        )}
      </div>
    </>
  )
}

/* ---------------- settings + price ---------------- */
function Configure({ back, reset, cur, user }) {
  const files = useStore((s) => s.files)
  const shops = useStore((s) => s.shops)
  const known = useStore((s) => s.knownShops)
  const blocked = useStore((s) => s.blocked)
  const jobs = useStore((s) => s.jobs)
  const editing = cur.jobId && jobs.find((j) => j.id === cur.jobId)
  const file = files.find((f) => f.id === cur.fileId)
  const lastShop = jobs.filter((j) => j.mine).sort((a, b) => b.createdAt - a.createdAt)[0]?.shopId
  const [shopId, setShopId] = useState(editing?.shopId || cur.shopId || lastShop || 's1')
  const sugg = useMemo(() => suggestSettings(file || {}), [file])
  const [st, setSt] = useState(editing?.settings || sugg.settings)
  const [range, setRange] = useState(editing?.settings.from || editing?.settings.to ? 'range' : 'all')
  const [pickShop, setPickShop] = useState(false)
  const [check, setCheck] = useState(false)
  if (!file) return <><AppBar title="Print settings" onBack={back} /><div className="body"><div className="empty">This file is no longer in your folder.</div></div></>
  const shop = shops.find((s) => s.id === shopId)
  const q = quote(file, st, shop.rates)
  const warns = warningsFor({ ...file, useEnhanced: st.enhanced })
  const set = (k, v) => setSt((x) => ({ ...x, [k]: v }))
  const special = ['passport', 'stamp', 'photo', 'certificate'].includes(st.quality)

  const send = (force) => {
    if (force !== true && !known.includes(shopId)) { setCheck(true); return }
    const settings = range === 'all' ? { ...st, from: undefined, to: undefined } : st
    const fileSnap = { name: file.aiName, type: file.type, pages: file.pages, colorPages: file.colorPages.length, blankPages: file.blankPages, thumb: file.thumb, enhanced: !!st.enhanced, warnings: warns.map((w) => w.text) }
    if (editing) {
      updateJob(editing.id, { settings, price: q.total, quote: q, status: 'sent', undoReason: null, file: fileSnap }, 'Customer edited and sent again')
      reset('job', { id: editing.id })
      return
    }
    const s = getState()
    const id = 'j-' + String(s.nextJob).padStart(4, '0')
    const job = {
      id, code: String(s.nextJob).padStart(4, '0'), shopId, mine: true, fileId: file.id,
      customer: { name: user.name, phone: user.phone, photo: getState().user?.photo || null }, file: fileSnap, settings, price: q.total, quote: q,
      status: 'sent', createdAt: now(), log: [{ t: now(), label: 'Sent by customer' }],
    }
    setState({ jobs: [...s.jobs, job], nextJob: s.nextJob + 1 })
    reset('job', { id })
  }

  return (
    <>
      <AppBar title={editing ? 'Edit and resend' : 'Print settings'} onBack={back} />
      <div className="body">
        <div className="card">
          <div className="row top">
            <Thumb src={file.thumb} />
            <div className="grow">
              <span className="ai-tag"><I n="spark" s={11} /> AUTO-NAMED</span>
              <div className="bold" style={{ marginTop: 4 }}>{file.aiName}</div>
              <div className="tiny muted ell">was “{file.name}” · {file.category}</div>
              <div className="small" style={{ marginTop: 6 }}>{file.type} · <b>{file.pages}</b> page{file.pages > 1 ? 's' : ''}{file.estimated ? ' (estimate)' : ''} · <b>{file.colorPages.length}</b> with colour</div>
            </div>
          </div>
        </div>
        {warns.map((w, i) => (
          <Alert key={i} tone={w.tone}>{w.text}{w.fix === 'skipBlank' && <div style={{ marginTop: 6 }}><button className="chip on" style={{ padding: '4px 10px' }} onClick={() => set('skipBlank', !st.skipBlank)}>{st.skipBlank ? 'Blank pages skipped ✓' : 'Skip blank pages'}</button></div>}</Alert>
        ))}
        {sugg.tips.length > 0 && <Alert tone="blue" icon="spark">{sugg.tips.join(' ')}</Alert>}
        <PagePreview file={file} st={st} range={range} />
        {file.preview && <PhotoFix file={file} on={!!st.enhanced} setOn={(v) => set('enhanced', v)} paper={st.quality === 'photo' || st.quality === 'passport' || st.quality === 'stamp' ? 'photo' : 'plain'} />}

        <div className="card">
          <div className="section-t" style={{ marginTop: 0 }}>Quality</div>
          <Chips value={st.quality} onChange={(v) => set('quality', v)} options={[['normal', 'Normal'], ['certificate', 'Certificate'], ['photo', 'Photo'], ['passport', 'Passport'], ['stamp', 'Stamp size']]} />
          {!special && <>
            <div className="section-t">Colour</div>
            <Chips value={st.color} onChange={(v) => set('color', v)} options={[['bw', 'Black & white'], ['color', 'Colour']]} />
            <div className="section-t">Sides</div>
            <Chips value={st.sides} onChange={(v) => set('sides', v)} options={[['single', 'Single-sided'], ['double', 'Double-sided']]} />
          </>}
          <div className="between" style={{ marginTop: 14 }}>
            <div className="bold small">{st.quality === 'passport' || st.quality === 'stamp' ? 'Sets' : 'Copies'}</div>
            <Stepper value={st.copies} onChange={(v) => set('copies', v)} />
          </div>
          {!['passport', 'stamp'].includes(st.quality) && <>
            <div className="section-t">Pages</div>
            <Chips value={range} onChange={setRange} options={[['all', `All ${file.pages}`], ['range', 'Page range']]} />
            {range === 'range' && (
              <div className="row" style={{ marginTop: 8 }}>
                <input className="input" type="number" min="1" max={file.pages} placeholder="From" value={st.from || ''} onChange={(e) => set('from', +e.target.value || undefined)} />
                <span className="muted">to</span>
                <input className="input" type="number" min="1" max={file.pages} placeholder="To" value={st.to || ''} onChange={(e) => set('to', +e.target.value || undefined)} />
              </div>
            )}
            <div className="section-t">Paper</div>
            <Chips value={st.paper} onChange={(v) => set('paper', v)} options={[['A4', 'A4'], ['Letter', 'Letter'], ['Legal', 'Legal']]} />
          </>}
        </div>

        <div className="card">
          <div className="between" style={{ marginBottom: 8 }}>
            <div className="grow"><div className="tiny muted bold">PRINT AT</div><div className="bold ell">{shop.name}</div></div>
            {!editing && <button className="btn ghost sm" onClick={() => setPickShop(true)}>Change</button>}
          </div>
          <div className="dashed" />
          {q.lines.map((l, i) => <div className="qline" key={i}><span>{l.qty} × {l.label} @ {taka(l.rate)}</span><span>{taka(l.amount)}</span></div>)}
          <div className="qline total"><span>Total</span><span>{taka(q.total)}</span></div>
          <p className="tiny muted" style={{ marginTop: 6 }}>{q.pages} page{q.pages !== 1 ? 's' : ''} × {q.copies} · {q.sheets} sheet{q.sheets !== 1 ? 's' : ''} of paper. Exact count × this shop's own rates.</p>
        </div>
        <button className="btn" disabled={!q.total || !shop.open || blocked.includes(shopId)} onClick={() => send()}><I n="send" s={17} /> {editing ? 'Send again' : 'Send to shop'} · {taka(q.total)}</button>
        {!shop.open && <p className="tiny muted" style={{ textAlign: 'center', marginTop: 6 }}>This shop is closed right now.</p>}
      </div>

      {pickShop && (
        <div className="sheet-bg" onClick={() => setPickShop(false)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <div className="grab" /><h3 style={{ marginBottom: 10 }}>Choose a shop</h3>
            {shops.filter((s) => !blocked.includes(s.id)).map((s) => {
              const p = quote(file, st, s.rates).total
              return (
                <button key={s.id} className="list-item" disabled={!s.open} style={{ opacity: s.open ? 1 : 0.5 }} onClick={() => { setShopId(s.id); setPickShop(false) }}>
                  <Avatar src={s.photo || demoAvatar(s.id)} name={s.name} size={44} />
                  <div className="grow"><div className="bold ell">{s.name}</div><div className="small muted">{s.area} · <span className="stars">★ {s.rating}</span>{!s.open && ' · Closed'}</div></div>
                  <div className="bold">{taka(p)}</div>
                </button>
              )
            })}
          </div>
        </div>
      )}
      {check && (
        <div className="sheet-bg" onClick={() => setCheck(false)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <div className="grab" />
            <h3>First time with this shop</h3>
            <p className="small muted" style={{ marginTop: 4 }}>Check that these match what the shop shows at the counter before your first file goes there.</p>
            <div className="match">
              <div><span className="muted tiny">SHOP</span><b>{shop.name}</b>{shop.phone}</div>
              <div><span className="muted tiny">YOU, AS THE SHOP SEES YOU</span><b>{user.name}</b>{maskPhone(user.phone)}</div>
            </div>
            <button className="btn" onClick={() => { setState((s) => ({ knownShops: [...s.knownShops, shopId] })); setCheck(false); send(true) }}><I n="check" s={17} /> They match, send</button>
            <button className="btn ghost" style={{ marginTop: 8 }} onClick={() => setCheck(false)}>They don't match</button>
          </div>
        </div>
      )}
    </>
  )
}

/* ---------------- job status ---------------- */
function JobView({ cur, back, go }) {
  const job = useStore((s) => s.jobs.find((j) => j.id === cur.id))
  const shop = useStore((s) => s.shops.find((x) => x.id === job?.shopId))
  const [pay, setPay] = useState(null)
  const [txn, setTxn] = useState('')
  const [stars, setStars] = useState(0)
  const [copied, setCopied] = useState(false)
  const copyNo = (n) => { navigator.clipboard?.writeText(n.replace(/\D/g, '')).catch(() => {}); setCopied(true); setTimeout(() => setCopied(false), 2000) }
  if (!job) return null
  const gone = fileGone(job)
  return (
    <>
      <AppBar title={`Job #${job.code}`} onBack={back} right={<Pill status={job.status} />} />
      <div className="body">
        <div className="card">
          <div className="row top">
            <Thumb src={job.file.thumb} />
            <div className="grow">
              <div className="bold">{job.file.name}</div>
              <div className="small muted">{settingsText(job.settings)}</div>
              <div className="row small muted" style={{ marginTop: 6, gap: 6 }}><Avatar src={shop.photo || demoAvatar(shop.id)} name={shop.name} size={24} /> {shop.name}{shop.owner ? ` · ${shop.owner}` : ''}</div>
            </div>
            <div className="bold">{taka(job.price)}</div>
          </div>
        </div>

        {job.status === 'sent' && (
          <div className="card" style={{ textAlign: 'center' }}>
            <div className="spin" />
            <div className="bold">Waiting for {shop.name.split(' ')[0]} to check your file</div>
            <p className="small muted" style={{ marginTop: 4 }}>They'll send you a summary to approve. Nothing prints until you both say OK.</p>
          </div>
        )}

        {job.status === 'undone' && (
          <>
            <Alert tone="red" icon="undo"><b>The shop sent this back.</b><br />{job.undoReason}</Alert>
            <button className="btn" onClick={() => go('configure', { fileId: job.fileId, jobId: job.id })}>Edit settings and send again</button>
            <button className="btn ghost" style={{ marginTop: 8 }} onClick={() => updateJob(job.id, { status: 'cancelled' }, 'Cancelled by customer')}>Cancel job</button>
          </>
        )}

        {job.status === 'summary' && (
          <div className="card" style={{ border: '2px solid var(--blue)' }}>
            <div className="row" style={{ marginBottom: 8 }}><span style={{ color: 'var(--blue)' }}><I n="receipt" /></span><h4 style={{ margin: 0 }}>Summary from the shop</h4></div>
            <dl className="kv" style={{ marginBottom: 12 }}>
              <dt>File</dt><dd>{job.file.name}</dd>
              <dt>Pages</dt><dd>{job.quote?.pages ?? job.file.pages}</dd>
              <dt>Settings</dt><dd>{settingsText(job.settings)}</dd>
              <dt>Paper</dt><dd>{job.quote?.sheets} sheets</dd>
              <dt>Price</dt><dd style={{ fontSize: 17 }}>{taka(job.price)}</dd>
            </dl>
            <button className="btn" onClick={() => updateJob(job.id, { status: 'approved' }, 'Customer approved the summary')}><I n="check" s={17} /> Looks right, go to payment</button>
            <button className="btn ghost" style={{ marginTop: 8 }} onClick={() => go('configure', { fileId: job.fileId, jobId: job.id })}>Change something</button>
          </div>
        )}

        {job.status === 'approved' && job.paidAt && <Alert tone="green" icon="printer">Payment received. The shop is printing your file now.</Alert>}

        {job.status === 'approved' && !job.paidAt && (
          <div className="card">
            <h4 style={{ marginBottom: 4 }}>Pay {taka(job.price)} first</h4>
            <p className="small muted" style={{ marginBottom: 10 }}>You checked your file and approved it. The shop prints as soon as your payment arrives.</p>
            {!job.paymentChoice && (
              <div className="card flat bk-pay">
                <div className="small muted">bKash number from {shop.name.split(' ')[0]}’s shop profile</div>
                <div className="between" style={{ gap: 8 }}>
                  <div className="price-big" style={{ fontSize: 24, color: '#e2136e' }}>{shop.bkash || shop.phone}</div>
                  <button className="btn ghost sm" onClick={() => copyNo(shop.bkash || shop.phone)}>{copied ? 'Copied' : 'Copy'}</button>
                </div>
                <ol className="bk-steps small">
                  <li>Open your bKash app and choose <b>Send Money</b>.</li>
                  <li>Paste this number and send <b>{taka(job.price)}</b>. Write <b>{job.code}</b> as the reference.</li>
                  <li>Come back and type the Transaction ID (TrxID) from bKash.</li>
                </ol>
                <label className="field" style={{ marginTop: 6 }}><span>bKash Transaction ID</span><input className="input" placeholder="e.g. 9BK7Q2LX1M" value={txn} onChange={(e) => setTxn(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))} /></label>
                <div className="btns">
                  <button className="btn ghost sm" onClick={() => setTxn('9' + Math.random().toString(36).slice(2, 11).toUpperCase())}>Fill demo ID</button>
                  <button className="btn bkash sm" disabled={txn.length < 8} onClick={() => updateJob(job.id, { paymentChoice: 'bkash', txn, bkashNo: shop.bkash || shop.phone }, `Customer paid by bKash (${txn})`)}>I’ve paid</button>
                </div>
                <button className="btn ghost sm" style={{ marginTop: 8 }} onClick={() => updateJob(job.id, { paymentChoice: 'cash' }, 'Customer will pay cash at the counter')}><I n="cash" s={15} /> Pay cash at the counter instead</button>
              </div>
            )}
            {job.paymentChoice && <Alert tone="blue" icon="clock">{job.paymentChoice === 'cash' ? `Pay ${taka(job.price)} cash at the counter. The shop prints after it gets the cash.` : `bKash payment sent (TrxID ${job.txn}). Waiting for the shop to check it. Then it prints.`}</Alert>}
            {job.paymentChoice === 'cash' && <button className="btn ghost sm" style={{ marginTop: 6 }} onClick={() => updateJob(job.id, { paymentChoice: null }, 'Customer chose another way to pay')}>Pay by bKash instead</button>}
          </div>
        )}

        {job.status === 'printed' && (
          <div className="card">
            <Alert tone="green" icon="printer">Printed. Collect it at the counter.</Alert>
            {job.paymentChoice && <Alert tone="blue" icon="clock">Waiting for the shop to confirm your payment.</Alert>}
          </div>
        )}

        {job.status === 'paid' && (
          <>
            <div className="receipt">
              <div className="between"><div className="bold">Receipt</div><Pill tone="green">Paid · {job.payment === 'bkash' ? 'bKash' : 'Cash'}</Pill></div>
              <div className="dashed" />
              <dl className="kv">
                <dt>Shop</dt><dd>{shop.name}</dd><dt>Location</dt><dd>{shop.area}</dd>
                <dt>Date</dt><dd>{fmtDate(job.paidAt)}, {fmtTime(job.paidAt)}</dd>
                <dt>File</dt><dd>{job.file.name}</dd><dt>Pages</dt><dd>{job.quote?.pages ?? job.file.pages} × {job.settings.copies}</dd>
                {job.txn && <><dt>bKash ID</dt><dd>{job.txn}</dd></>}
                <dt>Total</dt><dd style={{ fontSize: 16 }}>{taka(job.price)}</dd>
              </dl>
            </div>
            <div className="card flat">
              <div className="row"><span style={{ color: gone ? 'var(--green)' : 'var(--amber)' }}><I n={gone ? 'check' : 'clock'} s={18} /></span>
                <div className="grow small">{gone ? <>Your file has been deleted from the shop. Only the receipt is kept.</> : <>File deletes from the shop in <b><Countdown to={job.fileExpiresAt} /></b></>}</div>
                {!gone && <button className="btn ghost sm" onClick={() => updateJob(job.id, { fileDeletedAt: now() }, 'Customer deleted the file from the shop')}><I n="trash" s={15} /> Delete now</button>}
              </div>
            </div>
            {!job.rated ? (
              <div className="card">
                <h4>Rate {shop.name.split(' ')[0]}</h4>
                <div className="row" style={{ gap: 4, marginBottom: 8 }}>{[1, 2, 3, 4, 5].map((n) => <button key={n} onClick={() => setStars(n)} style={{ color: n <= stars ? '#e6a700' : '#cfd8d5' }}><I n="star" s={28} fill="currentColor" w={0} /></button>)}</div>
                <button className="btn sm" disabled={!stars} onClick={() => updateJob(job.id, { rated: stars }, `Customer rated ${stars}★`)}>Submit rating</button>
                <p className="tiny muted" style={{ marginTop: 6 }}>Only customers with a completed job can rate, so reviews can't be faked.</p>
              </div>
            ) : <p className="small muted" style={{ textAlign: 'center', margin: '4px 0 10px' }}>You rated this job {job.rated}★. Thank you!</p>}
            {job.fileId && <button className="btn ghost" onClick={() => go('configure', { fileId: job.fileId, shopId: job.shopId })}>Print this again</button>}
          </>
        )}

        <div className="section-t">Timeline</div>
        <div className="timeline">{job.log.map((l, i) => <div className="tl" key={i}><b>{fmtTime(l.t)}</b> · {l.label}</div>)}</div>
      </div>
    </>
  )
}

/* ---------------- files ---------------- */
function Files({ go }) {
  const files = useStore((s) => s.files)
  const groups = files.reduce((m, f) => ((m[f.category] ||= []).push(f), m), {})
  return (
    <>
      <AppBar title="My files" />
      <div className="body">
        <div className="alert green"><I n="lock" s={16} /><div>Your personal folder. Files are sorted and named automatically and only you can see them.</div></div>
        {!files.length && <div className="empty">No files yet. Upload, scan or make a CV and it lands here, ready to print again anytime.</div>}
        {Object.entries(groups).map(([cat, list]) => (
          <div key={cat}>
            <div className="section-t">{cat}</div>
            {list.map((f) => (
              <div key={f.id} className="list-item">
                <Thumb src={f.thumb} />
                <div className="grow"><div className="bold ell">{f.aiName}</div><div className="small muted">{f.type} · {f.pages} page{f.pages > 1 ? 's' : ''} · {fmtDate(f.createdAt)}</div></div>
                <button className="btn sm" onClick={() => go('configure', { fileId: f.id })}>Print</button>
              </div>
            ))}
          </div>
        ))}
      </div>
    </>
  )
}

/* ---------------- history ---------------- */
function History({ go }) {
  const t = useT('customer')
  const lang = useLang('customer')
  const jobs = useStore((s) => s.jobs)
  const shops = useStore((s) => s.shops)
  const all = jobs.filter((j) => j.mine).sort((a, b) => b.createdAt - a.createdAt)
  const paid = all.filter((j) => j.status === 'paid')
  const total = paid.reduce((n, j) => n + j.price, 0)
  const day0 = (ts) => { const d = new Date(ts); d.setHours(0, 0, 0, 0); return d.getTime() }
  const today = day0(now())
  const label = (k) => (k === today ? t('Today') : k === today - DAY ? t('Yesterday') : new Date(k).toLocaleDateString(lang === 'bn' ? 'bn-BD' : [], { weekday: 'long', day: 'numeric', month: 'short' }))
  const groups = []
  for (const j of all) { const k = day0(j.createdAt); const g = groups[groups.length - 1]; if (g && g.k === k) g.items.push(j); else groups.push({ k, items: [j] }) }
  const time = (ts) => new Date(ts).toLocaleTimeString(lang === 'bn' ? 'bn-BD' : [], { hour: 'numeric', minute: '2-digit' })
  return (
    <>
      <AppBar title={t('History')} />
      <div className="body">
        <div className="kpis" style={{ gridTemplateColumns: '1fr 1fr' }}>
          <div className="kpi"><div className="v">{bnNum(lang, all.length)}</div><div className="l">{t('Print jobs')}</div></div>
          <div className="kpi"><div className="v">{taka(total)}</div><div className="l">{t('Spent, all shops')}</div></div>
        </div>
        <p className="tiny muted" style={{ margin: '2px 2px 0' }}>{t('Newest first')}</p>
        {!all.length && <div className="empty">{t('No files shared yet.')}</div>}
        {groups.map((g) => (
          <div key={g.k}>
            <div className="section-t">{label(g.k)}</div>
            {g.items.map((j) => {
              const s = shops.find((x) => x.id === j.shopId)
              return (
                <button key={j.id} className="list-item" onClick={() => go('job', { id: j.id })}>
                  <Avatar src={s.photo || demoAvatar(s.id)} name={s.name} size={44} />
                  <div className="grow">
                    <div className="bold ell">{j.file.name}</div>
                    <div className="small muted ell">{s.name}</div>
                    <div className="tiny muted">{t('Shared')} {time(j.createdAt)}{j.status === 'paid' ? ` · ${j.payment === 'bkash' ? 'bKash' : t('Cash')}` : ''}</div>
                  </div>
                  <div style={{ textAlign: 'right' }}><div className="bold">{taka(j.price)}</div><Pill status={j.status}>{t(STATUS[j.status].label)}</Pill></div>
                </button>
              )
            })}
          </div>
        ))}
      </div>
    </>
  )
}

/* ---------------- page-by-page preview ---------------- */
function SharpPage({ file, p, bw, out, flag, fallback }) {
  const [src, setSrc] = useState(null)
  const [busy, setBusy] = useState(true)
  useEffect(() => {
    let live = true
    ;(async () => {
      if (file.type === 'PDF') {
        const blob = await getBlob(file.id)
        if (blob) { try { const url = await renderPdfPage(file.id, blob, p, Math.round(320 * Math.min(3, (window.devicePixelRatio || 1) * 1.5))); if (live) setSrc(url) } catch { /* keep fallback */ } }
      } else if (file.preview) { if (live) setSrc(file.preview) }
      if (live) setBusy(false)
    })()
    return () => { live = false }
  }, [file.id, file.type, file.preview, p])
  return (
    <div className={'pp-page big' + (out ? ' out' : '') + (flag && !out ? ' warn' : '')}>
      <img src={src || fallback} alt={'Page ' + p} style={{ ...(bw ? { filter: 'grayscale(1)' } : {}), ...(!src ? { filter: (bw ? 'grayscale(1) ' : '') + 'blur(1.5px)' } : {}) }} />
      {busy && <span className="pp-loading"><span className="spin" /></span>}
      {out && <span className="pp-skip">Not printed</span>}
      {!out && flag && <span className="pp-flag"><I n="warn" s={11} /> {flag}</span>}
    </div>
  )
}

function PagePreview({ file, st, range }) {
  const [open, setOpen] = useState(null)
  const sett = range === 'all' ? { ...st, from: undefined, to: undefined } : st
  const printing = pagesToPrint(file, sett)
  const all = Array.from({ length: file.pages }, (_, i) => i + 1)
  const thumbs = file.pageThumbs || (file.thumb ? [file.thumb] : [])
  const issue = (p) => (file.blankPages || []).includes(p) ? 'Blank page' : (file.edgePages || []).includes(p) ? 'Close to the edge' : null
  const issues = printing.filter(issue).length
  const bw = st.color === 'bw'
  const page = (p, big) => {
    const src = thumbs[p - 1]
    const out = !printing.includes(p)
    return (
      <div className={'pp-page' + (out ? ' out' : '') + (issue(p) && !out ? ' warn' : '') + (big ? ' big' : '')}>
        {src ? <img src={src} alt={'Page ' + p} style={bw ? { filter: 'grayscale(1)' } : undefined} /> : <div className="pp-none">{file.estimated ? 'Preview after the shop converts it' : 'No preview'}</div>}
        {out && <span className="pp-skip">Not printed</span>}
        {!out && issue(p) && <span className="pp-flag"><I n="warn" s={11} /> {issue(p)}</span>}
      </div>
    )
  }
  if (!thumbs.length && !file.estimated) return null
  return (
    <div className="card pp">
      <div className="between"><h4 style={{ margin: 0 }}><I n="eye" s={16} /> Check every page</h4><span className="tiny muted">{printing.length} of {file.pages} will print</span></div>
      <p className="tiny muted" style={{ margin: '4px 0 10px' }}>This is how each page will come out{bw ? ' in black and white' : ''}. Tap a page to look closer.{issues ? ` ${issues} page${issues > 1 ? 's need' : ' needs'} a look.` : ' No problems found.'}</p>
      <div className="pp-strip">
        {all.slice(0, thumbs.length || 1).map((p) => (
          <button key={p} className="pp-item" onClick={() => thumbs[p - 1] && setOpen(p)}>{page(p)}<span className="tiny">{p}</span></button>
        ))}
        {file.pages > thumbs.length && thumbs.length > 0 && <div className="pp-more tiny muted">+{file.pages - thumbs.length} more</div>}
      </div>
      {open && (
        <div className="pp-view" onClick={() => setOpen(null)}>
          <div onClick={(e) => e.stopPropagation()} className="pp-view-in">
            <div className="between" style={{ marginBottom: 8 }}><b>Page {open} of {file.pages}</b><button className="back" onClick={() => setOpen(null)} aria-label="Close"><I n="x" s={16} /></button></div>
            <SharpPage key={open} file={file} p={open} bw={bw} out={!printing.includes(open)} flag={issue(open)} fallback={thumbs[open - 1]} />
            <div className="btns" style={{ marginTop: 10 }}>
              <button className="btn ghost sm" disabled={open <= 1} onClick={() => setOpen(open - 1)}>Previous</button>
              <button className="btn ghost sm" disabled={open >= thumbs.length} onClick={() => setOpen(open + 1)}>Next</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

/* ---------------- photo fix + print preview ---------------- */
function PhotoFix({ file, on, setOn, paper }) {
  const [busy, setBusy] = useState(false)
  const [views, setViews] = useState(null)
  const [pos, setPos] = useState(50)
  const autoRan = useRef(false)
  const run = useCallback(async () => {
    setBusy(true)
    await new Promise((r) => setTimeout(r, 60))
    const enh = await enhancePhoto(file.preview, { paper })
    const soft = file.lowRes ? Math.min(2.2, 900 / Math.min(file.width, file.height)) : 0
    const [before, after] = await Promise.all([printLook(file.preview, { soft, paper }), printLook(enh.src, { soft: 0, paper })])
    setViews({ before, after, w: file.width * (file.lowRes ? 2 : 1), h: file.height * (file.lowRes ? 2 : 1) })
    setBusy(false)
  }, [file, paper])
  useEffect(() => { if (!autoRan.current) { autoRan.current = true; run().then(() => { if (file.lowRes) setOn(true) }) } }, []) // eslint-disable-line
  useEffect(() => { if (views) run() }, [paper]) // eslint-disable-line
  const dpi0 = dpiOnA4(file.width, file.height)
  const [show, setShow] = useState('compare')
  return (
    <div className="card photofix">
      <div className="between"><h4 style={{ margin: 0 }}><I n="spark" s={16} /> Print preview</h4><span className="ai-tag"><I n="spark" s={11} /> PRINT MATCH</span></div>
      <p className="tiny muted" style={{ margin: '4px 0 10px' }}>Printers make photos duller and softer than on your screen. The fix adjusts the file so the printed photo looks like your original.</p>
      {busy && !views && <div className="pf-busy"><span className="spin" /> Matching the print to your photo…</div>}
      {views && (
        <>
          <div className="seg3">
            <button className={show === 'compare' ? 'on' : ''} onClick={() => setShow('compare')}>On paper: before / after</button>
            <button className={show === 'orig' ? 'on' : ''} onClick={() => setShow('orig')}>Your original</button>
          </div>
          {show === 'compare' ? (
            <div className="cmp" style={{ '--pos': pos + '%' }}>
              <img src={views.before} alt="Printed as it is" />
              <img className="cmp-after" src={views.after} alt="Printed with the fix" />
              <div className="cmp-line"><span>⇆</span></div>
              <span className="cmp-tag l">Printed as is</span><span className="cmp-tag r">Printed with fix</span>
              <input type="range" min="0" max="100" value={pos} onChange={(e) => setPos(+e.target.value)} aria-label="Compare before and after" />
            </div>
          ) : (
            <div className="cmp"><img src={file.preview} alt="Your original photo" /><span className="cmp-tag l">Original on screen</span></div>
          )}
          <p className="tiny muted" style={{ margin: '6px 2px 10px', textAlign: 'center' }}>{show === 'compare' ? `Drag to compare. "Printed with fix" should look like your original. Shown on ${paper === 'photo' ? 'photo' : 'plain'} paper.` : 'This is your photo on screen. Switch back to compare the printed results.'}</p>
          <div className="kv2">
            <div><b>{file.width}×{file.height}</b><span>As is · ≈{dpi0} DPI on A4</span></div>
            <div><b>{views.w}×{views.h}</b><span>With fix · ≈{dpiOnA4(views.w, views.h)} DPI on A4</span></div>
          </div>
          <div className="seg2">
            <button className={on ? 'on' : ''} onClick={() => setOn(true)}><I n="check" s={14} /> Print with fix{file.lowRes ? ' (recommended)' : ''}</button>
            <button className={!on ? 'on' : ''} onClick={() => setOn(false)}>Print as is</button>
          </div>
          {busy && <p className="tiny muted" style={{ marginTop: 6 }}>Updating preview…</p>}
        </>
      )}
    </div>
  )
}

/* ---------------- visit (ask the shop, then walk there) ---------------- */
function Visit({ cur, back, go }) {
  const t = useT('customer')
  const c = useStore((s) => (s.connections || []).find((x) => x.id === cur.id))
  const shop = useStore((s) => s.shops.find((x) => x.id === c?.shopId))
  if (!c || !shop) return <><AppBar onBack={back} title={t('Visit')} /><div className="body"><div className="empty">{t('This visit has ended.')}</div></div></>
  const p = c.startDist ? Math.min(1, Math.max(0, 1 - c.dist / c.startDist)) : 0
  const me = { x: 50 + (shop.x - 50) * p, y: 56 + (shop.y - 56) * p }
  const arrived = c.status === 'accepted' && c.dist <= 20
  const loc = { address: shop.address, ...(shop.geo || {}) }
  return (
    <>
      <AppBar onBack={back} title={t('Visit')} />
      <div className="body">
        <div className="keeper big">
          <Avatar src={shop.photo || demoAvatar(shop.id)} name={shop.owner || shop.name} size={72} />
          <div className="grow"><div className="bold">{shop.name}</div><div className="small muted">{shop.owner || t('Sample shopkeeper')} · {shop.area}</div>
            <div style={{ marginTop: 6 }}>{c.status === 'pending' ? <Pill tone="amber">{t('Waiting for the shop to accept')}</Pill> : c.status === 'accepted' ? <Pill tone="green">{arrived ? t('You have arrived') : t('Accepted · on your way')}</Pill> : c.status === 'busy' ? <Pill tone="red">{t('Shop is busy')}</Pill> : <Pill tone="gray">{t('Visit ended')}</Pill>}</div>
          </div>
        </div>
        <div className="map route">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" width="100%" height="100%" style={{ position: 'absolute', inset: 0 }}>
            <rect width="100" height="100" fill="#e6e9eb" />
            <g stroke="#fff" strokeLinecap="round"><path d="M0 52 L100 48" strokeWidth="4" /><path d="M46 0 L52 100" strokeWidth="4" /><path d="M0 78 L100 70" strokeWidth="2.4" /><path d="M75 100 L70 24" strokeWidth="2.4" /><path d="M28 34 L95 36" strokeWidth="1.6" /></g>
            {c.status === 'accepted' && <><path d={`M50 56 L${shop.x} ${shop.y}`} stroke="#536878" strokeWidth="1.6" strokeDasharray="2.5 2" fill="none" /><path d={`M50 56 L${me.x} ${me.y}`} stroke="#0A0A0A" strokeWidth="1.8" fill="none" /></>}
          </svg>
          <div className="me" style={{ left: me.x + '%', top: me.y + '%' }} />
          <div className="shop-pin" style={{ left: shop.x + '%', top: shop.y + '%' }}><img src={shop.photo || demoAvatar(shop.id)} alt="" /></div>
        </div>
        {c.status === 'pending' && <Alert tone="blue" icon="clock">{t('We asked the shop if they are open and if you are going the right way. Directions open when they accept.')}</Alert>}
        {c.status === 'busy' && <Alert tone="red" icon="clock">{t('The shop is busy right now. Try another shop nearby.')}</Alert>}
        {c.status === 'accepted' && (
          <>
            <div className="kpis" style={{ gridTemplateColumns: '1fr 1fr' }}>
              <div className="kpi"><div className="v">{fmtDist(c.dist)}</div><div className="l">{t('Still to go')}</div></div>
              <div className="kpi"><div className="v">~{walkMins(c.dist)} min</div><div className="l">{t('Walking')}</div></div>
            </div>
            {shop.located
              ? <a className="btn" href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(loc.lat != null ? loc.lat + ',' + loc.lng : loc.address)}&travelmode=walking`} target="_blank" rel="noreferrer"><I n="dir" s={16} /> {t('Open turn-by-turn directions')}</a>
              : <Alert tone="blue" icon="info">{t('This sample shop has no real address, so the route above is a demo. Shops that sign up set a real map pin.')}</Alert>}
            <p className="tiny muted" style={{ margin: '8px 2px' }}>{t('The shopkeeper can see how far away you are until the visit ends.')} {c.photo ? t('They can also see your photo, only during this visit.') : ''}</p>
            <button className="btn ghost" style={{ marginTop: 4 }} onClick={() => go('upload', { shopId: shop.id })}><I n="send" s={16} /> {t('Send a file to this shop')}</button>
            <div style={{ marginTop: 10 }}><NoDataHelp shop={shop} t={t} /></div>
          </>
        )}
        {['pending', 'accepted'].includes(c.status) && <button className="btn ghost sm" style={{ margin: '10px auto 0', color: 'var(--red)' }} onClick={() => { endConnections((x) => x.id === c.id, 'customer'); back() }}>{t('End visit')}</button>}
      </div>
    </>
  )
}

/* ---------------- profile ---------------- */
function Profile() {
  const t = useT('customer')
  const lang = useLang('customer')
  const user = useStore((s) => s.user)
  const jobs = useStore((s) => s.jobs)
  const acct = useStore((s) => s.accounts?.[digits(s.user?.phone || '')])
  const [editing, setEditing] = useState(false)
  const [nm, setNm] = useState(user.fullName || user.name)
  const [pinOpen, setPinOpen] = useState(false)
  const [p0, setP0] = useState(EMPTY), [p1, setP1] = useState(EMPTY), [p2, setP2] = useState(EMPTY)
  const [msg, setMsg] = useState(null)
  const mine = jobs.filter((j) => j.mine)
  const spent = mine.filter((j) => j.status === 'paid').reduce((n, j) => n + j.price, 0)
  const shopsUsed = new Set(mine.map((j) => j.shopId)).size
  const initials = (user.fullName || user.name).split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase()
  const saveName = () => {
    const full = nm.trim(); if (full.length < 2) return
    const key = digits(user.phone)
    setState((s) => ({ user: { ...s.user, name: full.split(' ')[0], fullName: full }, accounts: s.accounts?.[key] ? { ...s.accounts, [key]: { ...s.accounts[key], name: full } } : s.accounts }))
    setEditing(false)
  }
  const changePin = () => {
    const a = p1.join(''), b = p2.join('')
    if (acct && pinHash(p0.join(''), user.phone) !== acct.pin) { setMsg(['red', t('Wrong current PIN.')]); setP0(EMPTY); return }
    if (a !== b) { setMsg(['red', t("The two PINs don't match.")]); setP2(EMPTY); return }
    if (/^(\d)\1{3}$/.test(a) || a === '1234') { setMsg(['red', t('That PIN is too easy to guess.')]); return }
    const key = digits(user.phone)
    setState((s) => ({ accounts: { ...(s.accounts || {}), [key]: { ...(s.accounts?.[key] || { name: user.fullName || user.name }), pin: pinHash(a, user.phone) } } }))
    setPinOpen(false); setP0(EMPTY); setP1(EMPTY); setP2(EMPTY); setMsg(['green', t('PIN changed.')])
  }
  return (
    <>
      <AppBar title={t('Profile')} />
      <div className="body">
        <div className="profile-hero">
          {user.photo ? <img className="profile-av" src={user.photo} alt="" /> : <div className="profile-av">{initials}</div>}
          <div className="grow">
            {editing
              ? <div className="row" style={{ gap: 6 }}><input className="input" value={nm} onChange={(e) => setNm(e.target.value)} style={{ padding: '8px 10px' }} /><button className="btn sm" style={{ width: 'auto' }} onClick={saveName}>{t('Save')}</button></div>
              : <div className="profile-name">{user.fullName || user.name}</div>}
            <div className="small" style={{ opacity: 0.8 }}>{user.phone}</div>
          </div>
          {!editing && <button className="back" title={t('Edit')} onClick={() => setEditing(true)}><I n="edit" s={16} /></button>}
        </div>
        <div className="card">
          <h4><I n="user" s={16} /> {t('Your photo')} <span className="tiny muted" style={{ fontWeight: 500 }}>· {t('optional')}</span></h4>
          <p className="tiny muted" style={{ marginBottom: 8 }}>{t('A shopkeeper sees it only after you connect for a visit or a print job, so they can recognise you. It is removed from their side once printing and payment are done.')}</p>
          <PhotoCapture value={user.photo} seed={user.phone} t={t} onChange={(ph) => { const key = digits(user.phone); setState((s) => ({ user: { ...s.user, photo: ph }, accounts: s.accounts?.[key] ? { ...s.accounts, [key]: { ...s.accounts[key], photo: ph } } : s.accounts })) }} />
          {user.photo && <button className="btn ghost sm" style={{ margin: '8px auto 0', color: 'var(--red)' }} onClick={() => { const key = digits(user.phone); setState((s) => ({ user: { ...s.user, photo: null }, accounts: s.accounts?.[key] ? { ...s.accounts, [key]: { ...s.accounts[key], photo: null } } : s.accounts })) }}>{t('Remove photo')}</button>}
        </div>
        <div className="kpis">
          <div className="kpi"><div className="v">{bnNum(lang, mine.length)}</div><div className="l">{t('Jobs')}</div></div>
          <div className="kpi"><div className="v">{taka(spent)}</div><div className="l">{t('Spent')}</div></div>
          <div className="kpi"><div className="v">{bnNum(lang, shopsUsed)}</div><div className="l">{t('Shops used')}</div></div>
        </div>

        <div className="card">
          <h4><I n="globe" s={16} /> {t('App language')}</h4>
          <Chips value={lang} onChange={(v) => setLang('customer', v)} options={[['en', 'English'], ['bn', 'বাংলা']]} />
        </div>

        <div className="card">
          <h4><I n="lock" s={16} /> {t('Security')}</h4>
          {msg && <Alert tone={msg[0]}>{msg[1]}</Alert>}
          {!pinOpen && <button className="btn ghost" onClick={() => { setPinOpen(true); setMsg(null) }}>{t('Change PIN')}</button>}
          {pinOpen && (
            <>
              <div className="field"><span>{t('Current PIN')}</span><CodeBoxes value={p0} onChange={setP0} secret autoFocus /></div>
              <div className="field"><span>{t('New PIN')}</span><CodeBoxes value={p1} onChange={setP1} secret /></div>
              <div className="field"><span>{t('Type it again')}</span><CodeBoxes value={p2} onChange={setP2} secret /></div>
              <div className="btns"><button className="btn ghost sm" onClick={() => { setPinOpen(false); setMsg(null) }}>{t('Cancel')}</button><button className="btn sm" disabled={[p0, p1, p2].some((x) => x.join('').length < 4)} onClick={changePin}>{t('Save new PIN')}</button></div>
            </>
          )}
          <dl className="kv" style={{ marginTop: 10 }}><dt>{t('Member since')}</dt><dd>{fmtDate(acct?.created || now() - 6 * DAY)}</dd></dl>
        </div>

        <div className="card flat">
          <div className="row top"><span style={{ color: 'var(--brand)' }}><I n="lock" s={18} /></span><p className="small muted"><b>{t('Privacy')}.</b> {t('Shops only see your first name and the last 3 digits of your number.')} ({user.name} {maskPhone(user.phone)})</p></div>
        </div>
        <button className="btn danger" style={{ marginTop: 6 }} onClick={() => setState({ user: null })}><I n="logout" s={17} /> {t('Sign out')}</button>
      </div>
    </>
  )
}

/* ---------------- scan ---------------- */
function ScanCam({ onDone, onFail }) {
  const vid = useRef()
  const [stream, setStream] = useState(null)
  const [shots, setShots] = useState([])
  const [flash, setFlash] = useState(false)
  const [front, setFront] = useState(false) // only a front / laptop camera was available
  const [cams, setCams] = useState([]) // back cameras, if the phone has several
  const [camIx, setCamIx] = useState(0)
  useEffect(() => {
    let s, dead = false
    ;(async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('no camera')
        const hi = { width: { ideal: 1920 }, height: { ideal: 1080 } }
        const id = cams[camIx]?.deviceId
        let isFront = false
        try {
          // back camera only
          s = await navigator.mediaDevices.getUserMedia({ video: id ? { deviceId: { exact: id }, ...hi } : { facingMode: { exact: 'environment' }, ...hi }, audio: false })
        } catch (e) {
          if (e?.name === 'NotAllowedError' || e?.name === 'SecurityError') throw e
          // no back camera (laptop): use the webcam, mirrored on screen like a mirror
          s = await navigator.mediaDevices.getUserMedia({ video: hi, audio: false })
          isFront = true
        }
        const fm = s.getVideoTracks()[0]?.getSettings?.().facingMode
        if (fm === 'environment') isFront = false; else if (fm === 'user') isFront = true
        if (dead) { s.getTracks().forEach((t) => t.stop()); return }
        setFront(isFront); setStream(s)
        if (!isFront && !cams.length) {
          const all = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'videoinput' && /back|rear|environment/i.test(d.label))
          if (all.length > 1 && !dead) setCams(all)
        }
      } catch { if (!dead) onFail() }
    })()
    return () => { dead = true; s?.getTracks().forEach((t) => t.stop()) }
  }, [onFail, camIx]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (vid.current && stream) { vid.current.srcObject = stream; vid.current.play?.().catch(() => {}) } }, [stream])
  const snap = () => {
    const v = vid.current
    if (!v || !v.videoWidth) return
    const c = document.createElement('canvas')
    c.width = v.videoWidth; c.height = v.videoHeight
    c.getContext('2d').drawImage(v, 0, 0)
    setShots((x) => [...x, c.toDataURL('image/jpeg', 0.92)])
    setFlash(true); setTimeout(() => setFlash(false), 180)
  }
  return (
    <div className="scancam">
      <div className="sc-view">
        <video ref={vid} playsInline muted autoPlay className={front ? 'mirror' : ''} />
        <div className="sc-guide" />
        {front && stream && <div className="sc-note">No back camera found, so your computer's camera is on. Scanning works best with a phone's back camera, or use Upload photos.</div>}
        {cams.length > 1 && <button className="sc-switch" onClick={() => { setStream(null); setCamIx((camIx + 1) % cams.length) }}><I n="camera" s={14} /> Switch lens</button>}
        {flash && <div className="sc-flash" />}
        {!stream && <div className="sc-wait"><span className="spin" /> Opening camera…</div>}
        <div className="sc-tip">Fit the page inside the frame. Some table around it is fine.</div>
      </div>
      <div className="sc-bar">
        <button className="sc-side" onClick={() => onDone([])}>Cancel</button>
        <button className="sc-shutter" aria-label="Take picture" disabled={!stream} onClick={snap}><span /></button>
        <button className="sc-side" disabled={!shots.length} onClick={() => onDone(shots)}>{shots.length ? `Done (${shots.length})` : 'Done'}</button>
      </div>
      {shots.length > 0 && <div className="sc-thumbs">{shots.map((u, i) => <img key={i} src={u} alt={`Page ${i + 1}`} />)}<span className="tiny">{shots.length} page{shots.length > 1 ? 's' : ''} taken. Take another page or tap Done.</span></div>}
    </div>
  )
}

function Scan({ back, go }) {
  const [pages, setPages] = useState([]) // { id, src, out, busy }
  const [mode, setMode] = useState('colour')
  const [steps, setSteps] = useState(null)
  const [sample, setSample] = useState(false) // false | 'exam' | 'slide' | 'whiteboard' | 'blackboard'
  const [kind, setKind] = useState('auto')
  const [view, setView] = useState({})
  const [saving, setSaving] = useState(false)
  const [pv, setPv] = useState(null) // page index in full preview
  const [zoom, setZoom] = useState(false)
  const camIn = useRef(), upIn = useRef()
  const [cam, setCam] = useState(false)
  const [camMsg, setCamMsg] = useState('')
  const openCam = () => { setCamMsg(''); setCam(true) }
  const camFail = useCallback(() => { setCam(false); setCamMsg('Camera not allowed, so we opened your files instead.'); camIn.current?.click() }, [])
  const camDone = (shots) => { setCam(false); if (shots.length) process(shots, false) }
  const process = async (srcs, isSample, k = kind) => {
    if (isSample) setSample(isSample)
    for (const src of srcs) {
      const id = uid()
      setPages((p) => [...p, { id, src, out: null, kind: k }])
      setSteps(['Loading photo'])
      const out = await cleanScan(src, (st) => setSteps((x) => [...(x || []), st]), { mode, kind: k })
      setPages((p) => p.map((x) => (x.id === id ? { ...x, out } : x)))
    }
    setSteps(null)
  }
  const read = (files) => Promise.all([...files].map((f) => new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(f) })))
  const onFiles = async (e) => { const srcs = await read(e.target.files || []); e.target.value = ''; if (srcs.length) process(srcs, false) }
  const fetchSrc = async (u) => { const b = await (await fetch(base + u)).blob(); return new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(b) }) }
  const trySample = async (which = 'exam') => {
    const srcs = await Promise.all((which === 'exam' ? SAMPLE_SCANS : [SAMPLE_BOARDS[which]]).map(fetchSrc))
    process(srcs, which, 'auto')
  }
  const rerun = async (list, m) => {
    setSteps(['Re-cleaning'])
    for (const pg of list) { const out = await cleanScan(pg.src, null, { mode: m, kind: pg.kind || 'auto' }); setPages((p) => p.map((x) => (x.id === pg.id ? { ...x, out } : x))) }
    setSteps(null)
  }
  const redo = (m) => { setMode(m); rerun(pages, m) }
  const setPageKind = (pg, k) => { const np = { ...pg, kind: k, out: null }; setPages((p) => p.map((x) => (x.id === pg.id ? np : x))); rerun([np], mode) }
  const done = pages.filter((p) => p.out)
  const toPdf = async (print) => {
    setSaving(true)
    const blob = makePdf(done.map((p) => p.out))
    const kinds = new Set(done.map((p) => p.out.kind)), day = new Date(now()).toLocaleDateString([], { day: 'numeric', month: 'short' })
    const name = sample === 'exam' ? 'ECO101 exam paper' : sample === 'slide' ? 'ECO101 lecture slide' : sample === 'whiteboard' ? 'Market equilibrium (whiteboard notes)' : sample === 'blackboard' ? 'Opportunity cost (blackboard notes)'
      : kinds.size === 1 && kinds.has('slide') ? `Class slides, ${day}` : !kinds.has('page') ? `Class notes, ${day}` : `Scanned pages, ${day}`
    const a = await analyseFile(new File([blob], 'scan.pdf', { type: 'application/pdf' }))
    const f = await saveAnalysed({ ...a, type: 'PDF', aiName: name, category: sample || !kinds.has('page') ? 'Study' : 'Documents' }, `${done.length} phone photo${done.length > 1 ? 's' : ''}`, 'scan')
    await putBlob(f.id, blob)
    setSaving(false)
    if (print === 'download') { const u = URL.createObjectURL(blob); const l = document.createElement('a'); l.href = u; l.download = name.replace(/[^\w\- ]+/g, '') + '.pdf'; l.click(); setTimeout(() => URL.revokeObjectURL(u), 4000); return }
    if (print) go('configure', { fileId: f.id }); else back()
  }
  return (
    <>
      <AppBar title="Scan to PDF" onBack={back} />
      <div className="body scan2">
        {!pages.length && (
          <>
            <p className="small muted" style={{ marginBottom: 10 }}>Photograph paper pages, class slides, or the whiteboard or blackboard. Crooked, shadowy or shot from your seat is fine. You get a clean, straight PDF to print.</p>
            <div className="kind-pick"><span className="tiny bold">What are you scanning?</span><Chips value={kind} onChange={setKind} options={KINDS} /></div>
            <div className="scan-opts">
              <button onClick={openCam}><span className="so-ic"><I n="camera" s={28} /></span><b>Take a picture</b><span>Opens the camera. Take as many pages as you like</span></button>
              <button onClick={() => upIn.current?.click()}><span className="so-ic"><I n="upload" s={28} /></span><b>Upload photos</b><span>Pick one or more from your gallery</span></button>
            </div>
            <div className="scan-samples">
              <span className="tiny muted">Try a sample photo:</span>
              <div className="row wrap" style={{ gap: 6 }}>
                <button className="chip" onClick={() => trySample('exam')}>2 exam pages</button>
                <button className="chip" onClick={() => trySample('slide')}>Class slide</button>
                <button className="chip" onClick={() => trySample('whiteboard')}>Whiteboard</button>
                <button className="chip" onClick={() => trySample('blackboard')}>Blackboard</button>
              </div>
              <span className="tiny muted">The exam pages are real photos taken by the team (student ID and grade blurred). The slide, whiteboard and blackboard photos are AI-generated samples, labelled on each image.</span>
            </div>
          </>
        )}
        {cam && <ScanCam onDone={camDone} onFail={camFail} />}
        {camMsg && <p className="tiny" style={{ color: 'var(--amber)', margin: '8px 0' }}>{camMsg}</p>}
        {steps && <Analysing steps={steps} />}
        {pages.map((p, i) => (
          <div key={p.id} className="card scan-page">
            <div className="between" style={{ marginBottom: 8 }}><b>Page {i + 1}</b>
              <div className="row" style={{ gap: 6 }}>
                {p.out && <div className="seg3 mini"><button className={view[p.id] !== 'before' ? 'on' : ''} onClick={() => setView((v) => ({ ...v, [p.id]: 'after' }))}>Clean</button><button className={view[p.id] === 'before' ? 'on' : ''} onClick={() => setView((v) => ({ ...v, [p.id]: 'before' }))}>Photo</button></div>}
                <button className="back" title="Remove page" onClick={() => setPages((x) => x.filter((y) => y.id !== p.id))}><I n="x" s={14} /></button>
              </div>
            </div>
            <div className="ba">
              <figure onClick={() => p.out && (setZoom(false), setPv(done.indexOf(p)))} style={{ cursor: p.out ? 'zoom-in' : undefined }}><img src={p.src} alt="Phone photo" /><figcaption>Phone photo</figcaption></figure>
              <figure className="clean" onClick={() => p.out && view[p.id] !== 'before' && (setZoom(false), setPv(done.indexOf(p)))} style={{ cursor: p.out ? 'zoom-in' : undefined }}>{p.out ? <img src={view[p.id] === 'before' ? p.src : p.out.src} alt="Clean page" /> : <div className="pf-busy"><span className="spin" /></div>}<figcaption>{view[p.id] === 'before' ? 'Phone photo' : <>Clean PDF page</>}</figcaption></figure>
            </div>
            {p.out && <div className="between" style={{ marginTop: 8, gap: 8 }}>
              <button className="btn ghost sm" style={{ flex: 1 }} onClick={() => { setZoom(false); setPv(done.indexOf(p)) }}><I n="eye" s={15} /> Full size</button>
              <label className="kind-sel tiny">{p.kind === 'auto' || !p.kind ? 'Found:' : 'Type:'} <select value={p.kind && p.kind !== 'auto' ? p.kind : p.out.kind} onChange={(e) => setPageKind(p, e.target.value)}>{KINDS.filter(([k]) => k !== 'auto').map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
            </div>}
            {p.out && !p.out.found && <p className="tiny" style={{ color: 'var(--amber)', marginTop: 6 }}>Could not find clear page edges, so the whole photo was used. Try a photo with some table showing around the page.</p>}
          </div>
        ))}
        {done.length > 0 && !steps && (
          <>
            <Alert tone="green" icon="spark">{done.length} page{done.length > 1 ? 's' : ''} cleaned: edges found and the angle flattened.{done.some((p) => p.out.kind === 'page') && ' Paper: shadows and folds removed, lines straightened.'}{done.some((p) => p.out.kind === 'slide') && ' Slide: glare and screen lines removed, colours kept.'}{done.some((p) => p.out.kind === 'whiteboard') && ' Whiteboard: reflections removed, writing made bold.'}{done.some((p) => p.out.kind === 'blackboard') && ' Blackboard: turned into dark writing on white to save ink.'}</Alert>
            <div className="card" style={{ padding: '10px 12px' }}>
              <div className="between"><span className="small bold">Look</span><Chips value={mode} onChange={redo} options={[['colour', 'Keep ink colour'], ['bw', 'Black & white']]} /></div>
            </div>
            <div className="btns" style={{ marginBottom: 8 }}>
              <button className="btn ghost sm" onClick={openCam}><I n="camera" s={15} /> Add a page</button>
              <button className="btn ghost sm" onClick={() => upIn.current?.click()}><I n="upload" s={15} /> Upload more</button>
            </div>
            <button className="btn ghost" style={{ marginBottom: 8 }} onClick={() => { setZoom(false); setPv(0) }}><I n="eye" s={16} /> Preview the finished PDF</button>
            <button className="btn" disabled={saving} onClick={() => { setZoom(false); setPv(0) }}><I n="printer" s={16} /> Print this PDF</button>
            <div className="btns" style={{ marginTop: 8 }}>
              <button className="btn ghost sm" disabled={saving} onClick={() => toPdf(false)}>Save to my files</button>
              <button className="btn ghost sm" disabled={saving} onClick={() => toPdf('download')}><I n="download" s={15} /> Download PDF</button>
            </div>
          </>
        )}
        {pv !== null && done[pv] && (
          <div className="pp-view scan-pv" onClick={() => setPv(null)}>
            <div onClick={(e) => e.stopPropagation()} className="pp-view-in">
              <div className="between" style={{ marginBottom: 6 }}><b>PDF page {pv + 1} of {done.length}</b><button className="back" onClick={() => setPv(null)} aria-label="Close"><I n="x" s={16} /></button></div>
              <p className="tiny muted" style={{ margin: '0 0 8px' }}>This is exactly what goes to the printer: A4, straightened, shadows and folds removed. {zoom ? 'Scroll to move around.' : 'Tap the page to zoom in.'}</p>
              <div className={'spv-page' + (zoom ? ' zoom' : '')} onClick={() => setZoom(!zoom)}><img src={done[pv].out.src} alt={`PDF page ${pv + 1}`} /></div>
              <div className="btns" style={{ marginTop: 10 }}>
                <button className="btn ghost sm" disabled={pv <= 0} onClick={() => { setZoom(false); setPv(pv - 1) }}>Previous</button>
                <button className="btn ghost sm" disabled={pv >= done.length - 1} onClick={() => { setZoom(false); setPv(pv + 1) }}>Next</button>
              </div>
              <button className="btn" style={{ marginTop: 8 }} disabled={saving} onClick={() => { setPv(null); toPdf(true) }}><I n="printer" s={16} /> Looks good, print {done.length} page{done.length > 1 ? 's' : ''}</button>
            </div>
          </div>
        )}
        <input ref={camIn} type="file" hidden accept="image/*" capture="environment" onChange={onFiles} />
        <input ref={upIn} type="file" hidden accept="image/*" multiple onChange={onFiles} />
      </div>
    </>
  )
}

/* ---------------- CV maker ---------------- */
function BoothScreen({ back, go }) {
  const onPrint = async (src, name) => {
    const a = await analyseImageSrc(src)
    const f = await saveAnalysed({ ...a, lowRes: false, preview: undefined, type: 'JPG', aiName: `Photobooth: ${name}`, category: 'Photos' }, 'photobooth.jpg', 'booth')
    go('configure', { fileId: f.id })
  }
  return <Booth back={back} onPrint={onPrint} />
}

function CVMaker({ back, go }) {
  const [lang, setLang] = useState('en')
  const [a, setA] = useState({})
  const [cv, setCv] = useState(null)
  const [busy, setBusy] = useState(false)
  const qs = CV_QUESTIONS[lang]
  const make = () => { setBusy(true); setTimeout(() => { setCv(writeCV(a, lang)); setBusy(false) }, 1100) }
  const toPrint = async () => {
    const f = await saveAnalysed({ pages: 1, colorPages: [1], blankPages: [], edgePages: [], thumb: null, type: 'CV', aiName: `CV, ${cv.name}`, category: 'CVs' }, 'cv.pdf', 'cv')
    go('configure', { fileId: f.id })
  }
  return (
    <>
      <AppBar title="CV maker" onBack={back} />
      <div className="body">
        {!cv && !busy && (
          <>
            <div className="between" style={{ marginBottom: 10 }}>
              <Chips value={lang} onChange={(l) => { setLang(l); setA({}) }} options={[['en', 'English'], ['bn', 'বাংলা']]} />
              <button className="btn ghost sm" onClick={() => setA(CV_SAMPLE[lang])}>Fill sample</button>
            </div>
            <p className="small muted" style={{ marginBottom: 12 }}>{lang === 'bn' ? 'সহজ কিছু প্রশ্নের উত্তর দিন, অ্যাপ আপনার জন্য সুন্দর একটি সিভি লিখে দেবে।' : 'Answer a few simple questions and the app lays out a polished, print-ready CV.'}</p>
            <div className={lang === 'bn' ? 'bn' : ''}>
              {qs.map(([k, l]) => (
                <label key={k} className="field"><span>{l}</span>
                  {['experience', 'skills'].includes(k) ? <textarea className="input" value={a[k] || ''} onChange={(e) => setA({ ...a, [k]: e.target.value })} /> : <input className="input" value={a[k] || ''} onChange={(e) => setA({ ...a, [k]: e.target.value })} />}
                </label>
              ))}
            </div>
            <button className="btn" disabled={!a.name || !a.degree} onClick={make}><I n="spark" s={17} /> {lang === 'bn' ? 'সিভি লিখুন' : 'Write my CV'}</button>
          </>
        )}
        {busy && <Analysing steps={['Reading your answers', 'Writing a career objective', 'Formatting for print']} />}
        {cv && (
          <>
            <CVPaper cv={cv} />
            <div className="btns" style={{ marginTop: 12 }}>
              <button className="btn ghost" onClick={() => setCv(null)}>Edit answers</button>
              <button className="btn" onClick={toPrint}><I n="printer" s={17} /> Print at shop</button>
            </div>
            <button className="btn ghost sm" style={{ margin: '10px auto 0' }} onClick={() => window.print()}>Save as PDF</button>
          </>
        )}
      </div>
    </>
  )
}

function CVPaper({ cv }) {
  const h = cv.headings
  return (
    <div className={'cv-paper cv-print' + (cv.lang === 'bn' ? ' bn' : '')}>
      <h1>{cv.name}</h1>
      <div className="c">{cv.contact}</div>
      <h5>{h.obj}</h5><p>{cv.objective}</p>
      <h5>{h.edu}</h5>
      <table><tbody>{cv.edu.map((e, i) => <tr key={i}><td><b>{e[0]}</b><br />{e[1]}</td><td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>{e[2]}<br />{e[3]}</td></tr>)}</tbody></table>
      {cv.exp.length > 0 && <><h5>{h.exp}</h5><ul>{cv.exp.map((x, i) => <li key={i}>{x}</li>)}</ul></>}
      {cv.skills.length > 0 && <><h5>{h.skills}</h5><p>{cv.skills.join(' · ')}</p></>}
      {cv.languages.length > 0 && <><h5>{h.lang}</h5><p>{cv.languages.join(', ')}</p></>}
      <h5>{h.ref}</h5><p>{h.refText}</p>
    </div>
  )
}

// The shop's bKash number from its profile. Customers copy it and pay in their own bKash app.
function BkashCard({ shop }) {
  const [copied, setCopied] = useState(false)
  const no = shop.bkash || shop.phone
  if (!no) return null
  return (
    <div className="card flat">
      <div className="small muted">bKash number (Send Money)</div>
      <div className="between" style={{ gap: 8 }}>
        <div className="bold" style={{ fontSize: 20, color: '#e2136e' }}>{no}</div>
        <button className="btn ghost sm" onClick={() => { navigator.clipboard?.writeText(no.replace(/\D/g, '')).catch(() => {}); setCopied(true); setTimeout(() => setCopied(false), 2000) }}>{copied ? 'Copied' : 'Copy'}</button>
      </div>
      <p className="tiny muted" style={{ marginTop: 4 }}>Pay first: after you approve your job summary, send the amount from your bKash app and type the TrxID. The shop prints once it has checked the payment.</p>
    </div>
  )
}
