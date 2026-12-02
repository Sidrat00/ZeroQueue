import { useEffect, useRef, useState } from 'react'
import { AppBar, I, Chips } from './ui'
import { demoAvatar } from './photo'

/* All frames and templates here are drawn in code for ZeroQueue. No third-party artwork.
   To add your own frame: use "Add your own frame" and pick a PNG with a transparent middle. */

export const TEMPLATES = [
  { id: 'strip4', name: 'Strip', shots: 4 },
  { id: 'strip3', name: '3-shot', shots: 3 },
  { id: 'grid4', name: 'Grid', shots: 4 },
  { id: 'polaroid', name: 'Instant', shots: 1 },
  { id: 'film', name: 'Film', shots: 4 },
]
export const THEMES = [
  { id: 'white', name: 'Paper', bg: '#fbfaf7', ink: '#1a1a1a' },
  { id: 'onyx', name: 'Onyx', bg: '#0A0A0A', ink: '#E5E4E2' },
  { id: 'slate', name: 'Slate', bg: '#536878', ink: '#ffffff' },
  { id: 'chrome', name: 'Chrome', bg: 'chrome', ink: '#0A0A0A' },
  { id: 'confetti', name: 'Confetti', bg: '#fff6ea', ink: '#2a2a2a', deco: 'confetti' },
  { id: 'stars', name: 'Night stars', bg: '#141b2e', ink: '#f6e7b0', deco: 'stars' },
  { id: 'hearts', name: 'Hearts', bg: '#ffe9ee', ink: '#8a1f3a', deco: 'hearts' },
]
const FILTERS = [['none', 'Original'], ['bw', 'B&W'], ['warm', 'Warm'], ['cool', 'Cool'], ['retro', 'Retro']]
const CSS_FILTER = { none: 'none', bw: 'grayscale(1) contrast(1.1)', warm: 'sepia(.25) saturate(1.15) brightness(1.03)', cool: 'saturate(.95) hue-rotate(-8deg) brightness(1.02)', retro: 'sepia(.45) contrast(.95) saturate(.9)' }

const W = 1200, H = 1800 // 4×6 inch at 300 DPI

function rnd(seed) { let s = seed; return () => { s = (s * 16807) % 2147483647; return s / 2147483647 } }

function slots(tpl) {
  const m = 40
  if (tpl === 'strip4' || tpl === 'strip3' || tpl === 'film') {
    // two identical strips side by side, cut down the middle
    const n = tpl === 'strip3' ? 3 : 4, sw = W / 2, top = 70, foot = tpl === 'film' ? 120 : 230
    const ph = (H - top - foot - (n - 1) * 26) / n
    const out = []
    for (const ox of [0, sw]) for (let i = 0; i < n; i++) out.push({ x: ox + m + (tpl === 'film' ? 34 : 0), y: top + i * (ph + 26), w: sw - 2 * m - (tpl === 'film' ? 68 : 0), h: ph, i })
    return out
  }
  if (tpl === 'grid4') {
    const top = 60, foot = 260, g = 24, cw = (W - 2 * m - g) / 2, ch = (H - top - foot - g) / 2
    return [0, 1, 2, 3].map((i) => ({ x: m + (i % 2) * (cw + g), y: top + Math.floor(i / 2) * (ch + g), w: cw, h: ch, i }))
  }
  return [{ x: 90, y: 90, w: W - 180, h: W - 180, i: 0 }] // polaroid
}

function drawCover(ctx, img, s, filter) {
  const r = Math.max(s.w / img.width, s.h / img.height)
  const w = img.width * r, h = img.height * r
  ctx.save(); ctx.beginPath(); ctx.rect(s.x, s.y, s.w, s.h); ctx.clip()
  ctx.filter = CSS_FILTER[filter] || 'none'
  ctx.drawImage(img, s.x + (s.w - w) / 2, s.y + (s.h - h) / 2, w, h)
  ctx.restore()
}

