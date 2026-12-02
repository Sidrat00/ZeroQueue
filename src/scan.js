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

export async function cleanScan(src, onStep, { mode = 'colour', kind = 'auto' } = {}) {
  const im = await loadImage(src)
  onStep?.(kind === 'auto' ? 'Working out what you photographed' : 'Finding the edges'); await tick()
  let { quad, found } = findQuad(im)
  if (kind === 'auto') kind = guessKind(im, quad, found)
  if (kind !== 'page') ({ quad, found } = kind === 'slide' ? findScreen(im) : findRegion(im))

  onStep?.('Flattening the camera angle'); await tick()
  const qw = Math.max(dist(quad[0], quad[1]), dist(quad[3], quad[2])), qh = Math.max(dist(quad[0], quad[3]), dist(quad[1], quad[2]))
  let ratio = qh / qw
  if (kind === 'page' && Math.abs(ratio - 1.414) < 0.18) ratio = 1.414 // snap to A4
  if (kind !== 'page') for (const r of [0.5625, 0.625, 0.75]) if (Math.abs(ratio - r) < 0.05) ratio = r // 16:9, 16:10, 4:3
  const OW = kind === 'page' ? 1240 : 1754, OH = Math.round(OW * ratio)
  // trim a thin margin so no table edge or frame sneaks in
  const m = Math.round(OW * (kind === 'page' ? 0.012 : kind === 'slide' ? 0.006 : 0.016))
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

  if (kind !== 'page') return finishBoard(o, OW, OH, kind, mode, found, quad, onStep)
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
  // paper-normalised colour (1 = paper white)
  const N = [0, 1, 2].map(() => new Float32Array(OW * OH))
  for (let j = 0; j < OW * OH; j++) for (let c = 0; c < 3; c++) N[c][j] = off[j] ? 1 : Math.min(1.2, o[j * 4 + c] / Math.max(40, bgc[c][j]))
  const mg = Math.round(OW * 0.008)
  for (let y = 0; y < OH; y++) for (let x = 0; x < OW; x++) if (x < mg || y < mg || x >= OW - mg || y >= OH - mg) { const j = y * OW + x; N[0][j] = N[1][j] = N[2][j] = 1 }
  onStep?.('Straightening bent and folded lines'); await tick()
  const field1 = lineField(N, OW, OH)
  // second pass: on the roughly flattened page, fit a smooth curve to every text line and
  // table rule and pull each one onto a single level row (this also removes any leftover tilt)
  const L1 = new Float32Array(OW * OH)
  for (let y = 0; y < OH; y++) for (let x = 0; x < OW; x++) {
    const yy = y + field1(x, y), x0 = x, y0 = yy | 0, ay = yy - y0
    if (y0 < 0 || y0 >= OH - 1) { L1[y * OW + x] = 1; continue }
    const k = y0 * OW + x0, l0 = 0.3 * N[0][k] + 0.59 * N[1][k] + 0.11 * N[2][k], l1 = 0.3 * N[0][k + OW] + 0.59 * N[1][k + OW] + 0.11 * N[2][k + OW]
    L1[y * OW + x] = l0 * (1 - ay) + l1 * ay
  }
  const remap = (L, fld) => {
    const out = new Float32Array(OW * OH)
    for (let y = 0; y < OH; y++) for (let x = 0; x < OW; x++) {
      const yy = y + fld(x, y), y0 = yy | 0, ay = yy - y0
      out[y * OW + x] = y0 < 0 || y0 >= OH - 1 ? 1 : L[y0 * OW + x] * (1 - ay) + L[(y0 + 1) * OW + x] * ay
    }
    return out
  }
  // three rounds: the first levels most lines, so the next ones find every line cleanly
  const fa = baselineField(L1, OW, OH)
  const fb = baselineField(remap(L1, fa), OW, OH)
  const fab = (x, y) => { const yb = y + fb(x, y); return yb - y + fa(x, yb) }
  const fc3 = baselineField(remap(L1, fab), OW, OH)
  const field = (x, y) => { const yc = y + fc3(x, y), ya = yc + fab(x, yc); return ya - y + field1(x, ya) }
  onStep?.(mode === 'bw' ? 'Sharpening every letter (black and white)' : 'Sharpening every letter, keeping ink colour'); await tick()
  // final page at 200 DPI A4 width; ink edges are redrawn with a steep curve so letters come out crisp
  const FW = 1654, zs = FW / OW, FH = Math.round(OH * zs)
  const fin = document.createElement('canvas'); fin.width = FW; fin.height = FH
  const fx = fin.getContext('2d'), fd = fx.createImageData(FW, FH), f = fd.data
  const samp = (A, x, y) => {
    if (x < 0 || y < 0 || x > OW - 1.001 || y > OH - 1.001) return 1
    const x0 = x | 0, y0 = y | 0, ax = x - x0, ay = y - y0, k = y0 * OW + x0
    return (A[k] * (1 - ax) + A[k + 1] * ax) * (1 - ay) + (A[k + OW] * (1 - ax) + A[k + OW + 1] * ax) * ay
  }
  const sig = (l) => 1 / (1 + Math.exp(-(l - 0.62) / 0.045))
  for (let Y = 0; Y < FH; Y++) for (let X = 0; X < FW; X++) {
    const x = X / zs, y0 = Y / zs, y = y0 + field(x, y0)
    const r = samp(N[0], x, y), g = samp(N[1], x, y), b = samp(N[2], x, y)
    const l = 0.3 * r + 0.59 * g + 0.11 * b, paper = sig(l), q = (Y * FW + X) * 4
    const chroma = Math.max(r, g, b) - Math.min(r, g, b)
    if (mode !== 'bw' && chroma > 0.14 && l < 0.88) {
      const mx = Math.max(r, g, b, 0.01), a = 1 - 1 / (1 + Math.exp(-(l - 0.72) / 0.05))
      for (let c = 0; c < 3; c++) { const col = Math.min(1, Math.max(0, ([r, g, b][c] / mx) * 0.85)); f[q + c] = 255 * (1 - a * (1 - col)) }
    } else { const v = 18 + 237 * paper; f[q] = f[q + 1] = f[q + 2] = v }
    f[q + 3] = 255
  }
  fx.putImageData(fd, 0, 0)
  return { src: fin.toDataURL('image/jpeg', 0.9), width: FW, height: FH, found, corners: quad, kind: 'page' }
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
    const land = p.width > p.height, PW = land ? 841.89 : 595.28, PH = land ? 595.28 : 841.89, s = Math.min(PW / p.width, PH / p.height), w = p.width * s, h = p.height * s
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
export const SAMPLE_BOARDS = { slide: 'samples/slide-photo.jpg', whiteboard: 'samples/whiteboard-photo.jpg', blackboard: 'samples/blackboard-photo.jpg' }
export const KINDS = [['auto', 'Auto'], ['page', 'Paper'], ['slide', 'Slide'], ['whiteboard', 'Whiteboard'], ['blackboard', 'Blackboard']]

const small = (im, S0 = 420) => {
  const S = Math.min(1, S0 / Math.max(im.width, im.height)), w = Math.round(im.width * S), h = Math.round(im.height * S)
  const c = document.createElement('canvas'); c.width = w; c.height = h
  const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, w, h)
  return { d: x.getImageData(0, 0, w, h).data, w, h, S }
}

