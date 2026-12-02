// File checks that run in the browser. Page counting, colour detection, blank-page and
// edge checks are classic pixel analysis of each page rendered with pdf.js (no AI model).
// Naming and settings suggestions are simple rules; a later build may use an AI model.
let pdfjsP = null
function loadPdfjs() {
  pdfjsP ||= Promise.all([import('pdfjs-dist'), import('pdfjs-dist/build/pdf.worker.min.mjs?url')]).then(([m, w]) => {
    m.GlobalWorkerOptions.workerSrc = w.default
    return m
  })
  return pdfjsP
}

const MAX_RENDER = 40

const docCache = new Map()
export async function renderPdfPage(key, blob, pageNo, width) {
  const pdfjs = await loadPdfjs()
  if (!docCache.has(key)) docCache.set(key, pdfjs.getDocument({ data: await blob.arrayBuffer() }).promise)
  const doc = await docCache.get(key)
  const page = await doc.getPage(pageNo)
  const v1 = page.getViewport({ scale: 1 })
  const vp = page.getViewport({ scale: width / v1.width })
  const c = document.createElement('canvas'); c.width = Math.ceil(vp.width); c.height = Math.ceil(vp.height)
  const ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height)
  await page.render({ canvasContext: ctx, viewport: vp, canvas: c }).promise
  return c.toDataURL('image/png')
}

function pixelStats(ctx, w, h) {
  const { data } = ctx.getImageData(0, 0, w, h)
  let ink = 0, colour = 0, edgeInk = 0
  const mx = Math.round(w * 0.025), my = Math.round(h * 0.02)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4
    const r = data[i], g = data[i + 1], b = data[i + 2]
    const max = Math.max(r, g, b), min = Math.min(r, g, b)
    if (max < 235) {
      ink++
      if (x < mx || x >= w - mx || y < my || y >= h - my) edgeInk++
    }
    if (max - min > 40 && max > 40) colour++
  }
  const n = w * h
  return { ink: ink / n, colour: colour / n, edge: edgeInk / n }
}

export function thumbFromCanvas(canvas, max = 220) {
  const s = Math.min(1, max / Math.max(canvas.width, canvas.height))
  const c = document.createElement('canvas')
  c.width = Math.round(canvas.width * s); c.height = Math.round(canvas.height * s)
  c.getContext('2d').drawImage(canvas, 0, 0, c.width, c.height)
  return c.toDataURL('image/jpeg', 0.72)
}

async function analysePdf(buf, onStep) {
  const pdfjs = await loadPdfjs()
  const doc = await pdfjs.getDocument({ data: buf }).promise
  const pages = doc.numPages
  const colorList = [], blankList = [], edgeList = []
  let thumb = null, text = ''
  const pageThumbs = []
  const meta = await doc.getMetadata().catch(() => null)
  const title = meta?.info?.Title || ''
  for (let p = 1; p <= Math.min(pages, MAX_RENDER); p++) {
    onStep?.(`Checking page ${p} of ${pages}`)
    const page = await doc.getPage(p)
    const vp = page.getViewport({ scale: p === 1 ? 0.6 : 0.35 })
    const c = document.createElement('canvas')
    c.width = Math.ceil(vp.width); c.height = Math.ceil(vp.height)
    const ctx = c.getContext('2d', { willReadFrequently: true })
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height)
    await page.render({ canvasContext: ctx, viewport: vp, canvas: c }).promise
    const st = pixelStats(ctx, c.width, c.height)
    pageThumbs.push(thumbFromCanvas(c, 170))
    if (st.colour > 0.004) colorList.push(p)
    if (st.ink < 0.0015) blankList.push(p)
    else if (st.edge > 0.002) edgeList.push(p)
    if (p === 1) {
      thumb = thumbFromCanvas(c)
      const tc = await page.getTextContent().catch(() => null)
      text = tc ? tc.items.map((i) => i.str).join(' ') : ''
    }
  }
  return { pages, colorPages: colorList, blankPages: blankList, edgePages: edgeList, thumb, pageThumbs, text: title + ' ' + text, title, exact: pages <= MAX_RENDER }
}

function loadImage(src) {
  return new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = src })
}

