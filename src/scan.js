// In-browser document scan cleanup. No server or trained model: this is classic
// computer vision that runs on the phone.
//  1. find the paper (bright, low-colour pixels; largest connected region)
//  2. find its four corners and undo the camera angle (perspective warp)
//  3. remove shadows, folds and colour cast (divide by an estimated paper background)
//  4. whiten the paper and darken the ink, keeping coloured ink (e.g. red marks)

function loadImage(src) {
  return new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = src })
}
const tick = () => new Promise((r) => setTimeout(r, 0))

/* ---- 1 + 2: find the page quad on a small copy ---- */
function findQuad(im) {
  const S = Math.min(1, 420 / Math.max(im.width, im.height))
  const w = Math.round(im.width * S), h = Math.round(im.height * S)
  const c = document.createElement('canvas'); c.width = w; c.height = h
  const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, w, h)
  const d = x.getImageData(0, 0, w, h).data
  // paper = low colour relative to brightness (works in shadow too); wood and dark objects are not
  const mask = new Uint8Array(w * h)
  for (let i = 0; i < w * h; i++) {
    const r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2]
    const lum = 0.3 * r + 0.59 * g + 0.11 * b, sat = Math.max(r, g, b) - Math.min(r, g, b)
    mask[i] = lum > 55 && sat / (lum + 1) < 0.3 ? 1 : 0
  }
  // open: erode twice so thin bridges (to a grille, a hand, a phone) break apart
  let m = mask
  for (let pass = 0; pass < 2; pass++) {
    const e = new Uint8Array(w * h)
    for (let y = 1; y < h - 1; y++) for (let x2 = 1; x2 < w - 1; x2++) { const i = y * w + x2; e[i] = m[i] && m[i - 1] && m[i + 1] && m[i - w] && m[i + w] ? 1 : 0 }
    m = e
  }
  // largest connected component = the page
  const lab = new Int32Array(w * h); let best = 0, bestN = 0, id = 0
  const q = new Int32Array(w * h)
  for (let i = 0; i < w * h; i++) {
    if (!m[i] || lab[i]) continue
    id++; let qh = 0, qt = 0, n = 0; q[qt++] = i; lab[i] = id
    while (qh < qt) {
      const p = q[qh++]; n++
      const px = p % w, py = (p / w) | 0
      if (px > 0 && m[p - 1] && !lab[p - 1]) { lab[p - 1] = id; q[qt++] = p - 1 }
      if (px < w - 1 && m[p + 1] && !lab[p + 1]) { lab[p + 1] = id; q[qt++] = p + 1 }
      if (py > 0 && m[p - w] && !lab[p - w]) { lab[p - w] = id; q[qt++] = p - w }
      if (py < h - 1 && m[p + w] && !lab[p + w]) { lab[p + w] = id; q[qt++] = p + w }
    }
    if (n > bestN) { bestN = n; best = id }
  }
  const found = bestN > w * h * 0.15
  if (!found) return { quad: [[0, 0], [im.width, 0], [im.width, im.height], [0, im.height]], found }
  // row extremes -> convex hull
  const pts = []
  for (let y = 0; y < h; y++) {
    let lo = -1, hi = -1
    for (let x2 = 0; x2 < w; x2++) if (lab[y * w + x2] === best) { if (lo < 0) lo = x2; hi = x2 }
    if (lo >= 0) { pts.push([lo - 2, y]); pts.push([hi + 2, y]) }
  }
  const hull = convexHull(pts)
  const simple = simplify(hull, 0.012 * perimeter(hull))
  const quad = bestQuad(simple.length >= 4 ? simple : hull)
  return { quad: quad.map(([a, b]) => [Math.max(0, Math.min(im.width, a / S)), Math.max(0, Math.min(im.height, b / S))]), found }
}