// Paper, projector slide, whiteboard or blackboard? Dark middle = blackboard; a wide shape is a
// slide when the room around it is dark, a whiteboard when it is lit; otherwise a paper page.
function guessKind(im, quad, found) {
  const { d, w, h } = small(im, 200)
  const lumAt = (i) => 0.3 * d[i * 4] + 0.59 * d[i * 4 + 1] + 0.11 * d[i * 4 + 2]
  const mid = []
  for (let y = Math.round(h * 0.3); y < h * 0.7; y++) for (let x = Math.round(w * 0.3); x < w * 0.7; x++) mid.push(lumAt(y * w + x))
  mid.sort((a, b) => a - b)
  if (mid[mid.length >> 1] < 95) return 'blackboard'
  const qw = dist(quad[0], quad[1]), qh = dist(quad[0], quad[3])
  const wide = found ? qw > qh * 1.12 : im.width > im.height * 1.12
  if (!wide) return 'page'
  const r = findRegion(im)
  const inside = (x, y) => { // point in convex quad (scaled)
    const q = r.quad.map(([a, b]) => [a * w / im.width, b * h / im.height])
    let sgn = 0
    for (let k = 0; k < 4; k++) { const [ax, ay] = q[k], [bx, by] = q[(k + 1) % 4], c = (bx - ax) * (y - ay) - (by - ay) * (x - ax); if (c !== 0) { if (sgn && Math.sign(c) !== sgn) return false; sgn = Math.sign(c) } }
    return true
  }
  let t = 0, n = 0
  for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) if (!inside(x, y)) { t += lumAt(y * w + x); n++ }
  return n && t / n < 80 ? 'slide' : 'whiteboard'
}

