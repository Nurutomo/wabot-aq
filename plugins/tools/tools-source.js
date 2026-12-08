// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/lumen/plugins/tools/tools-source.js -> plugins/tools/tools-source.js.
// Format sumber: handler.command; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
// Adapter ESM xorizn-bot tools-source.js (ISC), owner-only.
// Perintah: source. Tampilkan source HTML sebuah URL (maks 4000 karakter).
// Adaptasi: @elainaa/tls TIDAK terpasang -> fetch biasa; baris cookies
// dihapus (tidak ada cookie jar). handler.owner dipertahankan.

let handler = async (m, { text }) => {
  if (!text) {
    return m.reply("Contoh:\n.source https://xxxx")
  }

  try {
    const url = text.trim()

    m.reply("wait...")

    // @elainaa/tls TIDAK terpasang -> fetch biasa (Node 22).
    const res = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Linux; Android 10)",
        "Accept": "text/html",
        "Referer": "https://google.com"
      },
      signal: AbortSignal.timeout(20000)
    })

    if (res.status !== 200) {
      return m.reply("❌ Gagal fetch, status: " + res.status)
    }

    let html = await res.text()

    if (html.length > 4000) {
      html = html.slice(0, 4000) + "\n\n...[HTML dipotong]"
    }

    await m.reply(
      `✅ *SCRAPE SOURCE SUCCESS*\n` +
      `🌐 URL: ${url}\n` +
      `📡 Status: ${res.status}\n\n` +
      html
    )

  } catch (e) {
    m.reply("❌ Error:\n" + e.message)
  }
}

handler.help = ['source <url>']
handler.tags = ['tools']
handler.command = /^source$/i
handler.owner = true
handler.limit = false

module.exports = handler;
