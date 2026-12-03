import { guestWifi, WifiQr } from './guestwifi'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useStore, setState, getState, updateJob, now, taka, fmtTime, maskPhone, fileGone, SHOP_ID, endConnections } from './store'
import { Phone, AppBar, I, Pill, Alert, Chips, Thumb, Switch, useJobWatcher, Countdown, MapPicker, mapsEmbed } from './ui'
import { settingsText } from './analyse'
import { Login } from './Customer'
import { PhotoCapture, Avatar, fmtDist, walkMins } from './photo'
import { APP_NAME } from './config'
import { useT, useLang, setLang, bnNum } from './i18n'

const SHOP_STATUS = {
  sent: ['New: check and send summary', 'amber'], summary: ['Waiting for customer OK', 'blue'], undone: ['Sent back to customer', 'red'],
  approved: ['Customer OK: payment first', 'green'], printed: ['Printed: take payment', 'amber'], paid: ['Paid and printed', 'gray'], cancelled: ['Cancelled', 'gray'],
}
const ShopPill = ({ s }) => { const t = useT('shop'); return <span className={'pill ' + SHOP_STATUS[s][1]}>{t(SHOP_STATUS[s][0])}</span> }

export default function Shop() {
  const jobs = useStore((s) => s.jobs)
  const mine = useMemo(() => jobs.filter((j) => j.shopId === SHOP_ID), [jobs])
  const [tab, setTab] = useState('queue')
  const [open, setOpen] = useState(null)
  const describe = useCallback((j, prev) => {
    const who = `${j.customer.name} ${maskPhone(j.customer.phone)}`
    if (j.status === 'sent') return { title: prev?.startsWith('undone') ? 'Job resent' : 'New print job', text: `${who} sent “${j.file.name}” · ${taka(j.price)}`, icon: 'printer' }
    if (j.status === 'approved' && j.paidAt) return { title: 'Paid', text: `${who} has paid ${taka(j.price)}. You can print now.`, icon: 'printer', color: 'var(--green)' }
    if (j.status === 'approved' && j.paymentChoice) return { title: 'Payment', text: j.paymentChoice === 'bkash' ? `${who} sent ${taka(j.price)} by bKash (${j.txn}). Check your bKash app and confirm.` : `${who} will pay ${taka(j.price)} cash at the counter.`, icon: 'cash', color: j.paymentChoice === 'bkash' ? '#e2136e' : undefined }
    if (j.status === 'approved' && j.payReq === 'bkash' && !j.bkashNo) return { title: 'bKash number requested', text: `${who} wants to pay ${taka(j.price)} by bKash. Send your bKash number.`, icon: 'cash', color: '#e2136e' }
    if (j.status === 'approved' && !prev?.startsWith('approved')) return { title: 'Customer approved', text: `${who} said OK. They pay first, then you print.`, icon: 'check', color: 'var(--green)' }
    if (j.status === 'printed' && j.paymentChoice) return { title: 'Payment', text: j.paymentChoice === 'bkash' ? `${who} sent ${taka(j.price)} by bKash (${j.txn}). Check and confirm.` : `${who} will pay ${taka(j.price)} cash.`, icon: 'cash', color: j.paymentChoice === 'bkash' ? '#e2136e' : undefined }
    if (j.status === 'cancelled') return { title: 'Job cancelled', text: `${who} cancelled “${j.file.name}”.`, icon: 'x', color: 'var(--red)' }
    return null
  }, [])
  const [banner, setBanner] = useJobWatcher(mine, describe)
  const conns = useStore((s) => s.connections || [])
  const seenC = useRef(null)
  useEffect(() => {
    const mineC = conns.filter((c) => c.shopId === SHOP_ID)
    if (seenC.current === null) { seenC.current = new Set(mineC.map((c) => c.id)); return }
    for (const c of mineC) {
      if (seenC.current.has(c.id)) continue
      seenC.current.add(c.id)
      if (c.status === 'pending') setBanner({ title: 'Visit request', text: `${c.customer.name} ${maskPhone(c.customer.phone)} is ${fmtDist(c.dist)} away and wants to come over. Are you open?`, icon: 'dir', visit: true })
    }
  }, [conns, setBanner])
  const needs = mine.filter((j) => ['sent', 'approved'].includes(j.status) || (j.status === 'printed' && j.paymentChoice)).length
  const t = useT('shop')
  const shopUser = useStore((s) => s.shopUser)
  const shopSms = useStore((s) => s.shopSms)
  if (!shopUser) return <Phone shop guest banner={shopSms && { title: 'Messages · now', text: `Demo SMS: your ${APP_NAME} shop code is ${shopSms}. Don't share it with anyone.`, icon: 'msg', color: '#34c759' }}><Login side="shop" /></Phone>
  const nav = [['queue', 'queue', 'Queue'], ['ledger', 'ledger', 'Ledger'], ['settings', 'gear', 'Shop'], ['profile', 'user', 'Profile']]
  const openJob = open && mine.find((j) => j.id === open)
  const focus = openJob?.status === 'approved' && !!openJob.paidAt // print view: only this file on screen
  return (
    <Phone shop banner={focus ? null : banner} onBanner={() => { if (banner?.jobId) { setTab('queue'); setOpen(banner.jobId) } else if (banner?.visit) { setTab('queue'); setOpen(null) } setBanner(null) }}>
      {open ? <JobDetail id={open} onBack={() => setOpen(null)} /> : tab === 'queue' ? <Queue onOpen={setOpen} /> : tab === 'ledger' ? <Ledger /> : tab === 'profile' ? <ShopProfile /> : <Settings />}
      {!focus && <div className="nav">
        {nav.map(([k, ic, l]) => (
          <button key={k} className={tab === k && !open ? 'on' : ''} onClick={() => { setTab(k); setOpen(null) }}>
            <I n={ic} s={22} />{t(l)}{k === 'queue' && needs > 0 && <span className="badge-dot">{needs}</span>}
          </button>
        ))}
      </div>}
    </Phone>
  )
}