// A projected slide is the bright shape in a darker room: anything clearly brighter than the
// room's edges (title bars included) belongs to the screen.
function findScreen(im) {
  const { d, w, h, S } = small(im)
  const L = new Float32Array(w * h); for (let i = 0; i < w * h; i++) L[i] = 0.3 * d[i * 4] + 0.59 * d[i * 4 + 1] + 0.11 * d[i * 4 + 2]
  const edge = []
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (x < w * 0.05 || x > w * 0.95 || y < h * 0.05 || y > h * 0.95) edge.push(L[y * w + x])
  edge.sort((a, b) => a - b)
  const room = edge[edge.length >> 1]
  if (room > 120) return findRegion(im) // lit room: treat like a board
  const t = room + 28
  const lab = new Int32Array(w * h), q = new Int32Array(w * h); let best = 0, bestN = 0, id = 0
  for (let i = 0; i < w * h; i++) {
    if (L[i] <= t || lab[i]) continue
    id++; let qh = 0, qt = 0; q[qt++] = i; lab[i] = id
    while (qh < qt) {
      const p = q[qh++], px = p % w, py = (p / w) | 0
      for (const nb of [px > 0 ? p - 1 : -1, px < w - 1 ? p + 1 : -1, py > 0 ? p - w : -1, py < h - 1 ? p + w : -1]) if (nb >= 0 && !lab[nb] && L[nb] > t) { lab[nb] = id; q[qt++] = nb }
    }
    if (qt > bestN) { bestN = qt; best = id }
  }
  if (bestN < w * h * 0.1) return findRegion(im)
  const pts = []
  for (let y = 0; y < h; y++) {
    let lo = -1, hi = -1
    for (let x = 0; x < w; x++) if (lab[y * w + x] === best) { if (lo < 0) lo = x; hi = x }
    if (lo >= 0) { pts.push([lo, y]); pts.push([hi, y]) }
  }
  const hull = convexHull(pts)
  const simple = simplify(hull, 0.012 * perimeter(hull))
  const quad = bestQuad(simple.length >= 4 ? simple : hull)
  return { quad: quad.map(([a, b]) => [Math.max(0, Math.min(im.width, a / S)), Math.max(0, Math.min(im.height, b / S))]), found: true }
}