function decorate(ctx, theme, tpl) {
  const r = rnd(7)
  if (theme.deco === 'confetti') {
    const cols = ['#ff6b6b', '#ffc93c', '#4ecdc4', '#536878', '#c77dff']
    for (let i = 0; i < 260; i++) { ctx.fillStyle = cols[i % 5]; ctx.save(); ctx.translate(r() * W, r() * H); ctx.rotate(r() * 6); ctx.fillRect(-7, -3, 14, 6); ctx.restore() }
  }
  if (theme.deco === 'stars') {
    for (let i = 0; i < 180; i++) { ctx.fillStyle = `rgba(246,231,176,${0.4 + r() * 0.6})`; const x = r() * W, y = r() * H, s = 2 + r() * 5; ctx.beginPath(); for (let k = 0; k < 10; k++) { const a = (k * Math.PI) / 5, rr = k % 2 ? s / 2.3 : s; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr) } ctx.fill() }
  }
  if (theme.deco === 'hearts') {
    for (let i = 0; i < 90; i++) { ctx.fillStyle = `rgba(214,70,110,${0.25 + r() * 0.5})`; const x = r() * W, y = r() * H, s = 8 + r() * 14; ctx.beginPath(); ctx.moveTo(x, y + s * 0.3); ctx.bezierCurveTo(x, y, x - s, y, x - s, y + s * 0.4); ctx.bezierCurveTo(x - s, y + s * 0.9, x, y + s * 1.2, x, y + s * 1.5); ctx.bezierCurveTo(x, y + s * 1.2, x + s, y + s * 0.9, x + s, y + s * 0.4); ctx.bezierCurveTo(x + s, y, x, y, x, y + s * 0.3); ctx.fill() }
  }
  if (tpl === 'film') {
    ctx.fillStyle = theme.id === 'white' || theme.id === 'confetti' || theme.id === 'hearts' ? '#d9d6cf' : 'rgba(255,255,255,.85)'
    for (const ox of [0, W / 2]) for (let y = 30; y < H - 20; y += 56) { for (const x of [ox + 22, ox + W / 2 - 46]) { ctx.beginPath(); ctx.roundRect(x, y, 24, 32, 5); ctx.fill() } }
  }
}

export async function renderBooth(canvas, { tpl, theme, photos, filter, caption, showDate, overlay }) {
  const ctx = canvas.getContext('2d'); canvas.width = W; canvas.height = H
  const th = THEMES.find((x) => x.id === theme) || THEMES[0]
  if (th.bg === 'chrome') { const g = ctx.createLinearGradient(0, 0, 0, H); [[0, '#ffffff'], [0.3, '#cfd3d7'], [0.5, '#8d949b'], [0.56, '#6b7279'], [0.75, '#d5d9dc'], [1, '#f3f4f5']].forEach(([o, c]) => g.addColorStop(o, c)); ctx.fillStyle = g } else ctx.fillStyle = th.bg
  ctx.fillRect(0, 0, W, H)
  decorate(ctx, th, tpl)
  const imgs = await Promise.all(photos.map((src) => (src ? new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src }) : null)))
  const shots = (TEMPLATES.find((t) => t.id === tpl) || TEMPLATES[0]).shots
  for (const s of slots(tpl)) {
    const img = imgs[s.i % shots]
    ctx.fillStyle = 'rgba(0,0,0,.12)'; ctx.fillRect(s.x + 4, s.y + 6, s.w, s.h)
    if (img) drawCover(ctx, img, s, filter)
    else { ctx.fillStyle = '#c9ced2'; ctx.fillRect(s.x, s.y, s.w, s.h); ctx.fillStyle = '#7d858c'; ctx.font = '600 34px Inter, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('Photo ' + (s.i % shots + 1), s.x + s.w / 2, s.y + s.h / 2 + 12) }
  }
  // caption + date
  ctx.fillStyle = th.ink; ctx.textAlign = 'center'
  const date = new Date().toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' })
  const capFont = (px) => `600 ${px}px Unbounded, Inter, sans-serif`
  if (tpl === 'strip4' || tpl === 'strip3' || tpl === 'film') {
    for (const cx of [W / 4, (W * 3) / 4]) {
      ctx.font = capFont(tpl === 'film' ? 34 : 44); ctx.fillText(caption || '', cx, H - (tpl === 'film' ? 62 : 140), W / 2 - 80)
      if (showDate) { ctx.font = '500 28px Inter, sans-serif'; ctx.globalAlpha = 0.75; ctx.fillText(date, cx, H - (tpl === 'film' ? 24 : 92)); ctx.globalAlpha = 1 }
    }
    ctx.strokeStyle = 'rgba(128,128,128,.35)'; ctx.setLineDash([10, 12]); ctx.beginPath(); ctx.moveTo(W / 2, 0); ctx.lineTo(W / 2, H); ctx.stroke(); ctx.setLineDash([])
  } else {
    const y = tpl === 'grid4' ? H - 150 : W + 200
    ctx.font = capFont(tpl === 'grid4' ? 64 : 78); ctx.fillText(caption || '', W / 2, y, W - 160)
    if (showDate) { ctx.font = '500 34px Inter, sans-serif'; ctx.globalAlpha = 0.75; ctx.fillText(date, W / 2, y + 66); ctx.globalAlpha = 1 }
  }
  ctx.font = '600 18px Inter, sans-serif'; ctx.globalAlpha = 0.45; ctx.textAlign = 'right'; ctx.fillText('ZeroQueue booth', W - 24, H - 18); ctx.globalAlpha = 1
  if (overlay) await new Promise((res) => { const im = new Image(); im.onload = () => { ctx.drawImage(im, 0, 0, W, H); res() }; im.onerror = res; im.src = overlay })
}

