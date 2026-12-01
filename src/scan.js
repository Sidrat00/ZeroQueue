// Real in-browser scan cleanup: finds the paper, straightens it, crops it and
// whitens the background. No server or model needed.

function loadImage(src) {
  return new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = src })
}

function otsu(hist, total) {
  let sum = 0; for (let i = 0; i < 256; i++) sum += i * hist[i]
  let sumB = 0, wB = 0, best = 0, th = 128
  for (let t = 0; t < 256; t++) {
    wB += hist[t]; if (!wB) continue
    const wF = total - wB; if (!wF) break
    sumB += t * hist[t]
    const mB = sumB / wB, mF = (sum - sumB) / wF
    const v = wB * wF * (mB - mF) ** 2
    if (v > best) { best = v; th = t }
  }
  return th
}

export async function cleanScan(src, onStep) {
  const im = await loadImage(src)
  // 1. Work on a small copy to find the paper.
  onStep?.('Finding the page edges')
  const S = Math.min(1, 480 / Math.max(im.width, im.height))
  const sw = Math.round(im.width * S), sh = Math.round(im.height * S)
  const sc = document.createElement('canvas'); sc.width = sw; sc.height = sh
  const sctx = sc.getContext('2d', { willReadFrequently: true }); sctx.drawImage(im, 0, 0, sw, sh)
  const d = sctx.getImageData(0, 0, sw, sh).data
  const hist = new Array(256).fill(0)
  const lum = new Uint8Array(sw * sh)
  for (let i = 0; i < sw * sh; i++) { const l = (d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11) | 0; lum[i] = l; hist[l]++ }
  const th = otsu(hist, sw * sh)
  const pts = []
  for (let y = 0; y < sh; y += 2) for (let x = 0; x < sw; x += 2) if (lum[y * sw + x] > th) pts.push([x, y])

  // 2. Minimum-area rectangle search gives the skew angle.
  onStep?.('Straightening')
  let bestA = 0, bestArea = Infinity, bestBox = null
  for (let a = -25; a <= 25; a += 0.5) {
    const r = (a * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r)
    const xs = [], ys = []
    for (const [x, y] of pts) { xs.push(x * c - y * s); ys.push(x * s + y * c) }
    xs.sort((p, q) => p - q); ys.sort((p, q) => p - q)
    const lo = Math.floor(xs.length * 0.01), hi = Math.floor(xs.length * 0.99) - 1
    const box = [xs[lo], ys[lo], xs[hi], ys[hi]]
    const area = (box[2] - box[0]) * (box[3] - box[1])
    if (area < bestArea) { bestArea = area; bestA = a; bestBox = box }
  }

  // 3. Rotate full-size image and crop to the page.
  onStep?.('Cropping and sharpening')
  const r = (bestA * Math.PI) / 180
  const [x0, y0, x1, y1] = bestBox.map((v) => v / S)
  const inset = 0.012 * Math.max(x1 - x0, y1 - y0)
  const W = Math.round(x1 - x0 - inset * 2), H = Math.round(y1 - y0 - inset * 2)
  const scaleOut = Math.min(1, 1400 / Math.max(W, H))
  const out = document.createElement('canvas')
  out.width = Math.round(W * scaleOut); out.height = Math.round(H * scaleOut)
  const o = out.getContext('2d', { willReadFrequently: true })
  o.scale(scaleOut, scaleOut)
  o.translate(-(x0 + inset), -(y0 + inset))
  o.rotate(r)
  o.drawImage(im, 0, 0)

  // 4. Whiten background: normalise by local brightness, then boost contrast.
  onStep?.('Whitening the background')
  const id = o.getImageData(0, 0, out.width, out.height)
  const p = id.data, w = out.width, h = out.height
  const g = new Float32Array(w * h)
  for (let i = 0; i < w * h; i++) g[i] = p[i * 4] * 0.3 + p[i * 4 + 1] * 0.59 + p[i * 4 + 2] * 0.11
  const bw = Math.max(8, Math.round(Math.max(w, h) / 40))
  const bgW = Math.ceil(w / bw), bgH = Math.ceil(h / bw)
  const bg = new Float32Array(bgW * bgH)
  for (let by = 0; by < bgH; by++) for (let bx = 0; bx < bgW; bx++) {
    let m = 0
    for (let y = by * bw; y < Math.min(h, (by + 1) * bw); y += 2) for (let x = bx * bw; x < Math.min(w, (bx + 1) * bw); x += 2) m = Math.max(m, g[y * w + x])
    bg[by * bgW + bx] = Math.max(m, 60)
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x
    const fx = Math.min(bgW - 1.001, Math.max(0, x / bw - 0.5)), fy = Math.min(bgH - 1.001, Math.max(0, y / bw - 0.5))
    const ix = fx | 0, iy = fy | 0, ax = fx - ix, ay = fy - iy
    const b = bg[iy * bgW + ix] * (1 - ax) * (1 - ay) + bg[iy * bgW + ix + 1] * ax * (1 - ay) + bg[(iy + 1) * bgW + ix] * (1 - ax) * ay + bg[(iy + 1) * bgW + ix + 1] * ax * ay
    let v = (g[i] / b) * 255
    v = v > 215 ? 255 : Math.max(0, (v - 70) * 1.5)
    p[i * 4] = p[i * 4 + 1] = p[i * 4 + 2] = Math.min(255, v)
  }
  o.setTransform(1, 0, 0, 1, 0, 0)
  o.putImageData(id, 0, 0)
  return { src: out.toDataURL('image/jpeg', 0.85), angle: bestA, width: out.width, height: out.height }
}

