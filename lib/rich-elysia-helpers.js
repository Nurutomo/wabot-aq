// [Migrasi richbot 2026-11-30] ESM -> CJS; richbot/src/lib/system/elysia-helpers.js -> lib/rich-elysia-helpers.js.
// [Stage 12 Batch E 2026-11-29] Helper minimal bersama untuk plugin richbot batch ini.
// Menggantikan sebagian kecil ElysiaRuntime asli (bridge.js richbot) yang TIDAK
// tersedia di shim target (plugins-foreign/richbot/src/lib/system/bridge.js
// hanya punya reactTo/sendAlbum/ytdl/fallbackToMp3Buffer/igDownloadAuto).
// - fetchJSON: GET JSON dengan header browser (BMKG menolak tanpa UA).
// - FriendlyError: error yang pesannya aman ditampilkan ke user.
// - guard: membungkus handler richbot dan menyuntikkan `reply`/`example`
//   dari ctx dispatcher target (yang tidak menyediakannya) via m.reply.
// TIDAK ada default export supaya loader tidak menganggap berkas ini plugin.
const BROWSER_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36'
async function fetchJSON(url, opts = {}) {
  const res = await fetch(url, {
    ...opts,
    headers: { 'User-Agent': BROWSER_UA, Accept: 'application/json, text/plain, */*', ...(opts.headers || {}) },
  })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.json()
}
class FriendlyError extends Error {}
function guard(fn) {
  return async (m, ctx = {}) => {
    const reply = (text) => m.reply(text)
    const example = (text) => m.reply(text)
    return fn(m, { ...ctx, reply, example })
  }
}

module.exports = { fetchJSON, FriendlyError, guard }