// The screen or board: grow a region from the middle of the photo across smooth areas (glare and
// uneven light are smooth, the frame or the screen edge is a sharp step), then fit a 4-corner shape.
function findRegion(im) {
  const { d, w, h, S } = small(im)
  const L = new Float32Array(w * h), C = new Float32Array(w * h * 3)
  for (let i = 0; i < w * h; i++) { for (let c = 0; c < 3; c++) C[i * 3 + c] = d[i * 4 + c]; L[i] = 0.3 * d[i * 4] + 0.59 * d[i * 4 + 1] + 0.11 * d[i * 4 + 2] }
  // median colour of the middle = the board / screen background
  const cand = []
  for (let y = Math.round(h * 0.3); y < h * 0.7; y += 3) for (let x = Math.round(w * 0.3); x < w * 0.7; x += 3) cand.push(y * w + x)
  const byL = [...cand].sort((a, b) => L[a] - L[b]), ref = byL[byL.length >> 1]
  const near = (i, j, t) => Math.max(Math.abs(C[i * 3] - C[j * 3]), Math.abs(C[i * 3 + 1] - C[j * 3 + 1]), Math.abs(C[i * 3 + 2] - C[j * 3 + 2])) < t
  const lab = new Uint8Array(w * h), q = new Int32Array(w * h); let qh = 0, qt = 0
  for (const i of cand) if (near(i, ref, 40)) { lab[i] = 1; q[qt++] = i }
  while (qh < qt) {
    const p = q[qh++], px = p % w, py = (p / w) | 0
    for (const nb of [px > 0 ? p - 1 : -1, px < w - 1 ? p + 1 : -1, py > 0 ? p - w : -1, py < h - 1 ? p + w : -1]) {
      if (nb < 0 || lab[nb]) continue
      if (near(p, nb, 16) && near(nb, ref, 110)) { lab[nb] = 1; q[qt++] = nb }
    }
  }
  if (qt < w * h * 0.12) return { quad: [[0, 0], [im.width, 0], [im.width, im.height], [0, im.height]], found: false }
  const pts = []
  for (let y = 0; y < h; y++) {
    let lo = -1, hi = -1
    for (let x = 0; x < w; x++) if (lab[y * w + x]) { if (lo < 0) lo = x; hi = x }
    if (lo >= 0) { pts.push([lo - 1, y]); pts.push([hi + 1, y]) }
  }
  const hull = convexHull(pts)
  const simple = simplify(hull, 0.012 * perimeter(hull))
  const quad = bestQuad(simple.length >= 4 ? simple : hull)
  return { quad: quad.map(([a, b]) => [Math.max(0, Math.min(im.width, a / S)), Math.max(0, Math.min(im.height, b / S))]), found: true }
}