function convexHull(P) {
  const p = [...P].sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
  const lo = [], up = []
  for (const x of p) { while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], x) <= 0) lo.pop(); lo.push(x) }
  for (let i = p.length - 1; i >= 0; i--) { const x = p[i]; while (up.length >= 2 && cross(up[up.length - 2], up[up.length - 1], x) <= 0) up.pop(); up.push(x) }
  return lo.slice(0, -1).concat(up.slice(0, -1))
}
const perimeter = (H) => H.reduce((s, p, i) => s + Math.hypot(p[0] - H[(i + 1) % H.length][0], p[1] - H[(i + 1) % H.length][1]), 0)
function simplify(H, eps) {
  // drop hull points that sit almost on the line between their neighbours
  let pts = [...H], changed = true
  while (changed && pts.length > 4) {
    changed = false
    let bi = -1, bd = Infinity
    for (let i = 0; i < pts.length; i++) {
      const a = pts[(i - 1 + pts.length) % pts.length], b = pts[i], c = pts[(i + 1) % pts.length]
      const d = Math.abs((c[0] - a[0]) * (a[1] - b[1]) - (a[0] - b[0]) * (c[1] - a[1])) / (Math.hypot(c[0] - a[0], c[1] - a[1]) || 1)
      if (d < bd) { bd = d; bi = i }
    }
    if (bd < eps || pts.length > 30) { pts.splice(bi, 1); changed = true }
  }
  return pts
}
function bestQuad(P) {
  const n = P.length, area = (a, b, c, d) => Math.abs((a[0] * b[1] - b[0] * a[1]) + (b[0] * c[1] - c[0] * b[1]) + (c[0] * d[1] - d[0] * c[1]) + (d[0] * a[1] - a[0] * d[1])) / 2
  let best = null, bestA = -1
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) for (let k = j + 1; k < n; k++) for (let l = k + 1; l < n; l++) {
    const A = area(P[i], P[j], P[k], P[l]); if (A > bestA) { bestA = A; best = [P[i], P[j], P[k], P[l]] }
  }
  // order: top-left, top-right, bottom-right, bottom-left
  const cx = best.reduce((s, p) => s + p[0], 0) / 4, cy = best.reduce((s, p) => s + p[1], 0) / 4
  best.sort((a, b) => Math.atan2(a[1] - cy, a[0] - cx) - Math.atan2(b[1] - cy, b[0] - cx))
  let t = 0; best.forEach((p, i) => { if (p[0] + p[1] < best[t][0] + best[t][1]) t = i })
  return [0, 1, 2, 3].map((i) => best[(t + i) % 4])
}

/* ---- homography: maps output rect -> source quad ---- */
function homography(src, dst) {
  // solve for H with dst -> src
  const A = [], B = []
  for (let i = 0; i < 4; i++) {
    const [x, y] = dst[i], [u, v] = src[i]
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); B.push(u)
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); B.push(v)
  }
  for (let c = 0; c < 8; c++) {
    let p = c; for (let r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r
    ;[A[c], A[p]] = [A[p], A[c]]; [B[c], B[p]] = [B[p], B[c]]
    for (let r = 0; r < 8; r++) { if (r === c) continue; const f = A[r][c] / A[c][c]; for (let k = c; k < 8; k++) A[r][k] -= f * A[c][k]; B[r] -= f * B[c] }
  }
  return B.map((b, i) => b / A[i][i]).concat(1)
}

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])