export async function analyseImageSrc(src) {
  const im = await loadImage(src)
  const c = document.createElement('canvas')
  const s = Math.min(1, 500 / Math.max(im.width, im.height))
  c.width = Math.round(im.width * s); c.height = Math.round(im.height * s)
  const ctx = c.getContext('2d', { willReadFrequently: true })
  ctx.drawImage(im, 0, 0, c.width, c.height)
  const st = pixelStats(ctx, c.width, c.height)
  return {
    pages: 1, colorPages: st.colour > 0.01 ? [1] : [], blankPages: st.ink < 0.0015 ? [1] : [], edgePages: [],
    thumb: thumbFromCanvas(c), preview: thumbFromCanvas(c, 700), pageThumbs: [thumbFromCanvas(c, 170)], width: im.width, height: im.height, lowRes: Math.min(im.width, im.height) < 900, text: '',
  }
}

const CATS = [
  { cat: 'Certificates', re: /certificate|সনদ|marksheet|transcript|testimonial/i, name: 'Certificate' },
  { cat: 'ID & personal', re: /national id|\bnid\b|passport|birth registration|জাতীয় পরিচয়/i, name: 'ID document' },
  { cat: 'Medical', re: /medical|prescription|patient|diagnos|hospital|report of/i, name: 'Medical report' },
  { cat: 'Bank & bills', re: /bank|statement|invoice|bill|receipt/i, name: 'Bank papers' },
  { cat: 'CVs', re: /curriculum vitae|\bcv\b|resume|objective/i, name: 'CV' },
  { cat: 'Study', re: /chapter|assignment|quiz|lab report|notes|lecture|exam|biology|physics|chemistry|math/i, name: 'Study notes' },
]

function titleCase(s) { return s.replace(/\s+/g, ' ').trim().replace(/\b\w/g, (m) => m.toUpperCase()) }

export function smartName(fileName, text, kind) {
  const hay = `${fileName} ${text}`
  const hit = CATS.find((c) => c.re.test(hay))
  let name = hit?.name || (kind === 'image' ? 'Photo' : 'Document')
  const head = (text || '').split(/\s{2,}|\n/).map((x) => x.trim()).find((x) => x.length > 6 && x.length < 70)
  if (head) name = titleCase(head.replace(/[:|].*$/, '').slice(0, 48))
  if (hit?.cat === 'Study') {
    const m = hay.match(/(biology|physics|chemistry|math\w*|english|bangla)[^.]{0,20}?chapter\s*(\d+)/i)
    if (m) name = `${titleCase(m[1])} chapter ${m[2]} notes`
  }
  return { aiName: name, category: hit?.cat || (kind === 'image' ? 'Photos' : 'Documents') }
}

export async function analyseFile(file, onStep) {
  const ext = (file.name.split('.').pop() || '').toLowerCase()
  onStep?.('Reading file')
  if (ext === 'pdf' || file.type === 'application/pdf') {
    const r = await analysePdf(await file.arrayBuffer(), onStep)
    return { ...r, type: 'PDF', ...smartName(file.name, r.text, 'pdf') }
  }
  if (file.type.startsWith('image/')) {
    const src = await new Promise((res) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.readAsDataURL(file) })
    onStep?.('Checking resolution and colour')
    const r = await analyseImageSrc(src)
    return { ...r, type: ext.toUpperCase() || 'Image', ...smartName(file.name, '', 'image') }
  }
  // Office files: a real build converts to PDF on the server and counts exactly.
  onStep?.('Estimating pages (office file)')
  await new Promise((r) => setTimeout(r, 500))
  const pages = Math.max(1, Math.round(file.size / (ext.startsWith('ppt') ? 60000 : 22000)))
  return {
    pages, colorPages: ext.startsWith('ppt') ? Array.from({ length: pages }, (_, i) => i + 1) : [], blankPages: [], edgePages: [],
    thumb: null, type: ext.toUpperCase(), estimated: true, ...smartName(file.name, '', 'doc'),
  }
}

