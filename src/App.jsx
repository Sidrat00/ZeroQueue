import { useEffect, useState } from 'react'
import Customer from './Customer'
import Shop from './Shop'
import { I, LogoMark } from './ui'
import { useStore, setState, resetDemo, fileGone, DAY } from './store'
import { APP_NAME, TAGLINE } from './config'

function useWide() {
  const [w, setW] = useState(window.innerWidth > 860)
  useEffect(() => { const f = () => setW(window.innerWidth > 860); window.addEventListener('resize', f); return () => window.removeEventListener('resize', f) }, [])
  return w
}

function Guide() {
  const s = useStore()
  const mine = s.jobs.filter((j) => j.mine && !j.id.startsWith('h-'))
  const steps = [
    [!!s.user, <><b>Tap the printer</b>, then sign up with a phone number, SMS code and PIN.</>],
    [s.files.some((f) => f.kind === 'scan') || s.files.some((f) => f.kind === 'upload'), <><b>Scan or upload</b> a file. The app cleans, checks and names it.</>],
    [mine.length > 0, <><b>Pick settings</b>, see the exact price, and send it to the shop.</>],
    [mine.some((j) => ['approved', 'printed', 'paid'].includes(j.status)), <><b>Two-sided confirm.</b> Shop sends a summary, customer taps OK.</>],
    [mine.some((j) => j.paidAt), <><b>Pay first:</b> copy the shop's bKash number from its profile, pay in bKash, type the TrxID. Or pay cash.</>],
    [mine.some((j) => j.status === 'paid'), <><b>Print</b> from the shop's phone over its Wi-Fi, only after payment. The ledger updates itself.</>],
    [mine.some((j) => j.status === 'paid' && fileGone(j)), <><b>Auto-delete.</b> Use “Skip 24 hours” or delete now. Only the receipt stays.</>],
    [s.files.some((f) => f.kind === 'cv' || f.kind === 'booth'), <><b>Have fun:</b> make a photobooth strip or a CV and print it.</>],
  ]
  const [all, setAll] = useState(false)
  const doneN = steps.filter(([d]) => d).length
  const next = steps.findIndex(([d]) => !d)
  return (
    <aside className="guide">
      <h3>Try it</h3>
      <div className="g-prog"><span style={{ width: (doneN / steps.length) * 100 + '%' }} /></div>
      <p className="sub">{doneN} of {steps.length} done. Use the left phone as the customer and the right one as the shop.</p>
      {next >= 0 && !all && <div className="step next"><span className="n">{next + 1}</span><span>{steps[next][1]}</span></div>}
      {all && steps.map(([done, t], i) => <div key={i} className={'step' + (done ? ' done' : '')}><span className="n">{done ? '✓' : i + 1}</span><span>{t}</span></div>)}
      <button className="g-more" onClick={() => setAll(!all)}>{all ? 'Show less' : 'See all steps'}</button>
      {all && <div className="facts">Front-end prototype: no server, data stays in this browser. Page counts, colour detection, blank-page checks and scan cleanup run for real on your device.</div>}
    </aside>
  )
}

// ?app=customer or ?app=shop: just that phone app, full screen, installable to the home screen
const APP_ONLY = new URLSearchParams(location.search).get('app')

export default function App() {
  if (APP_ONLY === 'customer' || APP_ONLY === 'shop') return <AppOnly side={APP_ONLY} />
  return <Demo />
}

function AppOnly({ side }) {
  useEffect(() => { document.body.classList.add('app-only'); document.title = side === 'shop' ? 'ZeroQueue Shop' : 'ZeroQueue' }, [side])
  return <main className="stage solo">{side === 'shop' ? <Shop /> : <Customer />}</main>
}

function Demo() {
  const wide = useWide()
  const [view, setView] = useState(() => (location.hash === '#shop' ? 'shop' : location.hash === '#customer' ? 'customer' : 'both'))
  useEffect(() => { history.replaceState(null, '', view === 'both' ? location.pathname : '#' + view) }, [view])
  const v = !wide && view === 'both' ? 'customer' : view
  const skip = () => setState((s) => ({ clockOffset: (s.clockOffset || 0) + DAY }))
  return (
    <>
      <header className="topbar">
        <div className="logo"><LogoMark size={36} icon={20} />{APP_NAME}</div>
        <span className="tagline">{TAGLINE}</span>
        <span className="spacer" />
        <div className="seg">
          {wide && <button className={v === 'both' ? 'on' : ''} onClick={() => setView('both')}>Both</button>}
          <button className={v === 'customer' ? 'on' : ''} onClick={() => setView('customer')}>Customer</button>
          <button className={v === 'shop' ? 'on' : ''} onClick={() => setView('shop')}>Shop</button>
        </div>
        {wide && <>
          <button className="tool-btn" onClick={skip} title="Move the demo clock forward one day"><I n="fwd" s={14} /> Skip 24 hours</button>
          <button className="tool-btn" onClick={() => confirmReset()} title="Start the demo again"><I n="reset" s={14} /> Reset</button>
        </>}
      </header>
      <main className="stage">
        {wide && <Guide />}
        {(v === 'both' || v === 'customer') && <div className="col"><div className="col-label"><span className="dot" />Customer app</div><Customer /></div>}
        {(v === 'both' || v === 'shop') && <div className="col"><div className="col-label"><span className="dot shop" />Shop app · on the shopkeeper's Android phone</div><Shop /></div>}
      </main>
      {wide && <footer className="foot">{APP_NAME} prototype for AETHERMIND 2026 · Industry and Enterprise Automation · SDG 8.3 · Sample shops and data · <a href="https://github.com/Sidrat00/ZeroQueue" target="_blank" rel="noreferrer">Source on GitHub</a></footer>}
    </>
  )
}

function confirmReset() {
  const b = document.activeElement
  if (b?.dataset.armed) { resetDemo(); delete b.dataset.armed; b.lastChild.textContent = ' Reset'; return }
  if (b) { b.dataset.armed = '1'; b.lastChild.textContent = ' Click again to reset'; setTimeout(() => { delete b.dataset.armed; b.lastChild.textContent = ' Reset' }, 3000) }
}
