// On-device photo fix for printing. In the prototype this is classic image processing
// (upscale, unsharp mask, auto levels, colour restore) running in the browser.
// A production build would swap enhancePhoto() for an AI super-resolution model.

function load(src) {
  return new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = src })
}
function canvasOf(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c }

function boxBlur(src, w, h) {
  // two passes of a 3x3 box blur ≈ small gaussian
  let a = src, b = new Uint8ClampedArray(src.length)
  for (let pass = 0; pass < 2; pass++) {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      for (let ch = 0; ch < 3; ch++) {
        let s = 0, n = 0
        for (let dy = -1; dy <= 1; dy++) { const yy = y + dy; if (yy < 0 || yy >= h) continue
          for (let dx = -1; dx <= 1; dx++) { const xx = x + dx; if (xx < 0 || xx >= w) continue; s += a[(yy * w + xx) * 4 + ch]; n++ } }
        b[(y * w + x) * 4 + ch] = s / n
      }
      b[(y * w + x) * 4 + 3] = 255
    }
    const t = a === src ? new Uint8ClampedArray(src.length) : a; a = b; b = t
  }
  return a
}

function levels(d) {
  // per-channel 0.5% / 99.5% stretch
  const lo = [], hi = []
  for (let ch = 0; ch < 3; ch++) {
    const hist = new Uint32Array(256); for (let i = ch; i < d.length; i += 4) hist[d[i]]++
    const total = d.length / 4; let acc = 0, l = 0, h = 255
    for (let v = 0; v < 256; v++) { acc += hist[v]; if (acc > total * 0.005) { l = v; break } }
    acc = 0; for (let v = 255; v >= 0; v--) { acc += hist[v]; if (acc > total * 0.005) { h = v; break } }
    lo.push(l); hi.push(Math.max(h, l + 30))
  }
  return { lo, hi }
}

export async function enhancePhoto(src, maxSide = 1100) {
  const im = await load(src)
  const scale = Math.min(2, maxSide / Math.max(im.width, im.height))
  const w = Math.round(im.width * Math.max(1, scale)), h = Math.round(im.height * Math.max(1, scale))
  const c = canvasOf(w, h), ctx = c.getContext('2d', { willReadFrequently: true })
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(im, 0, 0, w, h)
  const img = ctx.getImageData(0, 0, w, h), d = img.data
  const blur = boxBlur(d, w, h)
  const { lo, hi } = levels(d)
  for (let i = 0; i < d.length; i += 4) {
    let r = d[i], g = d[i + 1], b = d[i + 2]
    // unsharp mask
    r += (r - blur[i]) * 0.9; g += (g - blur[i + 1]) * 0.9; b += (b - blur[i + 2]) * 0.9
    // auto levels
    r = (r - lo[0]) * 255 / (hi[0] - lo[0]); g = (g - lo[1]) * 255 / (hi[1] - lo[1]); b = (b - lo[2]) * 255 / (hi[2] - lo[2])
    // colour restore (saturation) + gentle contrast curve
    const y = 0.299 * r + 0.587 * g + 0.114 * b
    r = y + (r - y) * 1.22; g = y + (g - y) * 1.22; b = y + (b - y) * 1.22
    r = 128 + (r - 128) * 1.06; g = 128 + (g - 128) * 1.06; b = 128 + (b - 128) * 1.06
    d[i] = r; d[i + 1] = g; d[i + 2] = b
  }
  ctx.putImageData(img, 0, 0)
  return { src: c.toDataURL('image/jpeg', 0.86), width: Math.round(im.width * 2), height: Math.round(im.height * 2) }
}

// How a photo tends to come out of a shop printer: less saturated, lifted blacks,
// dimmer whites on plain paper, and soft if the resolution is low.
export async function printLook(src, { soft = 0, paper = 'plain' } = {}, maxSide = 640) {
  const im = await load(src)
  const s = Math.min(1, maxSide / Math.max(im.width, im.height))
  const w = Math.round(im.width * s), h = Math.round(im.height * s)
  const c = canvasOf(w, h), ctx = c.getContext('2d', { willReadFrequently: true })
  if (soft > 0) {
    // low resolution: render small then stretch, like the printer does
    const t = canvasOf(Math.max(8, Math.round(w / (1 + soft))), Math.max(8, Math.round(h / (1 + soft))))
    t.getContext('2d').drawImage(im, 0, 0, t.width, t.height)
    ctx.imageSmoothingEnabled = true; ctx.drawImage(t, 0, 0, w, h)
  } else ctx.drawImage(im, 0, 0, w, h)
  const img = ctx.getImageData(0, 0, w, h), d = img.data
  const sat = paper === 'photo' ? 0.92 : 0.78, lift = paper === 'photo' ? 10 : 22, top = paper === 'photo' ? 0.94 : 0.86
  for (let i = 0; i < d.length; i += 4) {
    let r = d[i], g = d[i + 1], b = d[i + 2]
    const y = 0.299 * r + 0.587 * g + 0.114 * b
    r = y + (r - y) * sat; g = y + (g - y) * sat; b = y + (b - y) * sat
    d[i] = lift + r * top; d[i + 1] = lift + g * top; d[i + 2] = lift - 2 + b * (top - 0.02)
  }
  ctx.putImageData(img, 0, 0)
  return c.toDataURL('image/jpeg', 0.85)
}

export const dpiOnA4 = (w, h) => Math.round(Math.min(Math.max(w, h) / 11.69, Math.min(w, h) / 8.27))