async function finishBoard(o, W, H, kind, mode, found, quad, onStep) {
  const N = W * H, ch = [0, 1, 2].map((c) => { const a = new Float32Array(N); for (let i = 0; i < N; i++) a[i] = o[i * 4 + c]; return a })
  const out = [new Float32Array(N), new Float32Array(N), new Float32Array(N)] // 0..1
  const lumOf = (r, g, b) => 0.3 * r + 0.59 * g + 0.11 * b
  if (kind === 'blackboard') {
    onStep?.('Turning chalk into dark ink on white (saves ink)'); await tick()
    const L0 = new Float32Array(N); for (let i = 0; i < N; i++) L0[i] = lumOf(ch[0][i], ch[1][i], ch[2][i])
    const L = boxSmooth(L0, W, H, 1) // chalk is grainy: join the dots first
    const K = Math.round(W / 70)
    const bg = boxSmooth(filter2(filter2(L, W, H, K, Math.min), W, H, K, Math.max), W, H, 6)
    const bgc = ch.map((a) => boxSmooth(filter2(filter2(a, W, H, K, Math.min), W, H, K, Math.max), W, H, 6))
    const chalk = new Float32Array(N); for (let i = 0; i < N; i++) chalk[i] = Math.max(0, L[i] - bg[i])
    const srt = Float32Array.from(chalk).sort(), top = Math.max(25, srt[Math.floor(N * 0.995)])
    for (let i = 0; i < N; i++) {
      let a = Math.min(1, chalk[i] / (top * 0.55)); a = a < 0.18 ? 0 : Math.pow((a - 0.18) / 0.82, 0.8)
      const dc = [0, 1, 2].map((c) => Math.max(0, ch[c][i] - bgc[c][i])), mx = Math.max(...dc, 1e-3)
      const colourful = mode !== 'bw' && (mx - Math.min(...dc)) / mx > 0.32 && a > 0.2
      for (let c = 0; c < 3; c++) { const ink = colourful ? 0.55 * dc[c] / mx : 0.08; out[c][i] = 1 - a * (1 - ink) }
    }
  } else {
    onStep?.(kind === 'slide' ? 'Removing glare and screen lines' : 'Removing glare and reflections'); await tick()
    const src = kind === 'slide' ? ch.map((a) => boxSmooth(a, W, H, 1)) : ch // soften the screen's moire first
    const K = Math.round(W / (kind === 'slide' ? 22 : 45))
    const bgc = src.map((a) => boxSmooth(filter2(filter2(a, W, H, K, Math.max), W, H, K, Math.min), W, H, 8))
    for (let i = 0; i < N; i++) {
      const n = [0, 1, 2].map((c) => Math.min(1.15, src[c][i] / Math.max(30, bgc[c][i])))
      const l = lumOf(n[0], n[1], n[2])
      if (kind === 'slide') {
        // levels + a little more colour; the slide's own colours stay
        for (let c = 0; c < 3; c++) {
          let v = l + (n[c] - l) * 1.35
          v = Math.max(0, Math.min(1, (v - 0.1) / 0.84))
          out[c][i] = mode === 'bw' ? 0 : Math.pow(v, 1.12)
        }
        if (mode === 'bw') { const v = Math.pow(Math.max(0, Math.min(1, (l - 0.1) / 0.84)), 1.12); out[0][i] = out[1][i] = out[2][i] = v }
      } else {
        const chroma = Math.max(...n) - Math.min(...n)
        const a = l > 0.86 ? 0 : Math.min(1, Math.pow((0.86 - l) / 0.5, 0.75)) // marker strength
        if (mode !== 'bw' && chroma > 0.08) { const mx = Math.max(...n, 1e-3); for (let c = 0; c < 3; c++) { const ink = Math.min(1, Math.max(0, (n[c] - Math.min(...n)) / mx)) * 0.7; out[c][i] = 1 - a * (1 - ink) } }
        else for (let c = 0; c < 3; c++) out[c][i] = 1 - a * 0.92
      }
    }
  }
  onStep?.(kind === 'slide' ? 'Sharpening text' : 'Making the writing bold and clear'); await tick()
  const fin = kind === 'slide'
    ? out.map((a) => { const b = boxSmooth(a, W, H, 2); const r = new Float32Array(N); for (let i = 0; i < N; i++) r[i] = a[i] + 0.7 * (a[i] - b[i]); return r })
    : out.map((a) => filter2(a, W, H, 1, Math.min)) // thicker strokes
  if (kind !== 'slide') { const b = Math.round(W * 0.014); for (let y = 0; y < H; y++) for (let x2 = 0; x2 < W; x2++) if (x2 < b || y < b || x2 >= W - b || y >= H - b) for (let c = 0; c < 3; c++) fin[c][y * W + x2] = 1 } // no frame edges
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H
  const x = cv.getContext('2d'), id = x.createImageData(W, H), f = id.data
  for (let i = 0; i < N; i++) { for (let c = 0; c < 3; c++) f[i * 4 + c] = Math.max(0, Math.min(255, fin[c][i] * 255)); f[i * 4 + 3] = 255 }
  x.putImageData(id, 0, 0)
  return { src: cv.toDataURL('image/jpeg', 0.9), width: W, height: H, found, corners: quad, kind }
}

