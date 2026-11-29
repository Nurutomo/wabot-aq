// Diadaptasi dari xorizn-bot (ISC) src/engine/aurora/plugins/premium/stopjadibot.js — Stage 5 Batch A, 2026-11-29.
// Hentikan jadibot MILIK SENDIRI (premium). Perubahan: kontrak xorizn
// ({config, handler}, lib jadibotManager) diganti kontrak handler wabot-aq;
// sesi jadibot target hidup di global.conns (array, lihat plugins/owner/jadibot.js
// dan broadcastjadibot.js) — dicari berdasarkan nomor pengirim, lalu close +
// hapus dari array. Hanya sesi milik pengirim yang disentuh; sesi orang lain
// tidak bisa dihentikan dari sini.
// NAMA FILE: stopjbot.js (bukan stopjadibot.js) karena target SUDAH punya
// plugins/owner/stopjadibot.js (command .berhenti/.stop, bekerja dari DALAM
// sesi jadibot). File ini melengkapi dari sisi bot utama.
// Premium-only (handler.premium — owner termasuk premium).
function digitsOf(jid) {
  return String(jid || '').split('@')[0].split(':')[0].replace(/[^0-9]/g, '')
}

let handler = async (m, { usedPrefix }) => {
  const me = digitsOf(m.sender)
  const list = Array.isArray(global.conns) ? global.conns : []
  const mine = list.filter(c => c && c.user && c.user.jid && digitsOf(c.user.jid) === me && c.state !== 'close')
  if (!mine.length) {
    return m.reply(`❌ *TIDAK ADA JADIBOT AKTIF*\n\nKamu belum punya jadibot yang berjalan.\n\n> Ketik \`${usedPrefix}jadibot\` untuk memulai`)
  }
  let stopped = 0
  for (const c of mine) {
    try { await c.close() } catch (_) {}
    const i = global.conns.indexOf(c)
    if (i >= 0) { delete global.conns[i]; global.conns.splice(i, 1) }
    stopped++
  }
  return m.reply(`✅ *JADIBOT DIHENTIKAN*\n\n> Total: *${stopped}* sesi milik kamu dihentikan.`)
}
handler.help = ['stopjadibot']
handler.tags = ['jadibot']
handler.command = /^(stopjadibot|stopjbot|endjadibot|stpj|sot|en)$/i
handler.premium = true

module.exports = handler