function samplePhotos() {
  return [11, 23, 37, 51].map((s) => demoAvatar('booth' + s, 'SAMPLE'))
}

export function Booth({ back, onPrint }) {
  const [tpl, setTpl] = useState('strip4')
  const [theme, setTheme] = useState('onyx')
  const [filter, setFilter] = useState('none')
  const [caption, setCaption] = useState('Best day ever')
  const [showDate, setShowDate] = useState(true)
  const [photos, setPhotos] = useState([null, null, null, null])
  const [overlay, setOverlay] = useState(null)
  const [cam, setCam] = useState(null)
  const [count, setCount] = useState(0)
  const [busy, setBusy] = useState(false)
  const canvas = useRef(), video = useRef(), pick = useRef(), frameIn = useRef(), slotFor = useRef(null)
  const shots = TEMPLATES.find((t) => t.id === tpl).shots
  useEffect(() => { if (canvas.current) renderBooth(canvas.current, { tpl, theme, photos, filter, caption, showDate, overlay }) }, [tpl, theme, photos, filter, caption, showDate, overlay, cam])
  useEffect(() => { if (video.current && cam) video.current.srcObject = cam }, [cam])
  useEffect(() => () => cam?.getTracks().forEach((t) => t.stop()), [cam])

  const readFiles = (files) => Promise.all([...files].map((f) => new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(f) })))
  const onPick = async (e) => {
    const srcs = await readFiles(e.target.files || []); e.target.value = ''
    if (!srcs.length) return
    setPhotos((p) => {
      const n = [...p]
      if (slotFor.current != null) { n[slotFor.current] = srcs[0]; slotFor.current = null; return n }
      let k = 0; for (let i = 0; i < 4 && k < srcs.length; i++) if (!n[i] || srcs.length >= shots) n[i] = srcs[k++]
      return n
    })
  }
  const startCam = async () => {
    try { setCam(await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false })) }
    catch { pick.current?.click() }
  }
  const snapAll = async () => {
    const out = []
    for (let i = 0; i < shots; i++) {
      for (let c = 3; c > 0; c--) { setCount(c); await new Promise((r) => setTimeout(r, 700)) }
      setCount(0)
      const v = video.current, c = document.createElement('canvas'); c.width = 600; c.height = 600
      const s = Math.min(v.videoWidth, v.videoHeight); const x = c.getContext('2d') // preview is mirrored like a mirror; the saved photo is not, so text reads the right way
      x.drawImage(v, (v.videoWidth - s) / 2, (v.videoHeight - s) / 2, s, s, 0, 0, 600, 600)
      out.push(c.toDataURL('image/jpeg', 0.85))
      setPhotos((p) => { const n = [...p]; n[i] = out[i]; return n })
      await new Promise((r) => setTimeout(r, 350))
    }
    cam.getTracks().forEach((t) => t.stop()); setCam(null)
  }
  const print = async () => { setBusy(true); const c = document.createElement('canvas'); await renderBooth(c, { tpl, theme, photos, filter, caption, showDate, overlay }); await onPrint(c.toDataURL('image/jpeg', 0.9), TEMPLATES.find((t) => t.id === tpl).name); setBusy(false) }
  const filled = photos.slice(0, shots).filter(Boolean).length

  return (
    <>
      <AppBar title="Photobooth" onBack={back} />
      <div className="body booth">
        <div className="booth-stage">
          {cam ? (
            <div className="booth-cam"><video ref={video} autoPlay playsInline muted />{count > 0 && <span className="booth-count">{count}</span>}
              <div className="btns" style={{ position: 'absolute', left: 10, right: 10, bottom: 10 }}><button className="btn ghost sm" style={{ background: '#fff' }} onClick={() => { cam.getTracks().forEach((t) => t.stop()); setCam(null) }}>Cancel</button><button className="btn sm" onClick={snapAll}><I n="camera" s={15} /> Take {shots} photo{shots > 1 ? 's' : ''}</button></div>
            </div>
          ) : <canvas ref={canvas} className="booth-canvas" />}
        </div>
        {!cam && <>
          <div className="booth-slots">
            {photos.slice(0, shots).map((p, i) => (
              <button key={i} className="slot" onClick={() => { slotFor.current = i; pick.current?.click() }}>{p ? <img src={p} alt="" /> : <span>+</span>}</button>
            ))}
          </div>
          <div className="btns" style={{ marginBottom: 6 }}>
            <button className="btn sm" onClick={startCam}><I n="camera" s={15} /> Booth camera</button>
            <button className="btn ghost sm" onClick={() => { slotFor.current = null; pick.current?.click() }}><I n="upload" s={15} /> Add photos</button>
          </div>
          {filled === 0 && <button className="pc-demo" style={{ display: 'block', margin: '0 auto 8px' }} onClick={() => setPhotos(samplePhotos())}>No photos handy? Try sample faces</button>}
        </>}
        <div className="card">
          <div className="section-t" style={{ marginTop: 0 }}>Layout</div>
          <div className="tpl-row">{TEMPLATES.map((t) => <button key={t.id} className={'tpl ' + t.id + (tpl === t.id ? ' on' : '')} onClick={() => setTpl(t.id)}><i />{t.name}</button>)}</div>
          <div className="section-t">Frame</div>
          <div className="theme-row">{THEMES.map((t) => <button key={t.id} className={'sw ' + t.id + (theme === t.id ? ' on' : '')} title={t.name} onClick={() => setTheme(t.id)} style={t.bg !== 'chrome' ? { background: t.bg } : undefined} />)}
            <button className={'sw add' + (overlay ? ' on' : '')} title="Add your own frame" onClick={() => (overlay ? setOverlay(null) : frameIn.current?.click())}>{overlay ? <I n="x" s={14} /> : '+'}</button>
          </div>
          <p className="tiny muted" style={{ margin: '4px 0 0' }}>{overlay ? 'Your own frame is on top. Tap × to remove it.' : '+ adds your own frame: a PNG with a see-through middle.'}</p>
          <div className="section-t">Filter</div>
          <Chips value={filter} onChange={setFilter} options={FILTERS} />
          <div className="section-t">Text</div>
          <input className="input" value={caption} maxLength={28} onChange={(e) => setCaption(e.target.value)} placeholder="Add a caption" />
          <label className="row small" style={{ gap: 8, marginTop: 8 }}><input type="checkbox" checked={showDate} onChange={(e) => setShowDate(e.target.checked)} /> Show today's date</label>
        </div>
        <button className="btn" disabled={!filled || busy} onClick={print}><I n="printer" s={16} /> {busy ? 'Preparing…' : filled < shots ? `Add ${shots - filled} more photo${shots - filled > 1 ? 's' : ''} or print as is` : 'Print on 4×6 photo paper'}</button>
        <p className="tiny muted" style={{ textAlign: 'center', marginTop: 6 }}>Strips print two at a time on one 4×6 sheet. The shop cuts them down the middle.</p>
        <input ref={pick} type="file" accept="image/*" multiple hidden onChange={onPick} />
        <input ref={frameIn} type="file" accept="image/png" hidden onChange={async (e) => { const [src] = await readFiles(e.target.files || []); e.target.value = ''; if (src) setOverlay(src) }} />
      </div>
    </>
  )
}