function ShopHeader({ title }) {
  const shop = useStore((s) => s.shops.find((x) => x.id === SHOP_ID))
  const t = useT('shop')
  const toggle = () => setState((s) => ({ shops: s.shops.map((x) => (x.id === SHOP_ID ? { ...x, open: !x.open } : x)) }))
  return (
    <AppBar>
      <div className="shop-head"><small>{shop.name}</small><h2 style={{ fontSize: 20 }}>{t(title)}</h2></div>
      <div className="duty"><Switch on={shop.open} onClick={toggle} />{shop.open ? t('On duty') : t('Off duty')}</div>
    </AppBar>
  )
}

function Queue({ onOpen }) {
  const t = useT('shop')
  const jobs = useStore((s) => s.jobs)
  const today = jobs.filter((j) => j.shopId === SHOP_ID && !j.archived).sort((a, b) => b.createdAt - a.createdAt)
  const action = today.filter((j) => ['sent', 'approved', 'printed'].includes(j.status))
  const waiting = today.filter((j) => ['summary', 'undone'].includes(j.status))
  const done = today.filter((j) => ['paid', 'cancelled'].includes(j.status))
  const Row = (j) => (
    <button key={j.id} className="list-item" onClick={() => onOpen(j.id)}>
      <Avatar src={['paid', 'cancelled'].includes(j.status) ? null : j.customer.photo} name={j.customer.name} size={44} />
      <div className="grow">
        <div className="between"><span className="bold">{j.customer.name} <span className="muted">{maskPhone(j.customer.phone)}</span></span><span className="tiny muted">{fmtTime(j.createdAt)}</span></div>
        <div className="small ell">{j.file.name} · {j.file.pages}p</div>
        <div className="between" style={{ marginTop: 5 }}><ShopPill s={j.status} /><b>{taka(j.price)}</b></div>
      </div>
    </button>
  )
  return (
    <>
      <ShopHeader title="Today's queue" />
      <div className="body" style={{ paddingTop: 12 }}>
        <Visits />
        {action.length > 0 && <div className="section-t" style={{ marginTop: 0 }}>{t('Needs you')} · {action.length}</div>}
        {action.map(Row)}
        {waiting.length > 0 && <div className="section-t">{t('Waiting for customer')}</div>}
        {waiting.map(Row)}
        {done.length > 0 && <div className="section-t">{t('Done today')}</div>}
        {done.map(Row)}
        {!today.length && <div className="empty">{t('No jobs yet today.')}</div>}
      </div>
    </>
  )
}

