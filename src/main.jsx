import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/unbounded/500.css'
import '@fontsource/unbounded/600.css'
import './styles.css'
import App from './App.jsx'

createRoot(document.getElementById('root')).render(<StrictMode><App /></StrictMode>)

/* global __BUILD__ */
// If a newer version has been deployed, reload once so nobody is stuck on an old cached build.
const checkVersion = async () => {
  try {
    const r = await fetch('./version.json?t=' + Date.now(), { cache: 'no-store' })
    if (!r.ok) return
    const { build } = await r.json()
    if (build && build !== __BUILD__ && sessionStorage.getItem('zq-reloaded') !== build) {
      sessionStorage.setItem('zq-reloaded', build)
      location.reload()
    }
  } catch { /* offline or dev server */ }
}
checkVersion()
setInterval(checkVersion, 60000)
document.addEventListener('visibilitychange', () => { if (!document.hidden) checkVersion() })
{
  const app = new URLSearchParams(location.search).get('app')
  const link = document.createElement('link'); link.rel = 'manifest'
  link.href = app === 'shop' ? './manifest-shop.webmanifest' : './manifest-customer.webmanifest'
  document.head.appendChild(link)
}
const tag = document.createElement('div')
tag.className = 'build-tag'
tag.textContent = 'v ' + __BUILD__
document.body.appendChild(tag)