// Bent and folded pages make text lines wave up and down across the page. Cut the page into
// vertical strips, find how far each strip's lines sit above or below its neighbour's (by
// lining up their ink profiles), and return a smooth vertical-shift field that flattens them.
function lineField(N, W, H) {
  const S = 22, sw = Math.floor(W / S), STEP = 90, WIN = 160, R = 12
  const ink = new Float32Array(W * H)
  for (let j = 0; j < W * H; j++) { const l = 0.3 * N[0][j] + 0.59 * N[1][j] + 0.11 * N[2][j]; ink[j] = l < 0.72 ? 0.72 - l : 0 }
  const prof = []
  for (let s = 0; s < S; s++) {
    const p = new Float32Array(H)
    for (let y = 0; y < H; y++) { let t = 0; for (let x = s * sw; x < (s + 1) * sw; x++) t += ink[y * W + x]; p[y] = t }
    const q = new Float32Array(H)
    for (let y = 0; y < H; y++) { let t = 0, n = 0; for (let k = -2; k <= 2; k++) if (y + k >= 0 && y + k < H) { t += p[y + k]; n++ } q[y] = t / n }
    prof.push(q)
  }
  const B = Math.ceil(H / STEP) + 1
  const D = [] // D[s][b]: shift from strip s to s+1 at band b
  for (let s = 0; s < S - 1; s++) {
    const a = prof[s], c = prof[s + 1], row = new Float32Array(B).fill(NaN)
    for (let b = 0; b < B; b++) {
      const yc = b * STEP, y0 = Math.max(R, yc - WIN), y1 = Math.min(H - R - 1, yc + WIN)
      if (y1 - y0 < 40) continue
      let ea = 0, ec = 0
      for (let y = y0; y < y1; y++) { ea += a[y] * a[y]; ec += c[y] * c[y] }
      if (ea < 40 || ec < 40) continue
      const sc = []
      for (let d = -R; d <= R; d++) { let t = 0; for (let y = y0; y < y1; y++) t += a[y] * c[y + d]; sc.push(t) }
      let bi = 0; for (let k = 1; k < sc.length; k++) if (sc[k] > sc[bi]) bi = k
      const mean = sc.reduce((x, y) => x + y, 0) / sc.length
      if (sc[bi] < mean * 1.15 || bi === 0 || bi === sc.length - 1) continue
      const l = sc[bi - 1], m = sc[bi], r = sc[bi + 1], den = l - 2 * m + r
      row[b] = bi - R + (den < 0 ? (0.5 * (l - r)) / den : 0)
    }
    // fill gaps (blank areas) from the nearest good bands, then smooth
    const good = []; for (let b = 0; b < B; b++) if (!Number.isNaN(row[b])) good.push(b)
    for (let b = 0; b < B; b++) if (Number.isNaN(row[b])) {
      if (!good.length) { row[b] = 0; continue }
      let lo = -1, hi = -1; for (const g of good) { if (g < b) lo = g; else if (hi < 0) hi = g }
      row[b] = lo < 0 ? row[hi] : hi < 0 ? row[lo] : row[lo] + ((row[hi] - row[lo]) * (b - lo)) / (hi - lo)
    }
    const sm = new Float32Array(B)
    for (let b = 0; b < B; b++) { const v = [row[Math.max(0, b - 1)], row[b], row[Math.min(B - 1, b + 1)]].sort((x, y) => x - y); sm[b] = v[1] }
    D.push(sm)
  }
  // also smooth each band across neighbouring strip pairs
  for (let b = 0; b < B; b++) {
    const v = D.map((r) => r[b])
    for (let s = 0; s < S - 1; s++) D[s][b] = (v[Math.max(0, s - 1)] + 2 * v[s] + v[Math.min(S - 2, s + 1)]) / 4
  }
  const C = S >> 1, OFF = Array.from({ length: S }, () => new Float32Array(B))
  for (let s = C + 1; s < S; s++) for (let b = 0; b < B; b++) OFF[s][b] = OFF[s - 1][b] + D[s - 1][b]
  for (let s = C - 1; s >= 0; s--) for (let b = 0; b < B; b++) OFF[s][b] = OFF[s + 1][b] - D[s][b]
  return (x, y) => {
    let u = x / sw - 0.5; if (u < 0) u = 0; if (u > S - 1) u = S - 1
    let v = y / STEP; if (v > B - 1) v = B - 1
    const s0 = Math.min(S - 2, u | 0), b0 = Math.min(B - 2, v | 0), au = u - s0, av = v - b0
    return (OFF[s0][b0] * (1 - au) + OFF[s0 + 1][b0] * au) * (1 - av) + (OFF[s0][b0 + 1] * (1 - au) + OFF[s0 + 1][b0 + 1] * au) * av
  }
}