function Visits() {
  const t = useT('shop')
  const list = useStore((s) => (s.connections || []).filter((c) => c.shopId === SHOP_ID && ['pending', 'accepted'].includes(c.status)))
  if (!list.length) return null
  const set = (id, patch) => setState((s) => ({ connections: s.connections.map((c) => (c.id === id ? { ...c, ...patch } : c)) }))
  return (
    <>
      <div className="section-t" style={{ marginTop: 0 }}>{t('Customers coming over')} · {list.length}</div>
      {list.map((c) => {
        const p = c.startDist ? Math.min(1, 1 - c.dist / c.startDist) : 0
        const showPhoto = c.status === 'accepted' && c.photo
        return (
          <div key={c.id} className="card visit-req">
            <div className="row">
              <Avatar src={showPhoto ? c.photo : null} name={c.customer.name} size={50} />
              <div className="grow">
                <div className="bold">{c.customer.name} <span className="muted">{maskPhone(c.customer.phone)}</span></div>
                <div className="small">{c.status === 'pending' ? `${fmtDist(c.dist)} ${t('away')} · ${t('asks if you are open')}` : c.dist <= 20 ? t('Arrived at your shop') : `${fmtDist(c.dist)} ${t('away')} · ~${walkMins(c.dist)} min`}</div>
                {c.status === 'accepted' && !c.photo && <div className="tiny muted">{t('No photo added by this customer')}</div>}
              </div>
            </div>
            {c.status === 'accepted' && <div className="dist-bar"><span style={{ width: Math.round(p * 100) + '%' }} /></div>}
            {c.status === 'pending'
              ? <div className="btns" style={{ marginTop: 10 }}><button className="btn ghost sm" onClick={() => set(c.id, { status: 'busy', photo: null, endedAt: now() })}>{t('Busy now')}</button><button className="btn shop sm" onClick={() => set(c.id, { status: 'accepted', acceptedAt: now() })}><I n="check" s={15} /> {t('Yes, come over')}</button></div>
              : <button className="btn ghost sm" style={{ marginTop: 10 }} onClick={() => endConnections((x) => x.id === c.id, 'shop')}>{t('End visit')}</button>}
          </div>
        )
      })}
    </>
  )
}

const REASONS = ['File is blurry, please send a clearer one', 'Page count does not match, please check the file', 'Certificate paper is out of stock today', 'Colour ink is low, can you print in B/W?']

function JobDetail({ id, onBack }) {
  const job = useStore((s) => s.jobs.find((j) => j.id === id))
  const shop = useStore((s) => s.shops.find((x) => x.id === SHOP_ID))
  const [undo, setUndo] = useState(false)
  const [reason, setReason] = useState(REASONS[0])
  const [printing, setPrinting] = useState(false)
  const [picked, setMethod] = useState(null)
  const t = useT('shop')
  const conn = useStore((s) => (s.connections || []).find((c) => c.shopId === SHOP_ID && c.customer.phone === job?.customer.phone && c.status === 'accepted'))
  if (!job) return null
  const custPhoto = ['paid', 'cancelled'].includes(job.status) ? null : (job.customer.photo || conn?.photo || null)
  const method = picked || job.paymentChoice || null
  const gone = fileGone(job)
  const print = () => {
    setPrinting(true)
    setTimeout(() => {
      const t = now()
      // paid first, so printing finishes the job
      updateJob(job.id, { status: 'paid', printedAt: t, fileExpiresAt: t + 24 * 3600e3, customer: { ...job.customer, photo: null } }, `Printed on ${shop.printer.split(' via')[0]}`)
      endConnections((c) => c.shopId === SHOP_ID && c.customer.phone === job.customer.phone, 'paid')
      setPrinting(false)
    }, 2600)
  }
  if (job.status === 'approved' && job.paidAt) return <PrintView job={job} shop={shop} printing={printing} onPrint={print} onBack={onBack} />
  return (
    <>
      <AppBar onBack={onBack}>
        <div className="shop-head"><small>Job #{job.code}</small><h2 style={{ fontSize: 19 }}>{job.customer.name} {maskPhone(job.customer.phone)}</h2></div>
      </AppBar>
      <div className="body" style={{ paddingTop: 12 }}>
        <div className="between" style={{ marginBottom: 10 }}><ShopPill s={job.status} />{custPhoto && <span className="row tiny muted" style={{ gap: 6 }}><Avatar src={custPhoto} name={job.customer.name} size={34} />{t('Connected customer')}</span>}</div>
        <div className="card">
          <div className="row top">
            <Thumb src={job.file.thumb} gone={gone} />
            <div className="grow">
              <div className="bold">{job.file.name}</div>
              <div className="small muted">{job.file.type} · {job.file.pages} pages · {job.file.colorPages} colour</div>
              <div className="small" style={{ marginTop: 4 }}>{settingsText(job.settings)}</div>
            </div>
          </div>
          {job.quote && <>
            <div className="dashed" />
            {job.quote.lines.map((l, i) => <div className="qline" key={i}><span>{l.qty} × {l.label} @ {taka(l.rate)}</span><span>{taka(l.amount)}</span></div>)}
            <div className="qline total"><span>Total · {job.quote.sheets} sheets</span><span>{taka(job.price)}</span></div>
          </>}
        </div>
        {job.file.warnings?.length > 0 && !['paid', 'cancelled'].includes(job.status) && <Alert tone="amber" icon="spark">Check: {job.file.warnings.join(' ')}</Alert>}

        {job.status === 'sent' && !undo && (
          <>
            <button className="btn shop" onClick={() => updateJob(job.id, { status: 'summary' }, 'Shop sent the summary')}><I n="send" s={17} /> {t('Send summary to customer')}</button>
            <button className="btn ghost" style={{ marginTop: 8 }} onClick={() => setUndo(true)}><I n="undo" s={17} /> {t("Undo, something's wrong")}</button>
          </>
        )}
        {undo && (
          <div className="card">
            <h4>Why are you sending it back?</h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 10 }}>
              {REASONS.map((r) => <button key={r} className={'chip' + (reason === r ? ' on' : '')} style={{ textAlign: 'left' }} onClick={() => setReason(r)}>{r}</button>)}
            </div>
            <div className="btns"><button className="btn ghost sm" onClick={() => setUndo(false)}>Back</button><button className="btn danger sm" onClick={() => { updateJob(job.id, { status: 'undone', undoReason: reason }, `Shop sent it back: ${reason}`); setUndo(false) }}>Send back</button></div>
          </div>
        )}
        {job.status === 'summary' && <Alert tone="blue" icon="clock">Summary sent. Waiting for the customer to tap OK. Nothing prints before that.</Alert>}
        {job.status === 'undone' && <Alert tone="red" icon="undo">Sent back: {job.undoReason}</Alert>}
        {job.status === 'approved' && !job.paidAt && <PayFirst job={job} shop={shop} />}
        {printing && (
          <div className="printer">
            <div className="pr-body"><div className="pr-light" /></div>
            <div className="pr-slot"><div className="paper" /></div>
            <div className="bold">Printing {job.quote?.sheets ?? ''} sheets…</div>
            <div className="small muted">{shop.printer}</div>
          </div>
        )}
        {job.status === 'printed' && (
          <div className="card">
            <h4>Take payment · {taka(job.price)}</h4>
            {job.paymentChoice === 'bkash' && <Alert tone="blue" icon="info">Customer says they paid by bKash. TrxID <b>{job.txn}</b>. Check it in your bKash app, then confirm.</Alert>}
            {job.paymentChoice === 'cash' && <Alert tone="blue" icon="info">Customer will pay cash at the counter.</Alert>}
            {!job.paymentChoice && <p className="small muted" style={{ marginBottom: 8 }}>The customer hasn't picked a payment method yet. You can still take cash.</p>}
            <Chips value={method} onChange={setMethod} options={[['cash', 'Cash'], ['bkash', 'bKash']]} />
            <button className="btn shop" style={{ marginTop: 10 }} disabled={!method} onClick={() => { updateJob(job.id, { status: 'paid', paidAt: now(), payment: method, customer: { ...job.customer, photo: null } }, `Payment confirmed (${method === 'bkash' ? 'bKash' : 'cash'}) and saved to ledger`); endConnections((c) => c.shopId === SHOP_ID && c.customer.phone === job.customer.phone, 'paid') }}>{t('Confirm payment')}</button>
          </div>
        )}
        {job.status === 'paid' && (
          <div className="card flat">
            <div className="row"><span style={{ color: gone ? 'var(--green)' : 'var(--amber)' }}><I n={gone ? 'check' : 'clock'} s={18} /></span>
              <div className="small">{gone ? <><b>File deleted.</b> Only the receipt is kept: file name, pages, type, time, date and customer.</> : <>Paid by {job.payment === 'bkash' ? 'bKash' : 'cash'} and saved to the ledger. The file auto-deletes in <b><Countdown to={job.fileExpiresAt} /></b>.</>}</div>
            </div>
          </div>
        )}
        <div className="section-t">{t('Timeline')}</div>
        <div className="timeline">{job.log.map((l, i) => <div className="tl" key={i}><b>{fmtTime(l.t)}</b> · {l.label}</div>)}</div>
      </div>
    </>
  )
}

