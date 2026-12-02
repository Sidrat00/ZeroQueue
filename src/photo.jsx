import { useEffect, useRef, useState } from 'react'
import { I } from './ui'

/* Illustrated stand-in face for sample shops and the "demo photo" button. Not a real person. */
export function demoAvatar(seed = 'x', label = 'SAMPLE') {
  let h = 0; for (const c of String(seed)) h = (h * 31 + c.charCodeAt(0)) >>> 0
  const skins = ['#f1c7a5', '#d9a07a', '#b97a55', '#8d5a3b']
  const hairs = ['#1d1d1f', '#3b2a20', '#5a4030', '#2a2a2a']
  const bgs = ['#536878', '#41525e', '#6b7f8d', '#2f3b44']
  const skin = skins[h % 4], hair = hairs[(h >> 2) % 4], bg = bgs[(h >> 4) % 4], shirt = ['#E5E4E2', '#0A0A0A', '#a8b3bb', '#7d8b95'][(h >> 6) % 4]
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" fill="${bg}"/><path d="M18 120c4-26 22-38 42-38s38 12 42 38z" fill="${shirt}"/><rect x="51" y="70" width="18" height="16" rx="6" fill="${skin}"/><ellipse cx="60" cy="52" rx="22" ry="25" fill="${skin}"/><path d="M37 50c0-18 10-28 23-28s24 9 24 27c-6-9-16-13-25-13s-16 5-22 14z" fill="${hair}"/><circle cx="52" cy="54" r="2.4" fill="#222"/><circle cx="68" cy="54" r="2.4" fill="#222"/><path d="M53 65q7 5 14 0" stroke="#7a4a3a" stroke-width="2" fill="none" stroke-linecap="round"/>${label ? `<rect x="34" y="102" width="52" height="13" rx="6.5" fill="rgba(10,10,10,.65)"/><text x="60" y="111.5" font-family="Arial,sans-serif" font-size="8" font-weight="700" fill="#fff" text-anchor="middle" letter-spacing="1">${label}</text>` : ""}</svg>`
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg)
}

/* Center-crop to a small square JPEG so it fits in the demo's local storage. */
export function shrinkImage(src, size = 320) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      const c = document.createElement('canvas'); c.width = c.height = size
      const s = Math.min(img.naturalWidth || img.width, img.naturalHeight || img.height)
      const w = img.naturalWidth || img.width, hh = img.naturalHeight || img.height
      c.getContext('2d').drawImage(img, (w - s) / 2, (hh - s) / 2, s, s, 0, 0, size, size)
      resolve(c.toDataURL('image/jpeg', 0.82))
    }
    img.onerror = reject
    img.src = src
  })
}

export function Avatar({ src, name = '?', size = 44, className = '' }) {
  return src
    ? <img className={'face ' + className} src={src} alt={name} style={{ width: size, height: size }} />
    : <div className={'avatar ' + className} style={{ width: size, height: size, fontSize: size * 0.4 }}>{name[0]}</div>
}

export function PhotoCapture({ value, onChange, seed, required, t = (k) => k }) {
  const [stream, setStream] = useState(null)
  const [err, setErr] = useState('')
  const video = useRef(), camInput = useRef(), fileInput = useRef()
  useEffect(() => { if (video.current && stream) video.current.srcObject = stream }, [stream])
  useEffect(() => () => stream?.getTracks().forEach((tr) => tr.stop()), [stream])
  const stop = () => { stream?.getTracks().forEach((tr) => tr.stop()); setStream(null) }
  const openCam = async () => {
    setErr('')
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: 640, height: 640 }, audio: false })
      setStream(s)
    } catch { camInput.current?.click() }
  }
  const snap = () => {
    const v = video.current; if (!v) return
    const c = document.createElement('canvas'); const s = Math.min(v.videoWidth, v.videoHeight) || 480
    c.width = c.height = 320
    const ctx = c.getContext('2d'); ctx.translate(320, 0); ctx.scale(-1, 1)
    ctx.drawImage(v, (v.videoWidth - s) / 2, (v.videoHeight - s) / 2, s, s, 0, 0, 320, 320)
    onChange(c.toDataURL('image/jpeg', 0.82)); stop()
  }
  const fromFile = (e) => {
    const f = e.target.files?.[0]; e.target.value = ''
    if (!f) return
    if (!f.type.startsWith('image/')) { setErr(t('Please pick a photo.')); return }
    const r = new FileReader(); r.onload = async () => { try { onChange(await shrinkImage(r.result)) } catch { setErr(t('That photo could not be opened.')) } }; r.readAsDataURL(f)
  }
  return (
    <div className="photocap">
      <div className="pc-frame">
        {stream ? <video ref={video} autoPlay playsInline muted /> : value ? <img src={value} alt="" /> : <div className="pc-empty"><I n="user" s={42} /></div>}
        {stream && <div className="pc-guide" />}
      </div>
      {err && <p className="tiny" style={{ color: 'var(--red)', textAlign: 'center' }}>{err}</p>}
      {stream ? (
        <div className="btns"><button className="btn ghost sm" onClick={stop}>{t('Cancel')}</button><button className="btn sm" onClick={snap}><I n="scan" s={15} /> {t('Take photo')}</button></div>
      ) : (
        <div className="btns">
          <button className="btn sm" onClick={openCam}><I n="scan" s={15} /> {value ? t('Retake selfie') : t('Take a selfie')}</button>
          <button className="btn ghost sm" onClick={() => fileInput.current?.click()}><I n="upload" s={15} /> {t('Upload photo')}</button>
        </div>
      )}
      {!stream && <button className="pc-demo" onClick={() => onChange(demoAvatar(seed || String(Date.now()), 'DEMO'))}>{t('No camera? Use a demo photo for this prototype')}</button>}
      {required && !value && <p className="tiny muted" style={{ textAlign: 'center' }}>{t('Required')}</p>}
      <input ref={camInput} type="file" accept="image/*" capture="user" hidden onChange={fromFile} />
      <input ref={fileInput} type="file" accept="image/*" hidden onChange={fromFile} />
    </div>
  )
}

export const walkMins = (m) => Math.max(1, Math.round(m / 80))
export const fmtDist = (m) => (m >= 1000 ? (m / 1000).toFixed(1) + ' km' : Math.round(m / 10) * 10 + ' m')
export const mapDist = (shop) => Math.round(Math.hypot((shop.x ?? 50) - 50, (shop.y ?? 56) - 56) * 50 / 10) * 10 || 300
