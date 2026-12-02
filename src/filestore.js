// Keeps the original uploaded file on this device (IndexedDB) so previews can be drawn sharp.
const DB = 'zq-files', STORE = 'blobs'
function db() {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1)
    r.onupgradeneeded = () => r.result.createObjectStore(STORE)
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error)
  })
}
export async function putBlob(id, blob) {
  try { const d = await db(); await new Promise((res, rej) => { const tx = d.transaction(STORE, 'readwrite'); tx.objectStore(STORE).put(blob, id); tx.oncomplete = res; tx.onerror = () => rej(tx.error) }) } catch { /* preview falls back to thumbnails */ }
}
export async function getBlob(id) {
  try { const d = await db(); return await new Promise((res) => { const r = d.transaction(STORE).objectStore(STORE).get(id); r.onsuccess = () => res(r.result || null); r.onerror = () => res(null) }) } catch { return null }
}