// Generates a realistic "crooked phone photo of a page" for the demo.
export function samplePhoto() {
  const c = document.createElement('canvas'); c.width = 1200; c.height = 1500
  const x = c.getContext('2d')
  const grd = x.createLinearGradient(0, 0, 1200, 1500); grd.addColorStop(0, '#6b4a2f'); grd.addColorStop(1, '#3d2a1a')
  x.fillStyle = grd; x.fillRect(0, 0, 1200, 1500)
  for (let i = 0; i < 60; i++) { x.strokeStyle = `rgba(0,0,0,${0.05 + Math.random() * 0.08})`; x.beginPath(); x.moveTo(0, i * 26 + Math.random() * 10); x.bezierCurveTo(400, i * 26 + 20, 800, i * 26 - 20, 1200, i * 26 + 5); x.stroke() }
  x.save(); x.translate(610, 760); x.rotate((-9 * Math.PI) / 180)
  const pw = 820, ph = 1100
  const pg = x.createLinearGradient(-pw / 2, -ph / 2, pw / 2, ph / 2); pg.addColorStop(0, '#f3efe6'); pg.addColorStop(1, '#c9c3b6')
  x.shadowColor = 'rgba(0,0,0,.5)'; x.shadowBlur = 30
  x.fillStyle = pg; x.fillRect(-pw / 2, -ph / 2, pw, ph); x.shadowBlur = 0
  x.fillStyle = '#1f2a44'; x.font = 'bold 44px Georgia'; x.fillText('Application for Leave', -pw / 2 + 70, -ph / 2 + 120)
  x.font = '26px Georgia'
  const lines = ['To', 'The Head of Department,', 'Department of Computer Science,', '', 'Subject: Prayer for three days leave.', '', 'Sir,', 'With due respect, I beg to state that I have', 'been suffering from fever since last night and', 'the doctor has advised me to take rest. So I', 'will not be able to attend classes from 2 to 4', 'December. I therefore pray and hope that you', 'will kindly grant me leave for three days.', '', 'Yours obediently,', 'Nafisa Rahman', 'ID: 22101217']
  lines.forEach((l, i) => x.fillText(l, -pw / 2 + 70, -ph / 2 + 200 + i * 46))
  x.restore()
  const sh = x.createRadialGradient(300, 300, 50, 300, 300, 900); sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,.35)')
  x.fillStyle = sh; x.fillRect(0, 0, 1200, 1500)
  return c.toDataURL('image/jpeg', 0.85)
}