function Ledger() {
  const t = useT('shop')
  const jobs = useStore((s) => s.jobs)
  const days = useStore((s) => s.closedDays)
  const paid = jobs.filter((j) => j.shopId === SHOP_ID && j.status === 'paid' && !j.archived).sort((a, b) => b.paidAt - a.paidAt)
  const cash = paid.filter((j) => j.payment === 'cash').reduce((t, j) => t + j.price, 0)
  const bkash = paid.filter((j) => j.payment === 'bkash').reduce((t, j) => t + j.price, 0)
  const close = () => {
    const s = getState()
    setState({
      closedDays: [{ date: new Date(now()).toDateString(), jobs: paid.length, cash, bkash }, ...s.closedDays],
      jobs: s.jobs.map((j) => (j.shopId === SHOP_ID && j.status === 'paid' && !j.archived ? { ...j, archived: true } : j)),
    })
  }
  return (
    <>
      <ShopHeader title="Today's ledger" />
      <div className="body" style={{ paddingTop: 12 }}>
        <div className="card" style={{ background: 'var(--shop)', color: 'var(--peach)' }}>
          <div className="small" style={{ opacity: 0.75 }}>{new Date(now()).toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' })}</div>
          <div className="price-big">{taka(cash + bkash)}</div>
          <div className="small" style={{ opacity: 0.75 }}>{t('earned today, recorded automatically')}</div>
        </div>
        <div className="kpis">
          <div className="kpi"><div className="v">{paid.length}</div><div className="l">{t('Jobs')}</div></div>
          <div className="kpi"><div className="v">{taka(cash)}</div><div className="l">{t('Cash')}</div></div>
          <div className="kpi"><div className="v" style={{ color: '#e2136e' }}>{taka(bkash)}</div><div className="l">bKash</div></div>
        </div>
        {paid.map((j) => (
          <div key={j.id} className="list-item">
            <div className="grow">
              <div className="between"><span className="bold small">{j.customer.name} {maskPhone(j.customer.phone)}</span><b>{taka(j.price)}</b></div>
              <div className="tiny muted ell">{fmtTime(j.paidAt)} · {j.file.name} · {j.file.pages}p × {j.settings.copies} · {j.payment === 'bkash' ? `bKash ${j.txn || ''}` : 'Cash'}</div>
            </div>
          </div>
        ))}
        {!paid.length && <div className="empty">{t('No payments yet today.')}</div>}
        <button className="btn ghost" style={{ margin: '6px 0 4px' }} disabled={!paid.length} onClick={close}>{t('End the day and save')}</button>
        <div className="section-t">{t('Past days')}</div>
        {days.map((d, i) => (
          <div key={i} className="list-item">
            <div className="grow"><div className="bold small">{new Date(d.date).toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' })}</div><div className="tiny muted">{d.jobs} jobs · cash {taka(d.cash)} · bKash {taka(d.bkash)}</div></div>
            <b>{taka(d.cash + d.bkash)}</b>
          </div>
        ))}
      </div>
    </>
  )
}

function Settings() {
  const t = useT('shop')
  const shop = useStore((s) => s.shops.find((x) => x.id === SHOP_ID))
  const upd = (patch) => setState((s) => ({ shops: s.shops.map((x) => (x.id === SHOP_ID ? { ...x, ...patch } : x)) }))
  const rate = (k, v) => upd({ rates: { ...shop.rates, [k]: Math.max(0, +v || 0) } })
  const R = [['bw', 'B/W page'], ['color', 'Colour page'], ['bwDouble', 'B/W double-sided, per side'], ['colorDouble', 'Colour double-sided, per side'], ['certificate', 'Certificate paper'], ['photo', 'Photo paper'], ['passport', 'Passport photo set (4)'], ['stamp', 'Stamp photo set (8)'], ['legalExtra', 'Legal paper extra']]
  return (
    <>
      <ShopHeader title="Shop setup" />
      <div className="body" style={{ paddingTop: 12 }}>
        <WifiPrinter shop={shop} upd={upd} />
        <GuestWifi shop={shop} upd={upd} />
        <div className="card">
          <h4>{t('Price list')}</h4>
          <p className="tiny muted" style={{ marginBottom: 8 }}>Set once. Every quote uses these rates. Try changing one and get a new quote on the customer phone.</p>
          {R.map(([k, l]) => (
            <div key={k} className="between" style={{ padding: '5px 0' }}>
              <span className="small">{l}</span>
              <div className="row" style={{ gap: 4 }}><span className="muted">৳</span><input className="input" type="number" step="0.5" style={{ width: 76, padding: '7px 9px', fontSize: 14 }} value={shop.rates[k]} onChange={(e) => rate(k, e.target.value)} /></div>
            </div>
          ))}
        </div>
        <div className="card">
          <h4>{t('Shop details')}</h4>
          <dl className="kv"><dt>Address</dt><dd>{shop.address}</dd><dt>Phone</dt><dd>{shop.phone}</dd><dt>bKash</dt><dd>{shop.bkash}</dd><dt>Rating</dt><dd>★ {shop.rating} ({shop.ratings})</dd></dl>
        </div>
        <div className="card flat">
          <div className="row top"><span style={{ color: 'var(--shop)' }}><I n="lock" s={18} /></span><p className="small muted">Customer files delete automatically 24 hours after printing, or sooner if the customer deletes them. You only keep receipts. Customers appear with a hidden number, like “Nafisa ••• 217”.</p></div>
        </div>
      </div>
    </>
  )
}

// Customer pays before anything prints. bKash: customer asks, shop sends its number,
// customer pays in the bKash app and enters the TrxID, shop checks and confirms.
function PayFirst({ job, shop }) {
  const [no, setNo] = useState(shop.bkash || shop.phone || '')
  const confirm = (method) => updateJob(job.id, { paidAt: now(), payment: method }, `Payment received (${method === 'bkash' ? 'bKash ' + (job.txn || '') : 'cash'}). Ready to print`)
  return (
    <div className="card">
      <h4>Payment first · {taka(job.price)}</h4>
      <Alert tone="green" icon="check">Customer approved the summary. Print only after the payment is in.</Alert>
      {job.payReq === 'bkash' && !job.bkashNo && (
        <>
          <p className="small" style={{ margin: '4px 0 8px' }}>The customer asked for your bKash number.</p>
          <label className="field"><span>Your bKash number</span><input className="input" inputMode="tel" value={no} onChange={(e) => setNo(e.target.value)} /></label>
          <button className="btn bkash" disabled={no.replace(/\D/g, '').length < 11} onClick={() => updateJob(job.id, { bkashNo: no.trim() }, 'Shop sent its bKash number')}><I n="send" s={16} /> Send my bKash number</button>
        </>
      )}
      {job.bkashNo && !job.paymentChoice && <Alert tone="blue" icon="clock">bKash number {job.bkashNo} sent. Waiting for the customer to pay {taka(job.price)}.</Alert>}
      {job.paymentChoice === 'bkash' && (
        <>
          <Alert tone="blue" icon="info">Customer says they sent {taka(job.price)} to {job.bkashNo}. TrxID <b>{job.txn}</b>. Check it in your bKash app.</Alert>
          <div className="btns">
            <button className="btn ghost sm" onClick={() => updateJob(job.id, { paymentChoice: null, txn: null }, 'Shop could not find the bKash payment')}>Not received</button>
            <button className="btn shop sm" onClick={() => confirm('bkash')}><I n="check" s={15} /> Received</button>
          </div>
        </>
      )}
      {job.paymentChoice === 'cash' && (
        <>
          <Alert tone="blue" icon="info">Customer will pay {taka(job.price)} cash at the counter.</Alert>
          <button className="btn shop" onClick={() => confirm('cash')}><I n="check" s={16} /> Cash received</button>
        </>
      )}
      {!job.payReq && !job.paymentChoice && (
        <>
          <p className="small muted" style={{ margin: '4px 0 8px' }}>Waiting for the customer to choose bKash or cash.</p>
          <button className="btn ghost sm" onClick={() => confirm('cash')}>Customer paid cash at the counter</button>
        </>
      )}
    </div>
  )
}

function PrintView({ job, shop, printing, onPrint, onBack }) {
  const t = useT('shop')
  const gone = fileGone(job)
  return (
    <>
      <AppBar onBack={printing ? undefined : onBack}>
        <div className="shop-head"><small>Job #{job.code} · {job.customer.name} {maskPhone(job.customer.phone)}</small><h2 style={{ fontSize: 20 }}>{t('Print view')}</h2></div>
      </AppBar>
      <div className="body print-focus" style={{ paddingTop: 12 }}>
        <div className="pf-note"><I n="lock" s={15} /> {t('Only this file is open. Other customers’ files stay hidden until you finish.')}</div>
        <div className="pf-sheet">
          <Thumb src={job.file.thumb} gone={gone} lg />
          <div className="pf-name">{job.file.name}</div>
          <div className="small muted">{job.file.type} · {job.file.pages} {t('pages')} · {settingsText(job.settings)}</div>
          {job.quote && <div className="pf-stats"><span><b>{job.quote.sheets}</b> {t('sheets')}</span><span><b>{job.settings.copies}</b> {t('copies')}</span><span><b>{taka(job.price)}</b></span></div>}
        </div>
        {printing ? (
          <div className="printer">
            <div className="pr-body"><div className="pr-light" /></div>
            <div className="pr-slot"><div className="paper" /></div>
            <div className="bold">{t('Printing')} {job.quote?.sheets ?? ''} {t('sheets')}…</div>
            <div className="small muted">{shop.printer}</div>
          </div>
        ) : (
          <>
            <Alert tone="green" icon="check">Paid by {job.payment === 'bkash' ? `bKash (${job.txn})` : 'cash'}. Both sides have confirmed.</Alert>
            <button className="btn shop" onClick={onPrint}><I n="printer" s={17} /> {t('Approve and print')}</button>
            <button className="btn ghost" style={{ marginTop: 8 }} onClick={onBack}>{t('Exit print view')}</button>
          </>
        )}
      </div>
    </>
  )
}

function ShopProfile() {
  const t = useT('shop')
  const lang = useLang('shop')
  const shop = useStore((s) => s.shops.find((x) => x.id === SHOP_ID))
  const jobs = useStore((s) => s.jobs)
  const days = useStore((s) => s.closedDays)
  const upd = (patch) => setState((s) => ({ shops: s.shops.map((x) => (x.id === SHOP_ID ? { ...x, ...patch } : x)) }))
  const [moving, setMoving] = useState(false)
  const [loc, setLoc] = useState({ address: shop.address, lat: shop.geo?.lat ?? null, lng: shop.geo?.lng ?? null })
  const saveLoc = () => { upd({ address: loc.address, geo: loc.lat != null ? { lat: loc.lat, lng: loc.lng } : null, located: true }); setMoving(false) }
  const owner = shop.owner ?? 'Abdur Rahman (sample)'
  const hours = shop.hours ?? '9:00 AM – 10:00 PM'
  const paidToday = jobs.filter((j) => j.shopId === SHOP_ID && j.status === 'paid' && !j.archived)
  const weekJobs = paidToday.length + days.slice(0, 6).reduce((n, d) => n + d.jobs, 0)
  const weekEarned = paidToday.reduce((n, j) => n + j.price, 0) + days.slice(0, 6).reduce((n, d) => n + d.cash + d.bkash, 0)
  return (
    <>
      <ShopHeader title="Shop profile" />
      <div className="body" style={{ paddingTop: 12 }}>
        <div className="profile-hero shop">
          {shop.photo ? <img className="profile-av" src={shop.photo} alt="" /> : <div className="profile-av">{shop.name.split(' ').map((w) => w[0]).filter((c) => /[A-Z]/.test(c)).slice(0, 2).join('')}</div>}
          <div className="grow"><div className="profile-name">{shop.name}</div><div className="small" style={{ opacity: 0.8 }}>{shop.area} · ★ {shop.rating} ({shop.ratings})</div></div>
        </div>
        <div className="kpis" style={{ gridTemplateColumns: '1fr 1fr' }}>
          <div className="kpi"><div className="v">{bnNum(lang, weekJobs)}</div><div className="l">{t('Jobs done')} · {t('This week')}</div></div>
          <div className="kpi"><div className="v">{taka(weekEarned)}</div><div className="l">{t('Earned')} · {t('This week')}</div></div>
        </div>
        <div className="card">
          <h4><I n="globe" s={16} /> {t('App language')}</h4>
          <Chips value={lang} onChange={(v) => setLang('shop', v)} options={[['en', 'English'], ['bn', 'বাংলা']]} />
        </div>
        <div className="card">
          <h4><I n="user" s={16} /> {t('Your selfie')}</h4>
          <p className="tiny muted" style={{ marginBottom: 8 }}>{t('Required. Customers see this photo so they know they are at the right shop.')}</p>
          <PhotoCapture value={shop.photo} seed={shop.phone} required t={t} onChange={(ph) => upd({ photo: ph, photoAt: now() })} />
        </div>
        <div className="card">
          <h4><I n="user" s={16} /> {t('Owner')}</h4>
          <label className="field"><span>{t('Name')}</span><input className="input" value={owner} onChange={(e) => upd({ owner: e.target.value })} /></label>
          <label className="field"><span>{t('Opening hours')}</span><input className="input" value={hours} onChange={(e) => upd({ hours: e.target.value })} /></label>
          <dl className="kv"><dt>{t('Phone number')}</dt><dd>{shop.phone}</dd><dt>bKash</dt><dd>{shop.bkash}</dd><dt>{t('Address')}</dt><dd>{shop.address}</dd><dt>{t('Printer')}</dt><dd>{shop.printer}</dd></dl>
        </div>
        <div className="card">
          <h4><I n="pin" s={16} /> {t('Shop location')}</h4>
          {!moving && <>
            <p className="small" style={{ marginBottom: 8 }}>{shop.address}</p>
            {shop.located ? <div className="mapframe sm"><iframe title="Shop location" src={mapsEmbed({ address: shop.address, ...(shop.geo || {}) })} loading="lazy" /></div> : <p className="tiny muted">Sample shop: no map pin set yet.</p>}
            <p className="tiny muted" style={{ margin: '8px 0' }}>{t('Saved. Customers get directions here until you change it.')}</p>
            <button className="btn ghost sm" onClick={() => setMoving(true)}><I n="edit" s={15} /> {t('Moved shop? Change address')}</button>
          </>}
          {moving && <>
            <MapPicker value={loc} onChange={setLoc} t={t} />
            <div className="btns" style={{ marginTop: 10 }}><button className="btn ghost sm" onClick={() => setMoving(false)}>{t('Cancel')}</button><button className="btn sm" disabled={!loc.address && loc.lat == null} onClick={saveLoc}>{t('Save new location')}</button></div>
          </>}
        </div>
        <button className="btn danger" style={{ marginTop: 6 }} onClick={() => setState({ shopUser: null })}><I n="logout" s={17} /> {t('Sign out')}</button>
      </div>
    </>
  )
}

const FOUND = [
  { name: 'HP LaserJet P1102w', ip: '192.168.0.23', colour: false },
  { name: 'Canon PIXMA G3010', ip: '192.168.0.41', colour: true },
  { name: 'Epson L3250', ip: '192.168.0.57', colour: true },
]
function GuestWifi({ shop, upd }) {
  const t = useT('shop')
  const w = guestWifi(shop)
  const [show, setShow] = useState(false)
  const set = (patch) => upd({ guestWifi: { ...w, demo: false, ...patch } })
  return (
    <div className="card wifi-card">
      <div className="between"><h4 style={{ margin: 0 }}><I n="wifi" s={16} /> {t('Wi-Fi for customers')}</h4>
        <button className={'switch' + (w.on ? ' on' : '')} aria-label="Customer Wi-Fi on or off" onClick={() => set({ on: !w.on })} /></div>
      <p className="tiny muted" style={{ margin: '6px 0 10px' }}>{t('Customers with no mobile data can join your Wi-Fi in the shop and send files from their phone. Use a guest network on your router if it has one, so they never reach your printer settings.')}</p>
      {w.on && <>
        <label className="field"><span>{t('Wi-Fi name')}</span><input className="input" value={w.ssid} onChange={(e) => set({ ssid: e.target.value })} /></label>
        <label className="field"><span>{t('Password')}</span><input className="input" value={w.pass} onChange={(e) => set({ pass: e.target.value })} /></label>
        <button className="btn ghost sm" onClick={() => setShow(true)}><I n="eye" s={15} /> {t('Show QR code for the counter')}</button>
      </>}
      {show && (
        <div className="pp-view" onClick={() => setShow(false)}>
          <div className="pp-view-in wifi-show" onClick={(e) => e.stopPropagation()}>
            <div className="between"><b>{t('No mobile data?')}</b><button className="back" onClick={() => setShow(false)} aria-label="Close"><I n="x" s={16} /></button></div>
            <p className="small" style={{ margin: '4px 0 10px' }}>{t('Scan with your camera to join our Wi-Fi, then send your file in ZeroQueue.')}</p>
            <WifiQr wifi={w} size={220} />
            <dl className="kv" style={{ marginTop: 10 }}><dt>{t('Wi-Fi name')}</dt><dd><b>{w.ssid}</b></dd><dt>{t('Password')}</dt><dd><b>{w.pass}</b></dd></dl>
            <p className="tiny muted">{t('Turn this screen to the customer, or print it and keep it on the counter.')}</p>
          </div>
        </div>
      )}
    </div>
  )
}

function WifiPrinter({ shop, upd }) {
  const t = useT('shop')
  const [scan, setScan] = useState('idle') // idle | scanning | found
  const [test, setTest] = useState('')
  const find = () => { setScan('scanning'); setTest(''); setTimeout(() => setScan('found'), 1800) }
  const pick = (p) => { upd({ printer: `${p.name} (Wi-Fi)`, printerIp: p.ip, printerColour: p.colour }); setScan('idle'); setTest('') }
  const testPage = () => { setTest('printing'); setTimeout(() => setTest('done'), 1600) }
  return (
    <div className="card wifi-card">
      <h4><I n="wifi" s={16} /> {t('Wi-Fi printer')}</h4>
      <div className="wp-now">
        <span className="wp-ic"><I n="printer" s={22} /></span>
        <div className="grow"><div className="bold small">{shop.printer}</div><div className="tiny muted">{shop.printerIp || '192.168.0.23'} · {t('on your shop Wi-Fi')}</div></div>
        <Pill tone="green">{t('Connected')}</Pill>
      </div>
      <p className="tiny muted" style={{ margin: '8px 0 10px' }}>{t('This phone runs your shop. It is on your shop\'s Wi-Fi router and sends each job straight to the Wi-Fi printer. No PC or cable needed. (No phone? The same shop app also works in a PC browser.)')}</p>
      {scan === 'idle' && <div className="btns"><button className="btn ghost sm" onClick={find}><I n="search" s={15} /> {t('Find printers')}</button><button className="btn ghost sm" disabled={test === 'printing'} onClick={testPage}><I n="printer" s={15} /> {test === 'printing' ? t('Printing…') : t('Test page')}</button></div>}
      {test === 'done' && <Alert tone="green">{t('Test page sent. If it came out, you are ready.')}</Alert>}
      {scan === 'scanning' && <div className="pf-busy"><span className="spin" /> {t('Looking for printers on this Wi-Fi…')}</div>}
      {scan === 'found' && (
        <>
          <div className="section-t" style={{ marginTop: 4 }}>{t('Found on your Wi-Fi')}</div>
          {FOUND.map((p) => (
            <button key={p.ip} className="list-item" onClick={() => pick(p)}>
              <span className="wp-ic sm"><I n="printer" s={18} /></span>
              <div className="grow"><div className="bold small">{p.name}</div><div className="tiny muted">{p.ip} · {p.colour ? t('colour') : 'B/W'}</div></div>
              {shop.printerIp === p.ip ? <Pill tone="green">{t('In use')}</Pill> : <span className="tiny bold">{t('Use')}</span>}
            </button>
          ))}
          <p className="tiny muted" style={{ marginTop: 4 }}>{t('Demo: these printers are examples. The real app finds printers with the standard network printing protocol (IPP / Mopria).')}</p>
        </>
      )}
    </div>
  )
}