export async function cleanScan(src, onStep, { mode = 'colour' } = {}) {
  const im = await loadImage(src)
  onStep?.('Finding the page edges'); await tick()
  const { quad, found } = findQuad(im)

  onStep?.('Flattening the camera angle'); await tick()
  const qw = Math.max(dist(quad[0], quad[1]), dist(quad[3], quad[2])), qh = Math.max(dist(quad[0], quad[3]), dist(quad[1], quad[2]))
  let ratio = qh / qw
  if (Math.abs(ratio - 1.414) < 0.18) ratio = 1.414 // snap to A4
  const OW = 1240, OH = Math.round(OW * ratio)
  // trim a thin margin so no table edge sneaks in
  const m = Math.round(OW * 0.012)
  const H = homography(quad, [[-m, -m], [OW + m, -m], [OW + m, OH + m], [-m, OH + m]])
  const sc = document.createElement('canvas'); sc.width = im.width; sc.height = im.height
  const sx = sc.getContext('2d', { willReadFrequently: true }); sx.drawImage(im, 0, 0)
  const sd = sx.getImageData(0, 0, im.width, im.height).data, SW = im.width, SH = im.height
  const out = document.createElement('canvas'); out.width = OW; out.height = OH
  const ox = out.getContext('2d', { willReadFrequently: true })
  const od = ox.createImageData(OW, OH), o = od.data
  for (let y = 0; y < OH; y++) {
    for (let x = 0; x < OW; x++) {
      const zz = H[6] * x + H[7] * y + 1
      const u = (H[0] * x + H[1] * y + H[2]) / zz, v = (H[3] * x + H[4] * y + H[5]) / zz
      const i = (y * OW + x) * 4
      if (u < 0 || v < 0 || u >= SW - 1 || v >= SH - 1) { o[i] = o[i + 1] = o[i + 2] = 255; o[i + 3] = 255; continue }
      const x0 = u | 0, y0 = v | 0, ax = u - x0, ay = v - y0, j = (y0 * SW + x0) * 4, j2 = j + SW * 4
      for (let c = 0; c < 3; c++) o[i + c] = (sd[j + c] * (1 - ax) + sd[j + 4 + c] * ax) * (1 - ay) + (sd[j2 + c] * (1 - ax) + sd[j2 + 4 + c] * ax) * ay
      o[i + 3] = 255
    }
  }

  onStep?.('Removing shadows and folds'); await tick()
  // anything left from the table (orange wood, dark gaps) that touches the border becomes white
  const off = new Uint8Array(OW * OH)
  {
    const isBg = (j) => { const r = o[j * 4], g = o[j * 4 + 1], b = o[j * 4 + 2], l = 0.3 * r + 0.59 * g + 0.11 * b; return !(l > 55 && (Math.max(r, g, b) - Math.min(r, g, b)) / (l + 1) < 0.3) }
    const q = new Int32Array(OW * OH); let qh = 0, qt = 0
    const seed = (j) => { if (!off[j] && isBg(j)) { off[j] = 1; q[qt++] = j } }
    for (let x = 0; x < OW; x++) { seed(x); seed((OH - 1) * OW + x) }
    for (let y = 0; y < OH; y++) { seed(y * OW); seed(y * OW + OW - 1) }
    while (qh < qt) {
      const j = q[qh++], x = j % OW, y = (j / OW) | 0
      if (x > 0) seed(j - 1); if (x < OW - 1) seed(j + 1); if (y > 0) seed(j - OW); if (y < OH - 1) seed(j + OW)
    }
  }
  // paper background per channel: morphological closing (max then min filter) wider than
  // any pen stroke, so text vanishes but sharp shadow edges and folds are kept, then divided out
  const K = Math.round(OW / 55)
  const bgc = [0, 1, 2].map((c) => {
    const ch = new Float32Array(OW * OH)
    for (let i = 0; i < OW * OH; i++) ch[i] = o[i * 4 + c]
    const dil = filter2(ch, OW, OH, K, Math.max), clo = filter2(dil, OW, OH, K, Math.min)
    return boxSmooth(clo, OW, OH, 4)
  })
  onStep?.(mode === 'bw' ? 'Making it black and white' : 'Whitening the paper, keeping ink colour'); await tick()
  const curve = (t) => (t > 0.8 ? 1 : Math.max(0, Math.pow((t - 0.18) / 0.62, 1.35)))
  for (let y = 0; y < OH; y++) for (let x = 0; x < OW; x++) {
    const i = (y * OW + x) * 4, j = y * OW + x
    if (off[j]) { o[i] = o[i + 1] = o[i + 2] = 255; continue }
    const n = [0, 0, 0]
    for (let c = 0; c < 3; c++) n[c] = Math.min(1.2, o[i + c] / Math.max(40, bgc[c][j]))
    if (mode === 'bw') { const v = curve(0.3 * n[0] + 0.59 * n[1] + 0.11 * n[2]) * 255; o[i] = o[i + 1] = o[i + 2] = v }
    else {
      const l = 0.3 * n[0] + 0.59 * n[1] + 0.11 * n[2], lc = curve(l)
      const chroma = Math.max(n[0], n[1], n[2]) - Math.min(n[0], n[1], n[2])
      if (chroma > 0.16 && l < 0.85) { for (let c = 0; c < 3; c++) o[i + c] = Math.min(255, curve(n[c] * 0.96) * 255) } // coloured ink
      else o[i] = o[i + 1] = o[i + 2] = lc * 255
    }
  }
  ox.putImageData(od, 0, 0)
  return { src: out.toDataURL('image/jpeg', 0.88), width: OW, height: OH, found, corners: quad }
}

