// Diadaptasi dari xorizn-bot src/plugins/tools/cekphising.js (ISC) untuk wabot-aq — 2026-11-29 (Stage 4 Batch A).
// Adaptasi: S.wrap (lib/engine/core sumber, tidak ada di target) dibuang; ditulis ulang ke kontrak handler wabot-aq.
// Endpoint https://api.nexray.eu.cc/tools/webphishing (liveness VPS 200; verifikasi langsung 200) dipertahankan.
// DIPANGKAS: contextInfo forwardedNewsletterMessageInfo (global.namech/idch tidak ada di target).
// React via sock.sendMessage dibuang.
// Command dipertahankan: cekphising, phisingataubukan, checkphishing, webphishing.
const axios = require('axios')

let handler = async (m, { text, usedPrefix, command }) => {
  const p = usedPrefix || '.'
  const inputUrl = (text || '') || (m.quoted ? (m.quoted.text || m.quoted.caption || '') : '')
  if (!inputUrl) {
    return m.reply(`Halo 👋\n\nSilakan masukkan link URL yang ingin dicek keamanannya.\n\nContoh:\n- *${p + command} https://google.com*`)
  }
  try {
    const apiUrl = `https://api.nexray.eu.cc/tools/webphishing?url=${encodeURIComponent(inputUrl.trim())}`
    const res = await axios.get(apiUrl, {
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36' },
      timeout: 20000
    })
    const data = res.data
    if (!data.status || !data.result) return m.reply('⚠️ Gagal mengecek URL. Pastikan link yang dimasukkan valid atau coba lagi nanti.')
    const { result } = data
    let info = `🛡️ *HASIL SCAN URL* 🛡️\n\n`
    info += `🔗 *URL:* ${result.scanned_url}\n`
    info += `📊 *Status:* ${result.status_description}\n\n`
    info += `*DETAIL SCAN:*\n`
    info += `- Phishing: ${result.is_phishing ? '🚨 Ya' : '✅ Tidak'}\n`
    info += `- Mengandung Malware: ${result.contains_malware ? '🚨 Ya' : '✅ Tidak'}\n`
    info += `- Membawa ke Situs Berbahaya: ${result.sends_to_harmful_sites ? '🚨 Ya' : '✅ Tidak'}\n`
    info += `- Menginstal Software Jahat: ${result.installs_malicious_software ? '🚨 Ya' : '✅ Tidak'}\n`
    info += `- Unduhan Tidak Wajar: ${result.uncommon_downloads ? '🚨 Ya' : '✅ Tidak'}\n\n`
    info += `_Terakhir dipindai: ${new Date(result.last_modified).toLocaleString('id-ID')}_`
    await m.reply(info)
  } catch (error) {
    console.error('[Phishing Check Error]', error.message)
    m.reply(`😔 Terjadi kesalahan sistem saat mengecek URL tersebut: ${error.message || error}`)
  }
}
handler.help = ['cekphising <url>', 'checkphishing <url>', 'webphishing <url>', 'phisingataubukan <url>']
handler.tags = ['tools', 'internet']
handler.command = /^(cekphising|phisingataubukan|checkphishing|webphishing|ckph|phi|chg|webp)$/i
handler.limit = true

module.exports = handler
