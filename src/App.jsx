import { useEffect, useState } from 'react'
import Customer from './Customer'
import Shop from './Shop'
import { I } from './ui'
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
    [!!s.user, <><b>Sign in</b> with a phone number and SMS code.</>],
    [s.files.some((f) => f.kind === 'scan') || s.files.some((f) => f.kind === 'upload'), <><b>Scan or upload</b> a file. AI cleans, checks and names it.</>],
    [mine.length > 0, <><b>Pick settings</b>, see the exact price, and send it to the shop.</>],
    [mine.some((j) => ['approved', 'printed', 'paid'].includes(j.status)), <><b>Two-sided confirm.</b> Shop sends a summary, customer taps OK.</>],
    [mine.some((j) => ['printed', 'paid'].includes(j.status)), <><b>Print</b> from the shop's phone. No PC.</>],
    [mine.some((j) => j.status === 'paid'), <><b>Pay</b> by cash or bKash. The ledger updates itself.</>],
    [mine.some((j) => j.status === 'paid' && fileGone(j)), <><b>Auto-delete.</b> Use “Skip 24 hours” or delete now. Only the receipt stays.</>],
    [s.files.some((f) => f.kind === 'cv'), <><b>Make a CV</b> in English or বাংলা and print it.</>],
  ]
  return (
    <aside className="guide">
      <h3>Try the full loop</h3>
      <p className="sub">Both phones share the same live data. Act on the customer phone, then answer on the shop phone. Notifications appear on each.</p>
      {steps.map(([done, t], i) => <div key={i} className={'step' + (done ? ' done' : '')}><span className="n">{done ? '✓' : i + 1}</span><span>{t}</span></div>)}
      <div className="facts">Prototype with a mock backend: data stays in this browser. Page counts, colour detection, blank-page checks and scan cleanup run for real on your device. Open the app in two tabs and they stay in sync.</div>
    </aside>
  )
}

export default function App() {
  const wide = useWide()
  const [view, setView] = useState(() => (location.hash === '#shop' ? 'shop' : location.hash === '#customer' ? 'customer' : 'both'))
  useEffect(() => { history.replaceState(null, '', view === 'both' ? location.pathname : '#' + view) }, [view])
  const v = !wide && view === 'both' ? 'customer' : view
  const skip = () => setState((s) => ({ clockOffset: (s.clockOffset || 0) + DAY }))
  return (
    <>
      <header className="topbar">
        <div className="logo"><div className="logo-mark"><I n="printer" s={19} /></div>{APP_NAME}</div>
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