// Find each text line / table rule, measure where its ink sits in narrow columns, fit a smooth
// cubic through those points and return the shift that puts the whole line on one level row.
function baselineField(L, W, H) {
  const ink = new Float32Array(W * H)
  for (let j = 0; j < W * H; j++) ink[j] = L[j] < 0.6 ? 0.6 - L[j] : 0
  const x0 = Math.round(W * 0.03), x1 = Math.round(W * 0.97)
  // letters only: drop long horizontal strokes (pen underlines, table rules) so they don't pose as baselines
  const lt = new Float32Array(ink)
  for (let y = 0; y < H; y++) {
    let st = -1
    for (let x = 0; x <= W; x++) {
      const on = x < W && ink[y * W + x] > 0.12
      if (on && st < 0) st = x
      if (!on && st >= 0) { if (x - st > 22) for (let q = st; q < x; q++) lt[y * W + q] = 0; st = -1 }
    }
  }
  const R = new Float32Array(H)
  for (let y = 0; y < H; y++) { let t = 0; for (let x = x0; x < x1; x++) t += ink[y * W + x]; R[y] = t }
  const Rs = new Float32Array(H)
  for (let y = 0; y < H; y++) { let t = 0, n = 0; for (let k = -1; k <= 1; k++) if (y + k >= 0 && y + k < H) { t += R[y + k]; n++ } Rs[y] = t / n }
  const pos = [...Rs].filter((v) => v > 0.5).sort((a, b) => a - b)
  const thr = Math.max(1.5, (pos[Math.floor(pos.length * 0.5)] || 0) * 0.25)
  const bands = []
  for (let y = 0; y < H;) {
    if (Rs[y] <= thr) { y++; continue }
    let e = y; while (e < H && Rs[e] > thr) e++
    if (e - y >= 3 && e - y <= 70) bands.push([Math.max(0, y - 2), Math.min(H - 1, e + 2)])
    y = e
  }
  const SW = 30, lines = []
  for (const [b0, b1] of bands) {
    const pts = []
    // baseline per narrow column: lowest row that still has a good share of the ink
    // (letters sit on it; the thin tails of g, p, y are ignored)
    const rows = new Float32Array(b1 - b0 + 1)
    for (let sx = x0; sx + SW <= x1; sx += 12) {
      let wsum = 0, mx = 0
      for (let y = b0; y <= b1; y++) { let t = 0; for (let x = sx; x < sx + SW; x++) t += lt[y * W + x]; rows[y - b0] = t; wsum += t; if (t > mx) mx = t }
      if (wsum < SW * 0.15) continue
      let bl = b1 - b0; while (bl > 0 && rows[bl] < mx * 0.3) bl--
      // sub-pixel: where the ink profile falls through 30% just below bl
      const fr = bl + 1 <= b1 - b0 ? (rows[bl] - mx * 0.3) / Math.max(1e-6, rows[bl] - rows[bl + 1]) : 0
      pts.push([sx + SW / 2, b0 + bl + Math.max(0, Math.min(1, fr)), wsum])
    }
    if (pts.length < 10) continue
    const span = pts[pts.length - 1][0] - pts[0][0]
    if (span < W * 0.25) continue
    let gap = 0; for (let k = 1; k < pts.length; k++) gap = Math.max(gap, pts[k][0] - pts[k - 1][0])
    if (gap > W * 0.15) continue // words far apart (a form line like "ID: ... Section:"): too gappy to trust
    // weighted cubic fit, twice with outliers down-weighted
    const xm = (pts[0][0] + pts[pts.length - 1][0]) / 2, xs = span / 2
    let coef = null
    for (let it = 0; it < 3; it++) {
      const A = Array.from({ length: 4 }, () => new Float64Array(5))
      for (const [px, py, pw0] of pts) {
        const u = (px - xm) / xs, bv = [1, u, u * u, u * u * u]
        let pw = Math.sqrt(pw0)
        if (coef) { const r = py - (coef[0] + coef[1] * u + coef[2] * u * u + coef[3] * u * u * u); pw *= 1 / (1 + (r / 3) ** 2) }
        for (let i = 0; i < 4; i++) { for (let k = 0; k < 4; k++) A[i][k] += pw * bv[i] * bv[k]; A[i][4] += pw * bv[i] * py }
      }
      coef = solve4(A)
      if (!coef) break
    }
    if (!coef) continue
    const fc = (x) => { let u = (x - xm) / xs; u = Math.max(-1, Math.min(1, u)); return coef[0] + coef[1] * u + coef[2] * u * u + coef[3] * u * u * u }
    // local bumps the cubic can't follow (sharp fold): smoothed residuals of the column points
    const r0 = pts.map(([px, py]) => py - fc(px))
    const res = pts.map(([px, , pw], k) => { const v = r0.slice(Math.max(0, k - 2), k + 3).sort((p, q) => p - q); return [px, Math.max(-12, Math.min(12, v[v.length >> 1])), pw] })
    const f = (x) => {
      let t = 0, wt = 0
      for (const [px, r, pw] of res) { const d = (x - px) / 16; if (d > -3 && d < 3) { const k = pw * Math.exp(-0.5 * d * d); t += k * r; wt += k } }
      return fc(x) + (wt > 1e-6 ? (t / wt) * Math.min(1, wt / 20) : 0)
    }
    let tgt = 0; for (let k = 0; k <= 20; k++) tgt += f(xm + xs * (k / 10 - 1)); tgt /= 21
    let bad = false; for (let k = 0; k <= 20; k++) if (Math.abs(fc(xm + xs * (k / 10 - 1)) - tgt) > 18) bad = true
    const med = r0.map(Math.abs).sort((p, q) => p - q)[r0.length >> 1]
    if (!bad && med < 2.5) lines.push({ y: tgt, f, fc })
  }
  lines.sort((a, b) => a.y - b.y)
  if (!lines.length) return () => 0
  // a fold bends every line at the same place; an underline or tick only affects one line.
  // So the local (non-cubic) part of each line is replaced by the median over its neighbours.
  const GX = 64, gx = W / (GX - 1)
  const loc = lines.map((l) => Float32Array.from({ length: GX }, (_, i) => l.f(i * gx) - l.fc(i * gx)))
  const tab = lines.map((l, k) => Float32Array.from({ length: GX }, (_, i) => {
    const v = []; for (let q = Math.max(0, k - 2); q <= Math.min(lines.length - 1, k + 2); q++) v.push(loc[q][i])
    v.sort((p, r) => p - r)
    return l.fc(i * gx) - l.y + v[v.length >> 1]
  }))
  const at = (k, x) => { const u = x / gx, i = Math.min(GX - 2, Math.max(0, u | 0)), a = u - i; return tab[k][i] * (1 - a) + tab[k][i + 1] * a }
  return (x, y) => {
    if (y <= lines[0].y) return at(0, x)
    const n = lines.length
    if (y >= lines[n - 1].y) return at(n - 1, x)
    let lo = 0, hi = n - 1
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (lines[m].y <= y) lo = m; else hi = m }
    const a = (y - lines[lo].y) / (lines[hi].y - lines[lo].y)
    return at(lo, x) * (1 - a) + at(hi, x) * a
  }
}
function solve4(A) {
  const n = 4
  for (let c = 0; c < n; c++) {
    let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r
    if (Math.abs(A[p][c]) < 1e-9) return null
    ;[A[c], A[p]] = [A[p], A[c]]
    for (let r = 0; r < n; r++) if (r !== c) { const k = A[r][c] / A[c][c]; for (let q = c; q <= n; q++) A[r][q] -= k * A[c][q] }
  }
  return [0, 1, 2, 3].map((i) => A[i][4] / A[i][i])
}