export function warningsFor(a) {
  const w = []
  if (a.blankPages?.length) w.push({ tone: 'amber', text: `Page ${a.blankPages.join(', ')} ${a.blankPages.length > 1 ? 'are' : 'is'} blank. Skip ${a.blankPages.length > 1 ? 'them' : 'it'}?`, fix: 'skipBlank' })
  if (a.edgePages?.length) w.push({ tone: 'amber', text: `Content is very close to the edge on page ${a.edgePages.slice(0, 4).join(', ')}. It may get cut off.` })
  if (a.lowRes && !a.useEnhanced) w.push({ tone: 'red', text: `Low resolution (${a.width}×${a.height}). It may print blurry.` })
  if (a.estimated) w.push({ tone: 'blue', text: 'Page count is an estimate for office files. The shop confirms the exact count in the summary.' })
  return w
}

export function suggestSettings(a) {
  const s = { color: a.colorPages?.length ? 'color' : 'bw', sides: 'single', copies: 1, paper: 'A4', quality: 'normal', skipBlank: false }
  const tips = []
  if (a.category === 'Certificates') { s.quality = 'certificate'; tips.push('Looks like a certificate, so certificate quality paper is suggested.') }
  if (a.category === 'Photos' && !a.lowRes) { s.quality = 'photo'; tips.push('Photo paper is suggested for a photo.') }
  if (a.pages >= 8) { s.sides = 'double'; tips.push(`${a.pages} pages, so double-sided saves paper and money.`) }
  if (a.colorPages?.length && a.colorPages.length < a.pages && a.category === 'Study') {
    tips.push(`Only ${a.colorPages.length} of ${a.pages} pages have colour. In colour mode you pay colour rates for just those pages.`)
  }
  if (!a.colorPages?.length) tips.push('No colour found, so B/W is selected.')
  return { settings: s, tips }
}

export function pagesToPrint(a, st) {
  const all = Array.from({ length: a.pages }, (_, i) => i + 1)
  let list = all
  if (st.from || st.to) list = all.filter((p) => p >= (st.from || 1) && p <= (st.to || a.pages))
  if (st.skipBlank) list = list.filter((p) => !(a.blankPages || []).includes(p))
  return list
}

export function quote(a, st, rates) {
  const pages = pagesToPrint(a, st)
  const copies = Math.max(1, st.copies || 1)
  const lines = []
  let total = 0
  const add = (label, qty, rate) => { if (qty > 0) { lines.push({ label, qty, rate, amount: qty * rate }); total += qty * rate } }
  if (st.quality === 'passport' || st.quality === 'stamp') {
    add(st.quality === 'passport' ? 'Passport photo set (4)' : 'Stamp photo set (8)', copies, rates[st.quality])
  } else if (st.quality === 'photo') {
    add('Photo paper page', pages.length * copies, rates.photo)
  } else if (st.quality === 'certificate') {
    add('Certificate quality page', pages.length * copies, rates.certificate)
  } else {
    const dbl = st.sides === 'double'
    const colorN = st.color === 'color' ? pages.filter((p) => (a.colorPages || []).includes(p)).length : 0
    const bwN = pages.length - colorN
    add(`B/W ${dbl ? 'side' : 'page'}`, bwN * copies, dbl ? rates.bwDouble : rates.bw)
    add(`Colour ${dbl ? 'side' : 'page'}`, colorN * copies, dbl ? rates.colorDouble : rates.color)
  }
  if (st.paper === 'Legal') add('Legal paper extra', pages.length * copies, rates.legalExtra)
  const sheets = st.sides === 'double' ? Math.ceil(pages.length / 2) * copies : pages.length * copies
  return { lines, total: Math.round(total * 100) / 100, pages: pages.length, sheets, copies }
}

export function settingsText(st) {
  const q = { normal: '', certificate: ' · certificate paper', photo: ' · photo paper', passport: ' · passport size', stamp: ' · stamp size' }[st.quality]
  const range = st.from || st.to ? ` · pages ${st.from || 1}–${st.to || 'end'}` : ''
  return `${st.color === 'color' ? 'Colour' : 'B/W'} · ${st.sides === 'double' ? 'Double-sided' : 'Single-sided'} · ${st.copies} cop${st.copies > 1 ? 'ies' : 'y'} · ${st.paper}${q}${range}${st.skipBlank ? ' · blank pages skipped' : ''}${st.enhanced ? ' · photo print-matched' : ''}`
}
