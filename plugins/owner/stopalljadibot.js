// Diadaptasi dari xorizn-bot (ISC) src/engine/aurora/plugins/owner/stopalljadibot.js — Stage 5 Batch A, 2026-11-29.
// Hentikan SEMUA jadibot yang aktif (owner saja). Perubahan: kontrak xorizn
// ({config, handler}, lib jadibotManager) diganti kontrak handler wabot-aq;
// sesi jadibot target hidup di global.conns (array, lihat plugins/owner/jadibot.js)
// — masing-masing di-close lalu dihapus dari array.
// Catatan: sesi jadibot yang dihentikan TIDAK otomatis tersimpan/aktif lagi;
// pemiliknya harus menjalankan .jadibot ulang. Owner-only (rowner).
let handler = async (m, {}) => {
  const list = Array.isArray(global.conns) ? global.conns : []
  const active = list.filter(c => c && c.user && c.user.jid && c.state !== 'close')
  if (!active.length) return m.reply('❌ Tidak ada jadibot yang aktif.')
  const stopped = []
  for (const c of active) {
    try { await c.close() } catch (_) {}
    stopped.push(String(c.user.jid).split('@')[0])
    const i = global.conns.indexOf(c)
    if (i >= 0) { delete global.conns[i]; global.conns.splice(i, 1) }
  }
  return m.reply(
    `🛑 *SEMUA JADIBOT DIHENTIKAN*\n\n> 📊 Total: *${stopped.length}* jadibot\n\nDihentikan: ${stopped.map(id => `@${id}`).join(', ')}`,
    m.chat,
    { contextInfo: { mentionedJid: stopped.map(id => id + '@s.whatsapp.net') } }
  )
}
handler.help = ['stopalljadibot']
handler.tags = ['owner']
handler.command = /^(killalljadibots|stopalljadibot|stopsemuajadibot|kil|sto|stp)$/i
handler.rowner = true

module.exports = handler
