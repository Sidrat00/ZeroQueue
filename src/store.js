import { useSyncExternalStore } from 'react'

const KEY = 'zq-demo-v2'
const DAY = 24 * 60 * 60 * 1000

export const SHOP_ID = 's1' // the shop whose app is shown on the right phone

const baseRates = {
  bw: 3, color: 10, bwDouble: 2.5, colorDouble: 9,
  certificate: 25, photo: 40, passport: 60, stamp: 40, legalExtra: 1,
}

function seed() {
  const now = Date.now()
  const t = (h, m) => { const d = new Date(now); d.setHours(h, m, 0, 0); return d.getTime() }
  const shops = [
    { id: 's1', name: 'Rahman Photocopy & Computer', area: 'Merul Badda', address: 'Sample address, Merul Badda, Dhaka', phone: '01700-000101', bkash: '01700-000101', rating: 4.8, ratings: 126, open: true, x: 58, y: 44, rates: { ...baseRates }, printer: 'HP LaserJet P1102w (Wi-Fi)', printerIp: '192.168.0.23' },
    { id: 's2', name: 'Campus Print Point', area: 'Aftabnagar', address: 'Sample address, Aftabnagar, Dhaka', phone: '01700-000102', bkash: '01700-000102', rating: 4.5, ratings: 88, open: true, x: 78, y: 62, rates: { ...baseRates, bw: 2.5, color: 12 } },
    { id: 's3', name: 'Nazma Stationery', area: 'Middle Badda', address: 'Sample address, Middle Badda, Dhaka', phone: '01700-000103', bkash: '01700-000103', rating: 4.6, ratings: 41, open: false, x: 30, y: 30, rates: { ...baseRates } },
    { id: 's4', name: 'Alpha Copy Centre', area: 'Rampura', address: 'Sample address, Rampura, Dhaka', phone: '01700-000104', bkash: '01700-000104', rating: 2.9, ratings: 37, open: true, x: 22, y: 70, rates: { ...baseRates, bw: 4 } },
  ]
  const mk = (id, name, phone, file, settings, price, status, created, extra = {}) => ({
    id, code: id.slice(-4).toUpperCase(), shopId: 's1', customer: { name, phone }, file, settings, price, status,
    createdAt: created, log: [{ t: created, label: 'Sent by customer' }], ...extra,
  })
  const jobs = [
    mk('j-0091', 'Tanjila', '01700-000455', { name: 'Admit card', type: 'PDF', pages: 1, colorPages: 0 },
      { color: 'bw', sides: 'single', copies: 2, paper: 'A4', quality: 'normal' }, 6, 'paid', t(9, 12),
      { printedAt: t(9, 20), paidAt: t(9, 24), payment: 'cash', fileExpiresAt: t(9, 20) + DAY, ledgerOnly: true }),
    mk('j-0092', 'Mahin', '01700-000318', { name: 'Physics lab report', type: 'PDF', pages: 14, colorPages: 2 },
      { color: 'bw', sides: 'double', copies: 1, paper: 'A4', quality: 'normal' }, 35, 'paid', t(10, 2),
      { printedAt: t(10, 9), paidAt: t(10, 15), payment: 'bkash', txn: '9BK7Q2LX1M', fileExpiresAt: t(10, 9) + DAY, ledgerOnly: true }),
    mk('j-0093', 'Rafi', '01700-000902', { name: 'Bank statement (3 months)', type: 'PDF', pages: 6, colorPages: 0 },
      { color: 'bw', sides: 'single', copies: 1, paper: 'A4', quality: 'normal' }, 18, 'sent', now - 4 * 60000),
  ]
  const closedDays = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(now - (i + 1) * DAY)
    const jobsN = [31, 27, 40, 22, 35, 29][i]
    const cash = [412, 366, 590, 280, 455, 371][i]
    const bkash = [238, 190, 305, 150, 260, 214][i]
    return { date: d.toDateString(), jobs: jobsN, cash, bkash }
  })
  return {
    user: null,
    shops,
    knownShops: [],
    blocked: [],
    files: [],
    jobs,
    closedDays,
    ledgerDay: new Date(now).toDateString(),
    clockOffset: 0,
    sms: null,
    connections: [],
    nextJob: 94,
  }
}

function load() {
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.shops) return { ...s, sms: null, shopSms: null } } catch { /* ignore */ }
  return seed()
}

let state = load()
const listeners = new Set()
const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(KEY) : null

function emit() { listeners.forEach((l) => l()) }

function persist() {
  try { localStorage.setItem(KEY, JSON.stringify(state)) } catch { /* quota: keep in memory */ }
  channel?.postMessage('sync')
}

if (channel) channel.onmessage = () => { state = load(); emit() }

export function getState() { return state }
export function setState(fn) {
  state = typeof fn === 'function' ? { ...state, ...fn(state) } : { ...state, ...fn }
  persist(); emit()
}
export function resetDemo() { state = seed(); persist(); emit() }
export function useStore(sel = (s) => s) {
  return sel(useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l) }, () => state))
}

export const now = () => Date.now() + (state.clockOffset || 0)
export { DAY }

// ---------- helpers ----------
export const maskPhone = (p = '') => '••• ' + p.replace(/\D/g, '').slice(-3)
export const taka = (n) => '৳' + (Math.round(n * 100) / 100).toLocaleString('en-IN')
export const fmtTime = (t) => new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
export const fmtDate = (t) => new Date(t).toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' })
export const uid = () => Math.random().toString(36).slice(2, 9)

export function updateJob(id, patch, label) {
  setState((s) => ({
    jobs: s.jobs.map((j) => j.id === id
      ? { ...j, ...(typeof patch === 'function' ? patch(j) : patch), log: label ? [...j.log, { t: now(), label }] : j.log }
      : j),
  }))
}

export function fileGone(job) {
  return !!job.fileDeletedAt || (job.fileExpiresAt && now() >= job.fileExpiresAt)
}

export const STATUS = {
  sent: { label: 'Waiting for shop', tone: 'amber' },
  undone: { label: 'Returned by shop', tone: 'red' },
  summary: { label: 'Approve summary', tone: 'blue' },
  approved: { label: 'Approved: pay, then print', tone: 'blue' },
  printed: { label: 'Printed, ready to pay', tone: 'green' },
  paid: { label: 'Done', tone: 'gray' },
  cancelled: { label: 'Cancelled', tone: 'gray' },
}

/* visit connections: customer asks a shop "are you open, am I going the right way?" */
export function endConnections(match, reason = 'done') {
  setState((s) => ({
    connections: (s.connections || []).map((c) => (match(c) && ['pending', 'accepted'].includes(c.status) ? { ...c, status: 'ended', endReason: reason, endedAt: now(), photo: null } : c)),
  }))
}
