import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import { I } from './ui'

// The shop's guest Wi-Fi, so customers with no mobile data can still send files in the shop.
export const guestWifi = (shop) => shop.guestWifi || { on: true, ssid: `${(shop.name || 'Shop').split(' ')[0]}-Guest`, pass: 'print' + String(shop.id || '1').replace(/\D/g, '').padStart(4, '2').slice(-4), demo: true }
const esc = (s) => String(s).replace(/([\;,:"])/g, '\\$1')
export const wifiQrText = (w) => `WIFI:T:WPA;S:${esc(w.ssid)};P:${esc(w.pass)};;`

export function WifiQr({ wifi, size = 180 }) {
  const [src, setSrc] = useState('')
  useEffect(() => { QRCode.toDataURL(wifiQrText(wifi), { margin: 1, width: size * 2 }).then(setSrc).catch(() => setSrc('')) }, [wifi, size])
  return src ? <img className="wifi-qr" src={src} width={size} height={size} alt={`Wi-Fi QR code for ${wifi.ssid}`} /> : <div className="wifi-qr" style={{ width: size, height: size }} />
}

// customer side: "No mobile data? Join the shop's Wi-Fi"
export function NoDataHelp({ shop, t = (x) => x }) {
  const [open, setOpen] = useState(false)
  const w = guestWifi(shop)
  if (!w.on) return null
  return (
    <div className="card flat nodata">
      <button className="nodata-head" onClick={() => setOpen(!open)}>
        <I n="wifi" s={16} /> <span className="grow">{t('No mobile data? Use the shop’s free Wi-Fi')}</span><span className="tiny muted">{open ? '–' : '+'}</span>
      </button>
      {open && (
        <div className="nodata-body">
          <p className="tiny">{t('When you are in the shop, scan the Wi-Fi QR code on the counter with your camera, or join this network:')}</p>
          <dl className="kv"><dt>{t('Wi-Fi name')}</dt><dd><b>{w.ssid}</b></dd><dt>{t('Password')}</dt><dd><b>{w.pass}</b></dd></dl>
          <p className="tiny muted">{t('Then send your file in ZeroQueue as usual. It goes from your phone to the shopkeeper’s phone over the shop’s Wi-Fi.')}{w.demo ? ' ' + t('(Demo network details.)') : ''}</p>
        </div>
      )}
    </div>
  )
}