function filter1(src, w, h, r, fn, horiz) {
  // sliding max/min along rows or columns (naive with step, fast enough at this size)
  const out = new Float32Array(src.length)
  const L = horiz ? w : h, N = horiz ? h : w
  const buf = new Float32Array(L)
  for (let n = 0; n < N; n++) {
    for (let k = 0; k < L; k++) buf[k] = horiz ? src[n * w + k] : src[k * w + n]
    // van Herk / Gil-Werman
    const win = 2 * r + 1, g = new Float32Array(L), hh = new Float32Array(L)
    for (let k = 0; k < L; k++) g[k] = k % win === 0 ? buf[k] : fn(g[k - 1], buf[k])
    for (let k = L - 1; k >= 0; k--) hh[k] = k === L - 1 || (k + 1) % win === 0 ? buf[k] : fn(hh[k + 1], buf[k])
    for (let k = 0; k < L; k++) {
      const a = Math.max(0, k - r), b = Math.min(L - 1, k + r)
      const v = fn(hh[a], g[b])
      if (horiz) out[n * w + k] = v; else out[k * w + n] = v
    }
  }
  return out
}
const filter2 = (src, w, h, r, fn) => filter1(filter1(src, w, h, r, fn, true), w, h, r, fn, false)
function boxSmooth(src, w, h, r) {
  let a = src
  for (const horiz of [true, false]) {
    const out = new Float32Array(a.length), L = horiz ? w : h, N = horiz ? h : w
    for (let n = 0; n < N; n++) {
      let s = 0, cnt = 0
      const at = (k) => (horiz ? a[n * w + k] : a[k * w + n])
      for (let k = 0; k <= r && k < L; k++) { s += at(k); cnt++ }
      for (let k = 0; k < L; k++) {
        if (horiz) out[n * w + k] = s / cnt; else out[k * w + n] = s / cnt
        if (k + r + 1 < L) { s += at(k + r + 1); cnt++ }
        if (k - r >= 0) { s -= at(k - r); cnt-- }
      }
    }
    a = out
  }
  return a
}

/* ---- tiny PDF writer: one JPEG per A4 page ---- */
export function makePdf(pages) {
  const enc = new TextEncoder(), parts = [], offs = []
  let len = 0
  const push = (x) => { const b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); len += b.length }
  const obj = (n, body) => { offs[n] = len; push(`${n} 0 obj\n`); body(); push('\nendobj\n') }
  push('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n')
  const n = pages.length, kids = pages.map((_, i) => `${3 + i * 3} 0 R`).join(' ')
  obj(1, () => push('<< /Type /Catalog /Pages 2 0 R >>'))
  obj(2, () => push(`<< /Type /Pages /Kids [${kids}] /Count ${n} >>`))
  pages.forEach((p, i) => {
    const pn = 3 + i * 3, cn = pn + 1, inum = pn + 2
    const PW = 595.28, PH = 841.89, s = Math.min(PW / p.width, PH / p.height), w = p.width * s, h = p.height * s
    const content = `q ${w.toFixed(2)} 0 0 ${h.toFixed(2)} ${((PW - w) / 2).toFixed(2)} ${((PH - h) / 2).toFixed(2)} cm /Im${i} Do Q`
    const bin = atob(p.src.split(',')[1]); const bytes = new Uint8Array(bin.length); for (let k = 0; k < bin.length; k++) bytes[k] = bin.charCodeAt(k)
    obj(pn, () => push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PW} ${PH}] /Resources << /XObject << /Im${i} ${inum} 0 R >> >> /Contents ${cn} 0 R >>`))
    obj(cn, () => { push(`<< /Length ${content.length} >>\nstream\n`); push(content); push('\nendstream') })
    obj(inum, () => { push(`<< /Type /XObject /Subtype /Image /Width ${p.width} /Height ${p.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${bytes.length} >>\nstream\n`); push(bytes); push('\nendstream') })
  })
  const xref = len, total = 3 + n * 3
  push(`xref\n0 ${total}\n0000000000 65535 f \n`)
  for (let k = 1; k < total; k++) push(String(offs[k]).padStart(10, '0') + ' 00000 n \n')
  push(`trailer\n<< /Size ${total} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`)
  return new Blob(parts, { type: 'application/pdf' })
}

export const SAMPLE_SCANS = ['samples/exam-page-1.jpg', 'samples/exam-page-2.jpg']
